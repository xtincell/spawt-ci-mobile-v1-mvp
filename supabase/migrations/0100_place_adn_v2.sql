-- 0100 — ADN des lieux v2 : PRD §6.2 et postures (plan validé par Alexandre le 07/12/2026).
--
-- Ce qui change dans recompute_place_adn_full :
--   1. Les étoiles d'un avis ne déplacent plus aucun axe. Elles poussaient « Décontracté → Habillé »
--      comme proxy de qualité : un lieu bien noté paraissait chic. La qualité reste dans la note
--      pondérée par stade (PRD §8.2) ; l'ADN décrit une posture.
--   2. Quand l'équipe n'a rien saisi pour un axe (base_axe_* = 0), une base est dérivée des faits connus :
--        - Local/International : la cuisine (ivoirienne, ouest-africaine, africaine, grillades, maquis = ici ;
--          fusion, café, pâtisserie, végétarienne, fruits de mer, autre = neutre ; le reste = ailleurs ;
--          mélange = neutre) ;
--        - Budget/Premium : le panier moyen (price_tier, sinon ticket moyen aux seuils de l'app :
--          10 000 / 15 000 / 25 000 F) ;
--        - Populaire/Privé : le trafic (plus de 50 spawts = populaire, seuil PRD §20.5) ;
--        - Informel/Établi : l'informel sert le tout-venant et ne peut se prévaloir ni d'un gros trafic
--          ni d'ancienneté ; l'établi peut se vanter de l'un ou l'autre. Gros trafic, ancienneté (années
--          depuis le premier spawt) et réputation installée (≥ 10 avis, note ≥ 4,2) poussent vers Établi,
--          borné à +0,6. Sans aucun de ces signes, l'axe reste à 0 (inconnu) : il revient à l'équipe.
--        - Décontracté/Habillé : décorum et code vestimentaire ne se déduisent pas ; éditorial seulement.
--      Une saisie de l'équipe (≠ 0) prime toujours sur la base dérivée.
--   3. Les tags d'avis continuent d'affiner l'ADN (inchangé). Note pondérée, seuils de révélation,
--      cliquet et confiance : inchangés.
-- Retour arrière : 0100_place_adn_v2.down.sql (fonction d'avant à l'identique, puis recalcul).

BEGIN;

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
  v_weight REAL; v_factor REAL; v_tag TEXT;
  v_local REAL; v_informel REAL; v_budget REAL; v_populaire REAL; v_decontracte REAL;
  v_total INTEGER := 0;
  v_all INTEGER := 0;
  v_weight_sum REAL := 0;
  v_rating_sum REAL := 0;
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
     AND sc.deleted_at IS NULL AND sc.is_verified = true;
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
           public.review_global_rating(sc.note_etoiles, sc.note_cuisine, sc.note_cadre, sc.note_service) AS note_globale,
           COALESCE(sp.stade, 'touriste') AS stade
      FROM public.spawt_checkin sc
      LEFT JOIN public.spawters sp ON sp.id = sc.spawter_id
     WHERE sc.place_id = p_place_id
       AND sc.note_etoiles IS NOT NULL
       AND sc.is_cancelled = false
       AND sc.deleted_at IS NULL
     ORDER BY sc.arrived_at, sc.id
  LOOP
    v_weight := CASE r.stade
      WHEN 'explorateur' THEN 1.5 WHEN 'detective' THEN 2.0
      WHEN 'djidji' THEN 2.5 WHEN 'guide' THEN 3.0 ELSE 1.0 END;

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

-- Un seul recalcul de tous les lieux avec les nouvelles règles.
SELECT public.recompute_place_adn_full(p.id) FROM public.places p;

COMMIT;
