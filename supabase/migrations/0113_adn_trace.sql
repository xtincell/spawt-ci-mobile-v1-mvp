BEGIN;

-- État courant et provenance. Les tarifs restent dans la carte et l'agenda.
-- Aucune copie des préférences, des visites ou des notes personnelles.
CREATE TABLE public.adn_editorial_traits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_item_id uuid REFERENCES public.menu_items(id) ON DELETE CASCADE,
  event_id uuid REFERENCES public.place_events(id) ON DELETE CASCADE,
  axis text NOT NULL,
  value text NOT NULL CHECK (char_length(btrim(value)) BETWEEN 1 AND 240),
  source_label text NOT NULL CHECK (char_length(btrim(source_label)) BETWEEN 1 AND 240),
  observed_on date NOT NULL CHECK (observed_on <= current_date),
  is_published boolean NOT NULL DEFAULT false,
  CHECK (num_nonnulls(menu_item_id, event_id) = 1),
  CHECK ((menu_item_id IS NOT NULL AND axis IN ('origin','presentation','notoriety','anchoring'))
      OR (event_id IS NOT NULL AND axis IN ('occasion','ambiance','audience','conditions'))),
  UNIQUE (menu_item_id, axis),
  UNIQUE (event_id, axis)
);
COMMENT ON COLUMN public.adn_editorial_traits.source_label IS
  'Référence publique du trait documenté, sans notes internes ni coordonnées privées.';
ALTER TABLE public.adn_editorial_traits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.adn_editorial_traits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.adn_editorial_traits TO authenticated;
CREATE POLICY adn_traits_admin ON public.adn_editorial_traits FOR ALL TO authenticated
  USING (public.is_admin_staff()) WITH CHECK (public.is_admin_staff());
CREATE TRIGGER content_revision AFTER INSERT OR UPDATE OR DELETE ON public.adn_editorial_traits
 FOR EACH STATEMENT EXECUTE FUNCTION public.bump_public_content_revision();

-- En complément des triggers 0025, 0054 et 0112. « UPDATE OF note_etoiles »
-- ne se déclenche pas si les étoiles sont calculées dans un BEFORE trigger
-- à partir des produits. Le trafic vérifié compte aussi sans avis.
CREATE TRIGGER adn_tasting_update
  AFTER UPDATE ON public.spawt_checkin FOR EACH ROW
  WHEN (
    OLD.review_products IS DISTINCT FROM NEW.review_products
    OR (OLD.note_etoiles IS NOT NULL AND NEW.note_etoiles IS NULL)
    OR (OLD.dish_name IS DISTINCT FROM NEW.dish_name AND (OLD.note_etoiles IS NOT NULL OR NEW.note_etoiles IS NOT NULL))
    OR OLD.is_verified IS DISTINCT FROM NEW.is_verified
    OR OLD.is_seed IS DISTINCT FROM NEW.is_seed
    OR ((OLD.is_verified OR NEW.is_verified) AND (
      OLD.arrived_at IS DISTINCT FROM NEW.arrived_at
      OR (OLD.consumed_products IS NULL) <> (NEW.consumed_products IS NULL)
      OR (OLD.dish_name IS NULL) <> (NEW.dish_name IS NULL)
      OR (OLD.note_etoiles IS NULL AND (OLD.deleted_at IS DISTINCT FROM NEW.deleted_at
          OR OLD.is_cancelled IS DISTINCT FROM NEW.is_cancelled))))
  ) EXECUTE FUNCTION public.recompute_place_adn_on_removal();
CREATE TRIGGER adn_traffic_insert AFTER INSERT ON public.spawt_checkin FOR EACH ROW
  WHEN (NEW.note_etoiles IS NULL AND NEW.is_verified AND NOT NEW.is_seed
        AND (NEW.consumed_products IS NOT NULL OR NEW.dish_name IS NOT NULL))
  EXECUTE FUNCTION public.recompute_place_adn_on_removal();
CREATE TRIGGER adn_traffic_delete AFTER DELETE ON public.spawt_checkin FOR EACH ROW
  WHEN (OLD.note_etoiles IS NULL AND OLD.is_verified AND NOT OLD.is_seed
        AND (OLD.consumed_products IS NOT NULL OR OLD.dish_name IS NOT NULL))
  EXECUTE FUNCTION public.recompute_place_adn_on_removal();

CREATE FUNCTION public.adn_refresh_place_facts()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.recompute_place_adn_full(NEW.id);
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.adn_refresh_place_facts() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER adn_place_facts AFTER UPDATE OF cuisine, price_tier, avg_ticket_xof ON public.places
  FOR EACH ROW WHEN (OLD.cuisine IS DISTINCT FROM NEW.cuisine OR OLD.price_tier IS DISTINCT FROM NEW.price_tier
      OR OLD.avg_ticket_xof IS DISTINCT FROM NEW.avg_ticket_xof)
  EXECUTE FUNCTION public.adn_refresh_place_facts();

-- Une seule lecture cohérente par objet, y compris pour les fiches incomplètes.
-- Les axes sans preuve sont omis. Une ligne absente ou inaccessible renvoie NULL.
CREATE FUNCTION public.adn_trace(p_kind text, p_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  facts jsonb;
  confidence real;
  subject uuid := auth.uid();
BEGIN
  IF p_id IS NULL THEN RETURN NULL; END IF;
  IF p_kind = 'spawter' THEN
    IF subject IS DISTINCT FROM p_id THEN RETURN NULL; END IF;
    SELECT up.confidence_score, (
      SELECT coalesce(jsonb_object_agg(axis, jsonb_build_object(
        'source','palais','value',v,'observedAt',up.updated_at)), '{}'::jsonb)
      FROM (VALUES
        ('racines_horizons',up.axe_racines_horizons), ('taniere_nomade',up.axe_taniere_nomade),
        ('exigeant_enthousiaste',up.axe_exigeant_enthousiaste), ('foule_secret',up.axe_foule_secret),
        ('maquis_table',up.axe_maquis_table)
      ) AS axes(axis,v) WHERE v <> 0
    ) INTO confidence, facts
    FROM public.user_palais up JOIN public.spawters s ON s.id = up.spawter_id
    WHERE up.spawter_id = subject AND NOT s.is_banned;

  ELSIF p_kind = 'dish' THEN
    SELECT CASE WHEN m.price_xof IS NULL THEN '{}'::jsonb ELSE jsonb_build_object(
      'price_xof',jsonb_build_object('value',m.price_xof,'source','menu','observedAt',m.observed_on)
    ) END || jsonb_build_object('anchoring',jsonb_build_object('value',concat_ws(' · ',p.name,nullif(btrim(p.neighborhood),'')),
        'source','menu','observedAt',m.observed_on)) INTO facts
    FROM public.menu_items m JOIN public.places p ON p.id = m.place_id
    WHERE m.id = p_id AND m.is_published AND p.is_published;

  ELSIF p_kind = 'event' THEN
    -- 0049 et 0110. Le statut « confirmed » par défaut d'une ancienne ligne
    -- sans vérification ne constitue pas une confirmation de l'occurrence.
    IF subject IS NULL THEN RETURN NULL; END IF;
    SELECT (
      SELECT coalesce(jsonb_object_agg(axis,jsonb_build_object(
        'value',v,'source','event','observedAt',e.verified_at)), '{}'::jsonb)
      FROM (VALUES
        ('kind',to_jsonb(e.kind)), ('starts_at',to_jsonb(e.starts_at)),
        ('adult_xof',to_jsonb(e.adult_xof)), ('child_xof',to_jsonb(e.child_xof)),
        ('price_label',to_jsonb(nullif(btrim(e.price_label),''))),
        ('status',to_jsonb(CASE WHEN e.verified_at <= now() OR e.status <> 'confirmed' THEN e.status END)),
        ('source',to_jsonb(nullif(btrim(e.source),'')))
      ) AS fields(axis,v) WHERE v IS NOT NULL
    ) INTO facts
    FROM public.place_events e JOIN public.places p ON p.id = e.place_id
    WHERE e.id = p_id AND e.is_published AND p.is_published
      AND coalesce(e.ends_at,e.starts_at) >= now()
      AND (e.holiday_season IS NULL OR e.verified_at <= now());

  ELSIF p_kind = 'place' THEN
    -- La révélation seule ne suffit pas. Recompter les avis publics éligibles,
    -- exclure les amorçages et vérifier que l'axe possède un signal pertinent.
    -- Le modèle 0112 ne déplace jamais Local/International avec les avis.
    WITH reviews AS (
      SELECT count(*) AS n,
        bool_or(r.tags && ARRAY['copieux','cher']) AS budget,
        bool_or(r.tags && ARRAY['ambiance_top','a_refaire']) AS popular,
        bool_or(r.tags && ARRAY['rapide','ambiance_top']) AS dress,
        bool_or(r.tags && ARRAY['copieux','rapide','cher']) AS standing,
        avg(coalesce((r.note_cuisine + r.note_cadre + r.note_service) / 3,r.note_etoiles::numeric)) AS rating
      FROM public.public_reviews r WHERE r.place_id = p_id AND NOT r.is_seed
    ), traffic AS (
      SELECT count(*) > 50 AS busy, min(sc.arrived_at) <= now() - interval '365.25 days' AS established
      FROM public.spawt_checkin sc WHERE sc.place_id = p_id AND sc.is_verified
        AND NOT sc.is_seed AND NOT sc.is_cancelled AND sc.deleted_at IS NULL
        AND (sc.consumed_products IS NOT NULL OR sc.dish_name IS NOT NULL)
    )
    SELECT (
      SELECT coalesce(jsonb_object_agg(axis, jsonb_build_object(
        'value',reading, 'source',origin, 'observedAt',a.updated_at,
        'count',CASE WHEN origin = 'reviews' THEN r.n END
      )), '{}'::jsonb)
      FROM (VALUES
        ('local_international',a.axe_local_international,a.base_axe_local_international,false,
          CASE WHEN (a.axe_local_international < 0 AND p.cuisine && ARRAY['ivoirienne','ouest_africaine','africaine','grillades','maquis'])
                 OR (a.axe_local_international > 0 AND p.cuisine && ARRAY['francaise','italienne','asiatique','libanaise','burger_pizza'])
            THEN 'cuisine' END),
        ('budget_premium',a.axe_budget_premium,a.base_axe_budget_premium,r.budget,
          CASE WHEN p.price_tier IS NOT NULL OR p.avg_ticket_xof > 0 THEN 'price' END),
        ('populaire_prive',a.axe_populaire_prive,a.base_axe_populaire_prive,r.popular,
          CASE WHEN t.busy AND a.axe_populaire_prive < 0 THEN 'traffic' END),
        ('informel_etabli',a.axe_informel_etabli,a.base_axe_informel_etabli,
          r.standing OR (a.base_axe_informel_etabli = 0 AND r.n >= 10 AND r.rating >= 4.2),
          CASE WHEN (t.busy OR t.established) AND a.axe_informel_etabli > 0 THEN 'traffic' END),
        ('decontracte_habille',a.axe_decontracte_habille,a.base_axe_decontracte_habille,r.dress,NULL)
      ) AS axes(axis,raw,base,review_signal,derived)
      CROSS JOIN LATERAL (SELECT CASE
        WHEN review_signal AND r.n >= 5 AND r.n = a.total_reviews AND a.adn_revealed_at IS NOT NULL THEN 'reviews'
        WHEN base <> 0 THEN 'editorial'
        WHEN NOT coalesce(review_signal,false) THEN derived
      END AS origin) provenance
      CROSS JOIN LATERAL (SELECT CASE WHEN origin = 'editorial' THEN base ELSE raw END AS reading) shown
      WHERE origin IS NOT NULL AND abs(reading) BETWEEN 0.1::real AND 1
    ) INTO facts
    FROM public.places p JOIN public.place_adn a ON a.place_id = p.id
    CROSS JOIN reviews r CROSS JOIN traffic t
    WHERE p.id = p_id AND p.is_published;
  ELSE
    RETURN NULL;
  END IF;

  IF facts IS NULL THEN RETURN NULL; END IF;
  IF p_kind IN ('dish','event') THEN
    SELECT facts || coalesce(jsonb_object_agg(t.axis,jsonb_build_object(
      'source','editorial','value',btrim(t.value),'sourceLabel',btrim(t.source_label),
      'observedAt',t.observed_on)), '{}'::jsonb) INTO facts
    FROM public.adn_editorial_traits t WHERE t.is_published
      AND ((p_kind = 'dish' AND t.menu_item_id = p_id) OR (p_kind = 'event' AND t.event_id = p_id));
  END IF;
  RETURN jsonb_build_object('id',p_id,'kind',p_kind,'traits',facts,'confidence',confidence);
END $$;
REVOKE ALL ON FUNCTION public.adn_trace(text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.adn_trace(text,uuid) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
