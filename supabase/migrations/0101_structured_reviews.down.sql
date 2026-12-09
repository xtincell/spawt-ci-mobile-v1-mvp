-- Retire les avis structurés (0101). Exporter dish_id, dish_name, price_paid_xof et
-- ambiances avant : leurs valeurs disparaissent avec les colonnes.

-- La vue revient à sa forme 0072 ; elle doit perdre des colonnes, donc DROP puis CREATE.
DROP VIEW public.public_reviews;
CREATE VIEW public.public_reviews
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
    public.review_global_rating(sc.note_etoiles, sc.note_cuisine, sc.note_cadre, sc.note_service) AS note_globale
  FROM public.spawt_checkin sc
  JOIN public.spawters sp ON sp.id = sc.spawter_id
  LEFT JOIN public.review_author_attributions attribution ON attribution.review_id = sc.id
  LEFT JOIN public.spawters author ON author.id = attribution.spawter_id
  JOIN public.places p ON p.id = sc.place_id AND p.is_published
 WHERE sc.note_etoiles IS NOT NULL
   AND sc.deleted_at IS NULL
   AND sc.is_cancelled = false;
COMMENT ON VIEW public.public_reviews IS
  'Avis affichables publiquement sur une fiche lieu. Colonnes choisies : ni '
  'position, ni horodatage de passage, ni champs anti-fraude. Remplace une '
  'policy qui ouvrait les 30 colonnes de spawt_checkin à `anon` — la RLS '
  'filtre des lignes, pas des colonnes. security_invoker=false : cette liste '
  'de colonnes EST le contrôle d''accès.';
GRANT SELECT ON public.public_reviews TO anon, authenticated;

-- Le garde du staff revient à sa forme 0023.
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
       NEW.created_at IS DISTINCT FROM OLD.created_at THEN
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

DROP TRIGGER trg_review_dish_guard ON public.spawt_checkin;
DROP FUNCTION public.guard_review_dish();
DROP INDEX public.spawt_checkin_dish_idx;
ALTER TABLE public.spawt_checkin
  DROP CONSTRAINT spawt_checkin_dish_name_check,
  DROP CONSTRAINT spawt_checkin_price_paid_check,
  DROP CONSTRAINT spawt_checkin_ambiances_check,
  DROP COLUMN dish_id,
  DROP COLUMN dish_name,
  DROP COLUMN price_paid_xof,
  DROP COLUMN ambiances;
DROP FUNCTION public.review_ambiances_valid(text[]);
DROP FUNCTION public.review_ambiance_codes();
