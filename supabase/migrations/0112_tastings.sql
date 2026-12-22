-- Bêta. La visite reste une ligne privée. Les vues ne projettent que les produits partagés.
BEGIN;
DROP VIEW public.public_place_review_stats;
DROP VIEW public.public_reviews;
DROP TRIGGER trg_recompute_place_adn_note_edit ON public.spawt_checkin;
ALTER TABLE public.spawt_checkin
  ALTER COLUMN note_cuisine TYPE numeric USING note_cuisine::numeric,
  ADD COLUMN consumed_products jsonb,
  ADD COLUMN review_products jsonb;
COMMENT ON COLUMN public.spawt_checkin.consumed_products IS 'Journal du propriétaire, hors des vues publiques';
COMMENT ON COLUMN public.spawt_checkin.review_products IS 'Sous-ensemble noté destiné au public';

-- La surcharge conserve les appels historiques sur quatre smallint.
CREATE FUNCTION public.review_global_rating(legacy smallint, cuisine numeric, cadre smallint, service smallint)
RETURNS numeric LANGUAGE sql IMMUTABLE PARALLEL SAFE
SET search_path = public, pg_temp AS $$
  SELECT CASE WHEN cuisine IS NOT NULL AND cadre IS NOT NULL AND service IS NOT NULL
    THEN round((cuisine + cadre + service) / 3, 1) ELSE legacy::numeric END;
$$;

CREATE FUNCTION public.guard_tasting_products()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  p jsonb;
  k text;
  seen text[] := '{}';
  n integer := 0;
  total integer := 0;
  image jsonb;
  image_ids integer[] := '{}';
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.consumed_products IS NOT DISTINCT FROM OLD.consumed_products AND
       NEW.review_products IS NOT DISTINCT FROM OLD.review_products AND
       NEW.place_id = OLD.place_id AND NEW.spawter_id = OLD.spawter_id AND
       NEW.note_etoiles IS NOT DISTINCT FROM OLD.note_etoiles AND
       NEW.note_cuisine IS NOT DISTINCT FROM OLD.note_cuisine AND
       NEW.note_cadre IS NOT DISTINCT FROM OLD.note_cadre AND
       NEW.note_service IS NOT DISTINCT FROM OLD.note_service AND
       NEW.photos IS NOT DISTINCT FROM OLD.photos AND
       NEW.dish_id IS NOT DISTINCT FROM OLD.dish_id AND NEW.dish_name IS NOT DISTINCT FROM OLD.dish_name
       THEN RETURN NEW; END IF;
    IF OLD.consumed_products IS NOT NULL AND (NEW.consumed_products IS NULL
       OR NEW.spawter_id <> OLD.spawter_id OR NEW.place_id <> OLD.place_id)
       THEN RAISE EXCEPTION 'tasting_owner_or_location_changed'; END IF;
    IF auth.uid() IS NOT NULL AND auth.uid() <> OLD.spawter_id AND
       (NEW.consumed_products IS DISTINCT FROM OLD.consumed_products OR NEW.review_products IS DISTINCT FROM OLD.review_products)
       THEN RAISE EXCEPTION 'tasting_owner_required' USING ERRCODE='42501'; END IF;
  END IF;
  -- Anciens clients : leurs lignes sans produits ne sont jamais présentées comme des dégustations.
  IF NEW.consumed_products IS NULL AND NEW.review_products IS NULL THEN RETURN NEW; END IF;
  IF NEW.consumed_products IS NULL OR jsonb_typeof(NEW.consumed_products) <> 'array'
     OR jsonb_array_length(NEW.consumed_products) < 1 OR NEW.checked_in_at IS NULL OR NEW.check_in_type = 'passive'
     THEN RAISE EXCEPTION 'missing_tasting_products'; END IF;
  FOR p IN SELECT value FROM jsonb_array_elements(NEW.consumed_products) LOOP
    IF jsonb_typeof(p->'name') IS DISTINCT FROM 'string' OR length(btrim(p->>'name')) NOT BETWEEN 1 AND 80
       OR NOT (p ? 'id') THEN RAISE EXCEPTION 'invalid_product'; END IF;
    k := coalesce(p->>'id',lower(btrim(p->>'name')));
    IF k = ANY(seen) THEN RAISE EXCEPTION 'duplicate_product'; END IF;
    seen := array_append(seen,k);
    IF p->>'id' IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.menu_items m WHERE m.id=(p->>'id')::uuid AND m.place_id=NEW.place_id
        AND m.is_published AND left(btrim(regexp_replace(m.name,'[[:space:]]+',' ','g')),80)=p->>'name'
    ) AND NOT (TG_OP='UPDATE' AND OLD.consumed_products @> jsonb_build_array(p))
      THEN RAISE EXCEPTION 'product_not_at_place'; END IF;
  END LOOP;
  IF NEW.note_etoiles IS NULL AND NEW.review_products IS NULL AND NEW.note_cuisine IS NULL
     AND NEW.note_cadre IS NULL AND NEW.note_service IS NULL THEN RETURN NEW; END IF;
  IF NEW.review_products IS NULL OR jsonb_typeof(NEW.review_products) <> 'array'
     OR jsonb_array_length(NEW.review_products) < 1 OR NEW.note_cadre IS NULL OR NEW.note_service IS NULL
     OR NEW.note_cadre NOT BETWEEN 1 AND 5 OR NEW.note_service NOT BETWEEN 1 AND 5
     THEN RAISE EXCEPTION 'incomplete_tasting'; END IF;
  seen := '{}';
  FOR p IN SELECT value FROM jsonb_array_elements(NEW.review_products) LOOP
    IF jsonb_typeof(p) <> 'object' OR p - ARRAY['id','name','rating','comment','price_paid_xof','photo_indexes'] <> '{}'::jsonb
       OR jsonb_typeof(p->'rating') IS DISTINCT FROM 'number' OR p->>'rating' !~ '^[1-5]$'
       OR (p ? 'comment' AND (jsonb_typeof(p->'comment') <> 'string' OR length(p->>'comment') > 420))
       OR (p ? 'price_paid_xof' AND (jsonb_typeof(p->'price_paid_xof') <> 'number' OR p->>'price_paid_xof' !~ '^[0-9]{1,7}$'))
       OR NOT EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.consumed_products) c
                        WHERE c->'id' = p->'id' AND c->'name' = p->'name')
       THEN RAISE EXCEPTION 'invalid_public_product'; END IF;
    k := coalesce(p->>'id',lower(btrim(p->>'name')));
    IF k = ANY(seen) THEN RAISE EXCEPTION 'duplicate_public_product'; END IF;
    seen := array_append(seen,k);
    FOR image IN SELECT value FROM jsonb_array_elements(p->'photo_indexes') LOOP
      IF jsonb_typeof(image) <> 'number' OR image::text !~ '^[0-2]$'
        OR image::integer >= coalesce(cardinality(NEW.photos),0) OR image::integer = ANY(image_ids)
        THEN RAISE EXCEPTION 'invalid_product_photo'; END IF;
      image_ids := array_append(image_ids,image::integer);
    END LOOP;
    total := total + (p->>'rating')::integer;
    n := n + 1;
  END LOOP;
  NEW.note_cuisine := total::numeric / n;
  NEW.note_etoiles := round(public.review_global_rating(NULL::smallint,NEW.note_cuisine,NEW.note_cadre,NEW.note_service));
  NEW.dish_name := NEW.review_products->0->>'name';
  SELECT id INTO NEW.dish_id FROM public.menu_items
    WHERE id=(NEW.review_products->0->>'id')::uuid AND place_id=NEW.place_id AND is_published;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_tasting_products() FROM PUBLIC;
-- En dernier, après la normalisation des notes historiques et le contrôle de dish_id.
CREATE TRIGGER zz_guard_tasting BEFORE INSERT OR UPDATE ON public.spawt_checkin
FOR EACH ROW EXECUTE FUNCTION public.guard_tasting_products();


CREATE TRIGGER trg_recompute_place_adn_note_edit
  AFTER UPDATE OF note_etoiles, tags, note_cuisine, note_cadre, note_service ON public.spawt_checkin
  FOR EACH ROW WHEN (OLD.note_etoiles IS NOT NULL AND NEW.note_etoiles IS NOT NULL
    AND (OLD.note_etoiles IS DISTINCT FROM NEW.note_etoiles OR OLD.tags IS DISTINCT FROM NEW.tags
      OR OLD.note_cuisine IS DISTINCT FROM NEW.note_cuisine OR OLD.note_cadre IS DISTINCT FROM NEW.note_cadre
      OR OLD.note_service IS DISTINCT FROM NEW.note_service))
  EXECUTE FUNCTION public.recompute_place_adn_on_removal();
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
    sc.ambiances,
    sc.review_products
  FROM public.spawt_checkin sc
  JOIN public.spawters sp ON sp.id = sc.spawter_id
  LEFT JOIN public.review_author_attributions attribution ON attribution.review_id = sc.id
  LEFT JOIN public.spawters author ON author.id = attribution.spawter_id
  LEFT JOIN public.menu_items dish ON dish.id = sc.dish_id AND dish.is_published
  JOIN public.places p ON p.id = sc.place_id AND p.is_published
 WHERE sc.note_etoiles IS NOT NULL AND (sc.review_products IS NOT NULL OR NULLIF(btrim(sc.dish_name), '') IS NOT NULL
       -- Avis publiés avant les dégustations : ils restent visibles sans plat.
       OR (sc.review_products IS NULL AND sc.consumed_products IS NULL AND sc.created_at < timestamptz '2026-12-22 12:00:00+00'))
   AND sc.deleted_at IS NULL
   AND sc.is_cancelled = false;
GRANT SELECT ON public.public_reviews TO anon, authenticated;
CREATE VIEW public.public_place_review_stats WITH(security_barrier=true) AS
 SELECT p.id AS place_id,count(r.id) AS review_count,round(avg(r.note_cuisine),2) AS cuisine_avg,
 round(avg(r.note_cadre),2) AS cadre_avg,round(avg(r.note_service),2) AS service_avg,
 ARRAY[count(*) FILTER(WHERE round(r.note_globale)=1),count(*) FILTER(WHERE round(r.note_globale)=2),
       count(*) FILTER(WHERE round(r.note_globale)=3),count(*) FILTER(WHERE round(r.note_globale)=4),
       count(*) FILTER(WHERE round(r.note_globale)=5)] AS histogram
 FROM public.places p LEFT JOIN public.public_reviews r ON r.place_id=p.id AND r.is_seed IS FALSE
 WHERE p.is_published GROUP BY p.id;
REVOKE ALL ON public.public_place_review_stats FROM PUBLIC;
GRANT SELECT ON public.public_place_review_stats TO anon,authenticated;

-- Un extrait par produit, jamais le texte de la visite attribué au mauvais plat.
CREATE VIEW public.public_product_reviews WITH (security_barrier=true) AS
  SELECT r.id, r.place_id, m.id AS dish_id, r.display_name, r.avatar_url, r.is_seed, r.created_at,
         NULLIF(btrim(p->>'comment'),'') AS texte_avis, (p->>'rating')::smallint AS rating
    FROM public.public_reviews r
    CROSS JOIN LATERAL jsonb_array_elements(r.review_products) p
    JOIN public.menu_items m ON m.id=(p->>'id')::uuid AND m.place_id=r.place_id AND m.is_published;
GRANT SELECT ON public.public_product_reviews TO anon,authenticated;

-- Calcul 0100 avec la même règle d'éligibilité que la vue des avis.
CREATE OR REPLACE FUNCTION public.recompute_place_adn_full(p_place_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_adn public.place_adn%ROWTYPE;
  v_place public.places%ROWTYPE;
  r RECORD;
  v_weight numeric; v_factor REAL; v_tag TEXT;
  v_local REAL; v_informel REAL; v_budget REAL; v_populaire REAL; v_decontracte REAL;
  v_total INTEGER := 0;
  v_all INTEGER := 0;
  v_weight_sum numeric := 0;
  v_rating_sum numeric := 0;
  v_rating REAL := 0;
  v_seuil INTEGER;
  v_revealed TIMESTAMPTZ;
  -- Base dérivée
  v_has_local BOOLEAN; v_has_world BOOLEAN;
  v_tier INTEGER;
  v_traffic INTEGER := 0;
  v_first_spawt TIMESTAMPTZ;
  v_years REAL := 0;
  v_etabli REAL := 0;
BEGIN
  SELECT * INTO v_adn FROM public.place_adn WHERE place_id = p_place_id FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.place_adn (place_id) VALUES (p_place_id)
      ON CONFLICT (place_id) DO NOTHING;
    SELECT * INTO v_adn FROM public.place_adn WHERE place_id = p_place_id FOR UPDATE;
  END IF;
  SELECT * INTO v_place FROM public.places WHERE id = p_place_id;

  -- Faits connus du lieu
  SELECT bool_or(c IN ('ivoirienne', 'ouest_africaine', 'africaine', 'grillades', 'maquis')),
         bool_or(c NOT IN ('ivoirienne', 'ouest_africaine', 'africaine', 'grillades', 'maquis', 'fusion', 'cafe', 'patisserie', 'autre', 'vegetarienne', 'fruits_de_mer'))
    INTO v_has_local, v_has_world
    FROM unnest(COALESCE(v_place.cuisine, ARRAY[]::text[])) AS c;
  v_tier := COALESCE(v_place.price_tier::integer, CASE
    WHEN v_place.avg_ticket_xof IS NULL OR v_place.avg_ticket_xof < 1 THEN NULL
    WHEN v_place.avg_ticket_xof < 10000 THEN 1
    WHEN v_place.avg_ticket_xof < 15000 THEN 2
    WHEN v_place.avg_ticket_xof < 25000 THEN 3
    ELSE 4 END);
  SELECT count(*), min(sc.arrived_at) INTO v_traffic, v_first_spawt
    FROM public.spawt_checkin sc
   WHERE sc.place_id = p_place_id AND sc.is_seed = false AND sc.is_cancelled = false
     AND sc.deleted_at IS NULL AND sc.is_verified = true AND (sc.consumed_products IS NOT NULL OR sc.dish_name IS NOT NULL);
  IF v_first_spawt IS NOT NULL THEN
    v_years := GREATEST(0, EXTRACT(EPOCH FROM (now() - v_first_spawt)) / 31557600.0);
  END IF;

  -- Point de départ : la saisie de l'équipe, sinon la base dérivée (axe par axe)
  v_local := CASE WHEN v_adn.base_axe_local_international <> 0 THEN v_adn.base_axe_local_international
    WHEN COALESCE(v_has_local, false) AND NOT COALESCE(v_has_world, false) THEN -0.6
    WHEN COALESCE(v_has_world, false) AND NOT COALESCE(v_has_local, false) THEN 0.6
    ELSE 0 END;
  v_budget := CASE WHEN v_adn.base_axe_budget_premium <> 0 THEN v_adn.base_axe_budget_premium
    ELSE CASE v_tier WHEN 1 THEN -0.6 WHEN 2 THEN -0.2 WHEN 3 THEN 0.3 WHEN 4 THEN 0.6 ELSE 0 END END;
  v_populaire := CASE WHEN v_adn.base_axe_populaire_prive <> 0 THEN v_adn.base_axe_populaire_prive
    WHEN v_traffic > 50 THEN -0.5 ELSE 0 END;
  v_informel := v_adn.base_axe_informel_etabli;
  v_decontracte := v_adn.base_axe_decontracte_habille;

  FOR r IN
    SELECT sc.note_etoiles, sc.tags, sc.is_seed,
           COALESCE((sc.note_cuisine + sc.note_cadre + sc.note_service) / 3, sc.note_etoiles::numeric) AS note_globale
      FROM public.spawt_checkin sc
     WHERE sc.place_id = p_place_id
       AND sc.note_etoiles IS NOT NULL AND (sc.review_products IS NOT NULL OR NULLIF(btrim(sc.dish_name), '') IS NOT NULL
       -- Avis publiés avant les dégustations : ils restent visibles sans plat.
       OR (sc.review_products IS NULL AND sc.consumed_products IS NULL AND sc.created_at < timestamptz '2026-12-22 12:00:00+00'))
       AND NOT sc.is_seed AND sc.is_cancelled = false
       AND sc.deleted_at IS NULL
     ORDER BY sc.arrived_at, sc.id
  LOOP
    -- Une visite, une voix. Aucune pondération liée au stade de l'auteur.
    v_weight := 1;
    v_rating_sum := v_rating_sum + r.note_globale * v_weight;
    v_weight_sum := v_weight_sum + v_weight;

    v_all   := v_all + 1;
    v_total := v_total + (CASE WHEN r.is_seed THEN 0 ELSE 1 END);
    v_factor := GREATEST(0.05, 1.0 / (1.0 + v_all * 0.05));

    -- (0100) Plus de déplacement d'axe par les étoiles : la qualité n'est pas une posture.

    IF r.tags IS NOT NULL THEN
      FOREACH v_tag IN ARRAY r.tags LOOP
        CASE v_tag
          WHEN 'copieux' THEN
            v_informel := v_informel - 0.03 * v_factor;
            v_budget   := v_budget   - 0.02 * v_factor;
          WHEN 'rapide' THEN
            v_informel    := v_informel    - 0.03 * v_factor;
            v_decontracte := v_decontracte - 0.02 * v_factor;
          WHEN 'ambiance_top' THEN
            v_populaire   := v_populaire   - 0.03 * v_factor;
            v_decontracte := v_decontracte + 0.02 * v_factor;
          WHEN 'cher' THEN
            v_budget   := v_budget   + 0.04 * v_factor;
            v_informel := v_informel + 0.02 * v_factor;
          WHEN 'a_refaire' THEN
            v_populaire := v_populaire - 0.02 * v_factor;
          ELSE NULL;
        END CASE;
      END LOOP;
    END IF;
  END LOOP;

  v_rating := CASE WHEN v_weight_sum = 0 THEN 0 ELSE v_rating_sum / v_weight_sum END;

  -- Informel → Établi : gros trafic, ancienneté, réputation installée (seulement sans saisie de l'équipe).
  IF v_adn.base_axe_informel_etabli = 0 THEN
    v_etabli := LEAST(0.6,
        (CASE WHEN v_traffic > 50 THEN 0.4 ELSE 0 END)
      + LEAST(0.3, 0.1 * v_years)
      + (CASE WHEN v_all >= 10 AND v_rating >= 4.2 THEN 0.1 ELSE 0 END));
    v_informel := v_informel + v_etabli;
  END IF;

  -- Le cliquet de révélation, inchangé (voir 0059).
  v_seuil := public.adn_reveal_threshold();
  v_revealed := v_adn.adn_revealed_at;
  IF v_all < 3 THEN
    v_revealed := NULL;
  ELSIF v_revealed IS NULL AND v_all >= v_seuil THEN
    v_revealed := now();
  END IF;

  UPDATE public.place_adn SET
    axe_local_international = GREATEST(-1, LEAST(1, v_local)),
    axe_informel_etabli     = GREATEST(-1, LEAST(1, v_informel)),
    axe_budget_premium      = GREATEST(-1, LEAST(1, v_budget)),
    axe_populaire_prive     = GREATEST(-1, LEAST(1, v_populaire)),
    axe_decontracte_habille = GREATEST(-1, LEAST(1, v_decontracte)),
    weighted_rating         = CASE WHEN v_weight_sum = 0 THEN 0
                                   ELSE GREATEST(0, LEAST(5,
                                     ROUND((v_rating_sum / v_weight_sum)::numeric, 1))) END,
    total_reviews           = v_total,
    sample_size             = v_all,
    adn_revealed_at         = v_revealed,
    confidence_score        = GREATEST(0, LEAST(1, 1.0 - 1.0 / (1.0 + v_all * 0.05))),
    updated_at              = now()
  WHERE place_id = p_place_id;
END;
$function$;
CREATE OR REPLACE FUNCTION public.set_menu_item_rating(p_menu_item_id uuid, p_rating integer)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE member uuid := auth.uid();
BEGIN
  IF member IS NULL OR NOT EXISTS (SELECT FROM public.spawters WHERE id = member AND NOT is_banned) THEN
    RAISE EXCEPTION 'account_required' USING ERRCODE = '42501';
  END IF;
  IF p_menu_item_id IS NULL OR (p_rating IS NOT NULL AND p_rating NOT BETWEEN 1 AND 5) THEN
    RAISE EXCEPTION 'invalid_dish_rating' USING ERRCODE = '22023';
  END IF;
  -- The same owner can erase an old rating even after the dish has left the public menu.
  IF p_rating IS NULL THEN
    DELETE FROM public.menu_item_ratings WHERE spawter_id = member AND menu_item_id = p_menu_item_id;
  ELSE
    IF NOT EXISTS (SELECT FROM public.public_menu_items WHERE id = p_menu_item_id) THEN
      RAISE EXCEPTION 'dish_unavailable' USING ERRCODE = '22023';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.spawt_checkin sc
      JOIN public.menu_items mi ON mi.place_id = sc.place_id AND mi.id = p_menu_item_id
      WHERE sc.spawter_id = member AND sc.checked_in_at IS NOT NULL AND sc.check_in_type <> 'passive'
        AND NOT sc.is_seed AND NOT sc.is_cancelled AND sc.deleted_at IS NULL
        AND sc.consumed_products @> jsonb_build_array(jsonb_build_object('id', p_menu_item_id))
    ) THEN
      RAISE EXCEPTION 'product_not_tasted' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.menu_item_ratings AS r (spawter_id, menu_item_id, rating)
    VALUES (member, p_menu_item_id, p_rating)
    ON CONFLICT (spawter_id, menu_item_id) DO UPDATE SET rating = excluded.rating, updated_at = now()
      WHERE r.rating <> excluded.rating;
  END IF;
  RETURN p_rating;
END $$;

SELECT public.recompute_place_adn_full(p.id) FROM public.places p;
NOTIFY pgrst, 'reload schema';
COMMIT;
