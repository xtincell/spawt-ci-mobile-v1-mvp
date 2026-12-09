-- 0101 — Avis structurés (bêta 1 : drapeaux `beta-avis-structure` et `beta-ambiances`).
--
-- Trois champs facultatifs sous la triple note de l'avis :
--   * le plat pris : `dish_id` quand il est publié dans `menu_items` ; `dish_name` garde
--     le nom tel que le Spawter l'a choisi (carte relevée pas encore en base, comme celle
--     du Chā, ou plat « pas sur la carte » qu'il a tapé) ;
--   * le prix payé par personne, `price_paid_xof`, daté par l'avis (`created_at`) ;
--   * les ambiances : trois codes au plus de la liste commune
--     (`app/src/lib/ambiances.ts`, ambiances votables ; « ferme-tard » se déduit des
--     horaires et ne se vote jamais).
-- La phrase réutilise `texte_avis` (500 signes au plus, déjà public) : pas de colonne.
--
-- Compatibilité :
--   * les APK 1.1.x ne connaissent pas ces colonnes. Leurs upserts ne les nomment pas :
--     PostgREST (merge-duplicates) ne les touche donc pas, et l'insertion prend les
--     défauts (NULL, tableau vide) ;
--   * l'APK bêta envoie ces champs et, tant que cette migration n'est pas appliquée,
--     renvoie l'avis sans eux (PGRST204 / 42703) puis les garde sur le téléphone pour
--     les renvoyer dès que le serveur les accepte.
--
-- Agrégation des ambiances par lieu (bloc « ambiances », 0102) : lire
-- `spawt_checkin.ambiances` des avis réels (`is_seed = false`, non annulés, non
-- supprimés), ou la colonne `ambiances` de `public_reviews`.

-- ━━━ 1. Vocabulaire des ambiances votables ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CREATE FUNCTION public.review_ambiance_codes()
RETURNS text[] LANGUAGE sql IMMUTABLE PARALLEL SAFE
SET search_path = public, pg_temp AS $$
  SELECT ARRAY['maquis', 'tete-a-tete', 'enfants', 'business', 'apres-match',
               'fin-du-mois', 'terrasse', 'calme', 'gros-appetit']::text[];
$$;
COMMENT ON FUNCTION public.review_ambiance_codes() IS
  'Ambiances qu''un Spawter peut cocher dans son avis. Même liste que AMBIANCES_VOTABLES '
  '(app/src/lib/ambiances.ts). « ferme-tard » se déduit des horaires : jamais votée.';

CREATE FUNCTION public.review_ambiances_valid(p_ambiances text[])
RETURNS boolean LANGUAGE sql IMMUTABLE PARALLEL SAFE
SET search_path = public, pg_temp AS $$
  SELECT p_ambiances IS NOT NULL
     AND cardinality(p_ambiances) <= 3
     AND p_ambiances <@ public.review_ambiance_codes()
     AND cardinality(p_ambiances) = (SELECT count(DISTINCT a) FROM unnest(p_ambiances) AS a);
$$;
COMMENT ON FUNCTION public.review_ambiances_valid(text[]) IS
  'Trois ambiances au plus par avis, toutes votables, sans doublon.';

-- ━━━ 2. Colonnes de l'avis ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ALTER TABLE public.spawt_checkin
  ADD COLUMN dish_id uuid REFERENCES public.menu_items(id) ON DELETE SET NULL,
  ADD COLUMN dish_name text,
  ADD COLUMN price_paid_xof integer,
  ADD COLUMN ambiances text[] NOT NULL DEFAULT '{}';

ALTER TABLE public.spawt_checkin
  ADD CONSTRAINT spawt_checkin_dish_name_check
    CHECK (dish_name IS NULL OR char_length(btrim(dish_name)) BETWEEN 1 AND 80),
  ADD CONSTRAINT spawt_checkin_price_paid_check
    CHECK (price_paid_xof IS NULL OR price_paid_xof BETWEEN 100 AND 500000),
  ADD CONSTRAINT spawt_checkin_ambiances_check
    CHECK (public.review_ambiances_valid(ambiances));

COMMENT ON COLUMN public.spawt_checkin.dish_id IS
  'Plat pris, s''il est dans menu_items pour ce lieu. Effacé (SET NULL) si le plat est supprimé : dish_name reste.';
COMMENT ON COLUMN public.spawt_checkin.dish_name IS
  'Nom du plat tel que choisi par le Spawter (carte du lieu ou plat pas sur la carte), 80 signes au plus.';
COMMENT ON COLUMN public.spawt_checkin.price_paid_xof IS
  'Prix payé par personne, en F CFA entiers (100 à 500 000), daté par l''avis.';
COMMENT ON COLUMN public.spawt_checkin.ambiances IS
  'Ambiances cochées dans l''avis : 3 au plus, codes de public.review_ambiance_codes().';

CREATE INDEX spawt_checkin_dish_idx ON public.spawt_checkin (dish_id) WHERE dish_id IS NOT NULL;

-- ━━━ 3. Le plat appartient au lieu de l'avis ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- Un plat d'un autre lieu (ou disparu) ne s'attache pas, mais l'avis passe quand même :
-- lever une erreur bloquerait l'avis dans la file hors ligne, qui le renverrait sans fin.
-- SECURITY DEFINER : un plat dépublié entre le choix et l'envoi reste celui du lieu, et
-- la RLS de menu_items ne montre aux Spawters que les plats publiés.
CREATE FUNCTION public.guard_review_dish()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE
  v_name text;
BEGIN
  IF NEW.dish_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.dish_id IS NOT DISTINCT FROM OLD.dish_id
     AND NEW.place_id IS NOT DISTINCT FROM OLD.place_id THEN
    RETURN NEW;
  END IF;
  SELECT m.name INTO v_name FROM public.menu_items m
   WHERE m.id = NEW.dish_id AND m.place_id = NEW.place_id;
  IF NOT FOUND THEN
    NEW.dish_id := NULL;
  ELSE
    NEW.dish_name := COALESCE(NULLIF(btrim(NEW.dish_name), ''), v_name);
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_review_dish_guard
  BEFORE INSERT OR UPDATE OF dish_id, place_id ON public.spawt_checkin
  FOR EACH ROW EXECUTE FUNCTION public.guard_review_dish();

-- ━━━ 4. Le staff ne réécrit pas l'avis d'un autre (0023) ━━━━━━━━━━━━━━━━━━━━━━
-- Mêmes règles qu'avant, étendues aux trois champs. Seule exception : `dish_id` peut
-- passer à NULL, sinon la suppression d'un plat par l'équipe (ON DELETE SET NULL) serait
-- refusée par ce garde.
CREATE OR REPLACE FUNCTION public.assert_spawt_checkin_staff_update_columns()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY INVOKER
  SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text;
  v_is_owner boolean;
  v_is_staff boolean;
BEGIN
  -- Bypass service_role (Edge Function moderate-spawter ban → soft-delete reviews).
  BEGIN
    v_role := current_setting('request.jwt.claims', true)::json->>'role';
  EXCEPTION WHEN OTHERS THEN
    v_role := NULL;
  END;
  IF v_role = 'service_role' THEN RETURN NEW; END IF;

  v_is_owner := (v_uid = NEW.spawter_id);
  v_is_staff := EXISTS (
    SELECT 1 FROM public.spawt_staff s
    WHERE s.id = v_uid AND s.is_active = true
  );

  -- Owner peut tout faire sur ses propres rows (Story 4.5 attachReview, etc.).
  IF v_is_owner THEN
    RETURN NEW;
  END IF;

  -- Staff (non-owner) : UNIQUEMENT soft-delete colonnes autorisées.
  IF v_is_staff THEN
    IF NEW.note_etoiles IS DISTINCT FROM OLD.note_etoiles OR
       NEW.texte_avis IS DISTINCT FROM OLD.texte_avis OR
       NEW.tags IS DISTINCT FROM OLD.tags OR
       NEW.photos IS DISTINCT FROM OLD.photos OR
       NEW.is_verified IS DISTINCT FROM OLD.is_verified OR
       NEW.is_seed IS DISTINCT FROM OLD.is_seed OR
       NEW.flag_reason IS DISTINCT FROM OLD.flag_reason OR
       NEW.spawter_id IS DISTINCT FROM OLD.spawter_id OR
       NEW.place_id IS DISTINCT FROM OLD.place_id OR
       NEW.arrived_at IS DISTINCT FROM OLD.arrived_at OR
       NEW.checked_in_at IS DISTINCT FROM OLD.checked_in_at OR
       NEW.left_at IS DISTINCT FROM OLD.left_at OR
       NEW.check_in_type IS DISTINCT FROM OLD.check_in_type OR
       NEW.session_duration_minutes IS DISTINCT FROM OLD.session_duration_minutes OR
       NEW.geolocation_lat IS DISTINCT FROM OLD.geolocation_lat OR
       NEW.geolocation_lng IS DISTINCT FROM OLD.geolocation_lng OR
       NEW.accuracy_meters IS DISTINCT FROM OLD.accuracy_meters OR
       NEW.geolocation_source IS DISTINCT FROM OLD.geolocation_source OR
       NEW.distance_to_lieu_meters IS DISTINCT FROM OLD.distance_to_lieu_meters OR
       NEW.is_cancelled IS DISTINCT FROM OLD.is_cancelled OR
       NEW.created_at IS DISTINCT FROM OLD.created_at OR
       NEW.dish_name IS DISTINCT FROM OLD.dish_name OR
       NEW.price_paid_xof IS DISTINCT FROM OLD.price_paid_xof OR
       NEW.ambiances IS DISTINCT FROM OLD.ambiances OR
       (NEW.dish_id IS DISTINCT FROM OLD.dish_id AND NEW.dish_id IS NOT NULL) THEN
      RAISE EXCEPTION 'spawt_checkin update forbidden: staff can only modify deleted_at, deleted_by_staff_id, deleted_reason (soft-delete only).'
        USING ERRCODE = '42501';
    END IF;
    -- C1 — auto-populate deleted_by_staff_id depuis auth.uid() si soft-delete
    -- s'enclenche (deleted_at vient d'être set) ET deleted_by_staff_id absent.
    IF OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL AND NEW.deleted_by_staff_id IS NULL THEN
      NEW.deleted_by_staff_id := v_uid;
    END IF;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'spawt_checkin update forbidden: not owner, not active staff'
    USING ERRCODE = '42501';
END;
$$;

-- ━━━ 5. La vue publique expose les trois champs ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- Colonnes ajoutées en fin de liste (CREATE OR REPLACE VIEW l'exige). Le plat n'est
-- relié (dish_id) que s'il est publié ; sinon seul le nom choisi par le Spawter sort,
-- comme son texte. Le prix est daté par `created_at`, déjà exposé. Rien sur la position
-- ni l'horodatage de passage.
CREATE OR REPLACE VIEW public.public_reviews
  WITH (security_invoker = false)
AS
  SELECT
    sc.id,
    sc.place_id,
    -- `spawter_id` reste exposé : l'app en a besoin pour savoir si un avis est
    -- le sien (bouton « modifier ») et pour dédupliquer. C'est un identifiant
    -- opaque, déjà porté par `spawters_public`. Ce qui ne sort pas, c'est ce
    -- qu'on ne peut pas relier à un identifiant sans le compromettre : la
    -- position et l'horodatage de passage.
    COALESCE(author.id, sc.spawter_id) AS spawter_id,
    sc.note_etoiles,
    sc.texte_avis,
    sc.photos,
    sc.tags,
    sc.is_seed,
    sc.created_at,
    COALESCE(author.display_name, sp.display_name) AS display_name,
    CASE WHEN author.id IS NOT NULL THEN author.avatar_url ELSE sp.avatar_url END AS avatar_url,
    COALESCE(author.stade, sp.stade) AS stade,
    sc.note_cuisine,
    sc.note_cadre,
    sc.note_service,
    public.review_global_rating(sc.note_etoiles, sc.note_cuisine, sc.note_cadre, sc.note_service) AS note_globale,
    dish.id AS dish_id,
    COALESCE(dish.name, sc.dish_name) AS dish_name,
    sc.price_paid_xof,
    sc.ambiances
  FROM public.spawt_checkin sc
  JOIN public.spawters sp ON sp.id = sc.spawter_id
  LEFT JOIN public.review_author_attributions attribution ON attribution.review_id = sc.id
  LEFT JOIN public.spawters author ON author.id = attribution.spawter_id
  LEFT JOIN public.menu_items dish ON dish.id = sc.dish_id AND dish.is_published
  JOIN public.places p ON p.id = sc.place_id AND p.is_published
 WHERE sc.note_etoiles IS NOT NULL
   AND sc.deleted_at IS NULL
   AND sc.is_cancelled = false;
GRANT SELECT ON public.public_reviews TO anon, authenticated;
