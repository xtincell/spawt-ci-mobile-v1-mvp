-- ============================================================================
-- Migration 0106 — La Bande de la bêta 2 (drapeau `beta-social`)
-- ============================================================================
-- FICHIER SEULEMENT : à appliquer par Alexandre, après sauvegarde, quand il le décide. Tout est
-- additif. L'app tourne sans : chaque lecture de ce qui suit est isolée et, si elle échoue, l'écran
-- cache la fonction et reste entier.
--
--  1. « Utile », la seule réaction sur un avis : table `review_useful` (lecture de ses seules
--     réactions, aucun compteur exposé) et `set_review_useful()`.
--  2. Le statut du passage d'un avis public (vérifié ou déclaré) : `review_passages()`. La vue
--     `public_reviews` n'est pas touchée (la 0101 la redéfinit déjà).
--  3. « D'accord avec toi sur N axes sur 5 » : `spawter_palais_accord()`, calculé ici pour ne jamais
--     exposer le Palais de l'autre (règle identique à `palaisAccord`, app/src/lib/bande-social.ts) :
--     les deux Palais nets (confiance ≥ 0,3, le seuil du % pour toi), un axe compte quand les deux
--     lectures sont nettes (|v| ≥ 0,1) et du même côté.
--  4. Décider ensemble : `crew_envies()`, les envies de ceux qui ont déjà partagé un Crew avec toi
--     (les envies restent privées ailleurs).
--  5. Les voix de ta commune : `commune_voices()`, des visages sans rang ni nombre.
--  6. Le parrainage : `referral_progress()`, la mesure exacte du badge (`check_and_award_badges`).
--  7. Le vote sans l'app (page du site `spawt.online/vote/<CODE>`) : bulletins anonymes
--     `crew_guest_ballots` (jeton haché, prénom), `crew_public_ballot()`, `crew_guest_vote()`,
--     `crew_guest_counts()` (lu par l'app pour compter ces votes), `purge_crew_guest_ballots()`
--     (30 jours, à planifier).
-- Date : 2026-12-11

-- ━━━ 1. « Utile » ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CREATE TABLE public.review_useful (
  review_id  uuid NOT NULL REFERENCES public.spawt_checkin(id) ON DELETE CASCADE,
  spawter_id uuid NOT NULL REFERENCES public.spawters(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (review_id, spawter_id)
);
COMMENT ON TABLE public.review_useful IS
  'Bêta 2 — « Utile » : la seule réaction sur un avis. Chacun ne lit que les siennes ; aucun '
  'compteur n''est exposé. Écriture par set_review_useful() seulement. Nourrit commune_voices().';
CREATE INDEX review_useful_spawter_idx ON public.review_useful (spawter_id, created_at DESC);
CREATE INDEX review_useful_created_idx ON public.review_useful (created_at);

ALTER TABLE public.review_useful ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.review_useful FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.review_useful TO authenticated;
CREATE POLICY review_useful_select_own ON public.review_useful
  FOR SELECT TO authenticated
  USING (spawter_id = auth.uid());

-- L'auteur affiché d'un avis : l'attribution (avis fondateurs, 0072) prime sur le compte qui l'a saisi.
CREATE OR REPLACE FUNCTION public.set_review_useful(p_review uuid, p_on boolean)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_author uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'set_review_useful: sign in first' USING ERRCODE = '42501';
  END IF;
  SELECT COALESCE(a.spawter_id, sc.spawter_id) INTO v_author
    FROM public.spawt_checkin sc
    JOIN public.places p ON p.id = sc.place_id AND p.is_published
    LEFT JOIN public.review_author_attributions a ON a.review_id = sc.id
   WHERE sc.id = p_review
     AND sc.note_etoiles IS NOT NULL
     AND sc.deleted_at IS NULL
     AND sc.is_cancelled = false
     AND sc.is_seed = false;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'set_review_useful: no such public review' USING ERRCODE = '22023';
  END IF;
  IF v_author = v_uid THEN
    RAISE EXCEPTION 'set_review_useful: not on your own review' USING ERRCODE = '22023';
  END IF;
  IF COALESCE(p_on, false) THEN
    INSERT INTO public.review_useful (review_id, spawter_id) VALUES (p_review, v_uid)
      ON CONFLICT DO NOTHING;
    RETURN true;
  END IF;
  DELETE FROM public.review_useful WHERE review_id = p_review AND spawter_id = v_uid;
  RETURN false;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.set_review_useful(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_review_useful(uuid, boolean) TO authenticated;

-- ━━━ 2. Statut du passage d'un avis public ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- Seulement pour les avis déjà publics (mêmes conditions que la vue public_reviews), cent au plus.
-- Rien sur la position ni l'heure du passage.
CREATE OR REPLACE FUNCTION public.review_passages(p_ids uuid[])
RETURNS TABLE (review_id uuid, verified boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT sc.id, sc.is_verified
    FROM public.spawt_checkin sc
    JOIN public.places p ON p.id = sc.place_id AND p.is_published
   WHERE sc.id = ANY ((COALESCE(p_ids, '{}'::uuid[]))[1:100])
     AND sc.note_etoiles IS NOT NULL
     AND sc.deleted_at IS NULL
     AND sc.is_cancelled = false
     AND sc.is_seed = false;
$$;
REVOKE EXECUTE ON FUNCTION public.review_passages(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.review_passages(uuid[]) TO anon, authenticated;

-- ━━━ 3. D'accord avec toi sur N axes sur 5 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- Rend {"ready": false} quand on ne compare pas (pas connecté, soi-même, un Palais absent ou sous
-- 0,3), sinon {"ready": true, "axes": [{"axis": "taniere_nomade", "pole": "pos"}, …]} : seulement
-- les axes d'accord, jamais les valeurs de l'autre.
CREATE OR REPLACE FUNCTION public.spawter_palais_accord(p_other uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_me jsonb;
  v_other jsonb;
  v_axis text;
  v_a double precision;
  v_b double precision;
  v_axes jsonb := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL OR p_other IS NULL OR p_other = v_uid THEN
    RETURN jsonb_build_object('ready', false);
  END IF;
  SELECT to_jsonb(up) INTO v_me FROM public.user_palais up WHERE up.spawter_id = v_uid;
  SELECT to_jsonb(up) INTO v_other
    FROM public.user_palais up
    JOIN public.spawters s ON s.id = up.spawter_id AND s.is_banned = false
   WHERE up.spawter_id = p_other;
  IF v_me IS NULL OR v_other IS NULL
     OR COALESCE((v_me ->> 'confidence_score')::double precision, 0) < 0.3
     OR COALESCE((v_other ->> 'confidence_score')::double precision, 0) < 0.3 THEN
    RETURN jsonb_build_object('ready', false);
  END IF;
  FOREACH v_axis IN ARRAY ARRAY['racines_horizons','taniere_nomade','exigeant_enthousiaste','foule_secret','maquis_table'] LOOP
    v_a := COALESCE((v_me ->> ('axe_' || v_axis))::double precision, 0);
    v_b := COALESCE((v_other ->> ('axe_' || v_axis))::double precision, 0);
    IF abs(v_a) >= 0.1 AND abs(v_b) >= 0.1 AND sign(v_a) = sign(v_b) THEN
      v_axes := v_axes || jsonb_build_array(jsonb_build_object(
        'axis', v_axis, 'pole', CASE WHEN v_a > 0 THEN 'pos' ELSE 'neg' END));
    END IF;
  END LOOP;
  RETURN jsonb_build_object('ready', true, 'axes', v_axes);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.spawter_palais_accord(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.spawter_palais_accord(uuid) TO authenticated;

-- ━━━ 4. Décider ensemble : les envies de ton Crew ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- Les envies (saved_places) restent privées : on ne lit ici que celles des Spawters qui ont partagé
-- au moins une session de Crew avec toi, huit au plus, cinquante envies chacun, lieux publiés.
CREATE OR REPLACE FUNCTION public.crew_envies(p_spawters uuid[])
RETURNS TABLE (spawter_id uuid, place_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT ranked.spawter_id, ranked.place_id
    FROM (
      SELECT sp.spawter_id, sp.place_id,
             row_number() OVER (PARTITION BY sp.spawter_id ORDER BY sp.created_at DESC, sp.place_id) AS n
        FROM public.saved_places sp
        JOIN public.places p ON p.id = sp.place_id AND p.is_published
       WHERE auth.uid() IS NOT NULL
         AND sp.spawter_id = ANY ((COALESCE(p_spawters, '{}'::uuid[]))[1:8])
         AND sp.spawter_id <> auth.uid()
         AND EXISTS (
           SELECT 1
             FROM public.crew_members mine
             JOIN public.crew_members theirs ON theirs.session_id = mine.session_id
            WHERE mine.spawter_id = auth.uid()
              AND theirs.spawter_id = sp.spawter_id)
    ) ranked
   WHERE ranked.n <= 50
   ORDER BY ranked.spawter_id, ranked.n;
$$;
REVOKE EXECUTE ON FUNCTION public.crew_envies(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crew_envies(uuid[]) TO authenticated;

-- ━━━ 5. Les voix de ta commune ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- Les auteurs d'avis réels, sur un passage vérifié, dans les quartiers donnés (la commune et ses
-- quartiers, liste tenue par l'app), jugés « Utile » par quelqu'un d'autre pendant la fenêtre (un
-- mois au plus). Des visages : ni compte, ni rang ; l'ordre est alphabétique. 24 au plus.
CREATE OR REPLACE FUNCTION public.commune_voices(p_neighborhoods text[], p_from timestamptz, p_to timestamptz)
RETURNS TABLE (spawter_id uuid, display_name text, avatar_url text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH zone AS (
    SELECT DISTINCT lower(btrim(n)) AS name
      FROM unnest((COALESCE(p_neighborhoods, '{}'::text[]))[1:40]) n
     WHERE btrim(n) <> ''
  ), authors AS (
    SELECT DISTINCT COALESCE(a.spawter_id, sc.spawter_id) AS author
      FROM public.review_useful u
      JOIN public.spawt_checkin sc ON sc.id = u.review_id
      LEFT JOIN public.review_author_attributions a ON a.review_id = sc.id
      JOIN public.places p ON p.id = sc.place_id AND p.is_published
     WHERE p_from IS NOT NULL AND p_to IS NOT NULL
       AND p_to > p_from AND p_to - p_from <= interval '32 days'
       AND u.created_at >= p_from AND u.created_at < p_to
       AND sc.is_verified
       AND sc.is_seed = false
       AND sc.is_cancelled = false
       AND sc.deleted_at IS NULL
       AND sc.note_etoiles IS NOT NULL
       AND u.spawter_id <> COALESCE(a.spawter_id, sc.spawter_id)
       AND lower(btrim(p.neighborhood)) IN (SELECT name FROM zone)
  )
  SELECT s.id, s.display_name, s.avatar_url
    FROM authors
    JOIN public.spawters s ON s.id = authors.author AND s.is_banned = false
   ORDER BY lower(s.display_name), s.id
   LIMIT 24;
$$;
REVOKE EXECUTE ON FUNCTION public.commune_voices(text[], timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.commune_voices(text[], timestamptz, timestamptz) TO authenticated;

-- ━━━ 6. Le parrainage ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- La même mesure que le badge (`parrainages` de check_and_award_badges, 0036) : les inscriptions
-- comptées par le quiz pour ton code hérité. La table du quiz reste fermée au client.
CREATE OR REPLACE FUNCTION public.referral_progress()
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE((
    SELECT w.referral_count
      FROM public.spawters s
      JOIN public.meute_waitlist w ON w.referral_code = s.referral_code
     WHERE s.id = auth.uid()
  ), 0);
$$;
REVOKE EXECUTE ON FUNCTION public.referral_progress() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.referral_progress() TO authenticated;

-- ━━━ 7. Le vote sans l'app ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- L'invité ouvre spawt.online/vote/<CODE> depuis WhatsApp : ni app, ni compte, un prénom. Son
-- navigateur garde un jeton aléatoire ; la base n'en garde que l'empreinte (sha256). Un bulletin par
-- jeton et par session, qu'il peut corriger tant que la session est ouverte : il coche les lieux qui
-- lui vont (approbation). Bulletins purgés à 30 jours. Aucune lecture directe de la table.
CREATE TABLE public.crew_guest_ballots (
  session_id uuid NOT NULL REFERENCES public.crew_sessions(id) ON DELETE CASCADE,
  guest_hash text NOT NULL CHECK (guest_hash ~ '^[0-9a-f]{64}$'),
  first_name text NOT NULL CHECK (char_length(btrim(first_name)) BETWEEN 1 AND 40),
  place_ids  uuid[] NOT NULL CHECK (cardinality(place_ids) BETWEEN 1 AND 4),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id, guest_hash)
);
COMMENT ON TABLE public.crew_guest_ballots IS
  'Bêta 2 — vote du Crew depuis la page web, sans compte : empreinte du jeton, prénom, lieux qui '
  'lui vont. Accès par fonctions seulement. Purgé à 30 jours (purge_crew_guest_ballots).';
CREATE INDEX crew_guest_ballots_created_idx ON public.crew_guest_ballots (created_at);
ALTER TABLE public.crew_guest_ballots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.crew_guest_ballots FROM PUBLIC, anon, authenticated;

-- Le bulletin : les lieux en lice d'une session ouverte, dans l'ordre de proposition.
CREATE OR REPLACE FUNCTION public.crew_public_ballot(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_session public.crew_sessions%ROWTYPE;
BEGIN
  SELECT * INTO v_session FROM public.crew_sessions WHERE code = upper(btrim(COALESCE(p_code, '')));
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'session_not_found');
  END IF;
  IF v_session.status NOT IN ('open', 'voting') OR v_session.expires_at <= now() THEN
    RETURN jsonb_build_object('ok', false, 'code', 'session_closed');
  END IF;
  RETURN jsonb_build_object(
    'ok', true,
    'expires_at', v_session.expires_at,
    'places', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'place_id', p.id, 'name', p.name, 'neighborhood', p.neighborhood,
               'cuisine', p.cuisine, 'cover_photo_url', p.cover_photo_url)
             ORDER BY cp.created_at, cp.id)
        FROM public.crew_proposals cp
        JOIN public.places p ON p.id = cp.place_id AND p.is_published
       WHERE cp.session_id = v_session.id), '[]'::jsonb));
END;
$$;
REVOKE EXECUTE ON FUNCTION public.crew_public_ballot(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.crew_public_ballot(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.crew_guest_vote(p_code text, p_token text, p_first_name text, p_place_ids uuid[])
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_session public.crew_sessions%ROWTYPE;
  v_hash text;
  v_places uuid[];
  v_guests integer;
BEGIN
  IF p_token IS NULL OR char_length(p_token) NOT BETWEEN 32 AND 128 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'bad_token');
  END IF;
  IF p_first_name IS NULL OR char_length(btrim(p_first_name)) NOT BETWEEN 1 AND 40 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'bad_name');
  END IF;
  SELECT * INTO v_session FROM public.crew_sessions WHERE code = upper(btrim(COALESCE(p_code, '')));
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'session_not_found');
  END IF;
  IF v_session.status NOT IN ('open', 'voting') OR v_session.expires_at <= now() THEN
    RETURN jsonb_build_object('ok', false, 'code', 'session_closed');
  END IF;
  SELECT array_agg(DISTINCT cp.place_id) INTO v_places
    FROM public.crew_proposals cp
   WHERE cp.session_id = v_session.id
     AND cp.place_id = ANY ((COALESCE(p_place_ids, '{}'::uuid[]))[1:4]);
  IF v_places IS NULL OR cardinality(v_places) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'no_place');
  END IF;
  v_hash := encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  SELECT count(*) INTO v_guests FROM public.crew_guest_ballots WHERE session_id = v_session.id;
  IF v_guests >= 30 AND NOT EXISTS (
       SELECT 1 FROM public.crew_guest_ballots WHERE session_id = v_session.id AND guest_hash = v_hash) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'too_many_guests');
  END IF;
  INSERT INTO public.crew_guest_ballots (session_id, guest_hash, first_name, place_ids)
  VALUES (v_session.id, v_hash, btrim(p_first_name), v_places)
  ON CONFLICT (session_id, guest_hash) DO UPDATE
    SET first_name = EXCLUDED.first_name, place_ids = EXCLUDED.place_ids, updated_at = now();
  RETURN jsonb_build_object('ok', true, 'places', to_jsonb(v_places));
END;
$$;
REVOKE EXECUTE ON FUNCTION public.crew_guest_vote(text, text, text, uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.crew_guest_vote(text, text, text, uuid[]) TO anon, authenticated;

-- Pour l'app : le nombre de « ça me va » des invités par lieu, aux seuls membres de la session.
CREATE OR REPLACE FUNCTION public.crew_guest_counts(p_session uuid)
RETURNS TABLE (place_id uuid, votes integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT pid, count(*)::integer
    FROM public.crew_guest_ballots b, unnest(b.place_ids) pid
   WHERE b.session_id = p_session
     AND public.is_crew_member(p_session, auth.uid())
   GROUP BY pid;
$$;
REVOKE EXECUTE ON FUNCTION public.crew_guest_counts(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crew_guest_counts(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.purge_crew_guest_ballots()
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH gone AS (
    DELETE FROM public.crew_guest_ballots WHERE created_at < now() - interval '30 days' RETURNING 1
  )
  SELECT count(*)::integer FROM gone;
$$;
REVOKE EXECUTE ON FUNCTION public.purge_crew_guest_ballots() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_crew_guest_ballots() TO service_role;
