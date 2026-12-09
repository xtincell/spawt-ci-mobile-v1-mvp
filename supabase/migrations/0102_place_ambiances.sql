-- ============================================================================
-- Migration 0102 — Ambiances des lieux (bêta 1, drapeau `beta-ambiances`, plan F12)
-- ============================================================================
-- Rien d'inventé : une ambiance n'est portée par un lieu que si elle a une source.
--
--   1. L'équipe. Table `place_ambiances`, remplie par « Ambiances en série » dans
--      admin.spawt, uniquement par la RPC `set_place_ambiances` (réservée à
--      l'équipe). `source` dit d'où vient ce que l'équipe a validé : elle-même
--      (`equipe`), le gérant (`gerant`) ou un Spawter qui le lui a dit (`spawter`).
--      `validated_by` et `validated_at` disent qui l'a validée et quand ;
--      `created_at`, depuis quand le lieu la porte.
--   2. Les Spawters. La colonne `spawt_checkin.ambiances` (migration 0101, avis
--      structurés : trois puces au plus par avis). Une ambiance votée est portée
--      dès que `ambiance_vote_threshold()` Spawters DIFFÉRENTS l'ont cochée dans
--      un avis réel : `is_seed = false`, noté, ni supprimé ni annulé. Les avis
--      fondateurs ne votent pas (même règle que la note de la Bande).
--
-- La vue publique `public_place_ambiances` réunit les deux, pour les lieux
-- publiés seulement : une ligne par lieu et par ambiance portée.
--
-- « Ça ferme tard » et « Ouvert maintenant » ne sont pas ici : l'app les déduit
-- des horaires (`app/src/lib/ambiance-filters.ts`). La liste des codes suit
-- `app/src/lib/ambiances.ts` (ambiances `votable: true`).
--
-- Dépend de 0101 (colonne `spawt_checkin.ambiances`) : la migration s'arrête net
-- si elle manque. Retour arrière : 0102_place_ambiances.down.sql.
-- Test : supabase/tests/place_ambiances.sql.
-- Date : 2026-12-09

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'spawt_checkin' AND column_name = 'ambiances'
  ) THEN
    RAISE EXCEPTION '0102 demande 0101 : la colonne public.spawt_checkin.ambiances est absente';
  END IF;
END $$;

-- ━━━ Vocabulaire ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- Les neuf ambiances qu'un Spawter peut cocher et que l'équipe peut valider.
CREATE FUNCTION public.ambiance_codes()
RETURNS text[] LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT ARRAY['maquis', 'tete-a-tete', 'enfants', 'business', 'apres-match',
               'fin-du-mois', 'terrasse', 'calme', 'gros-appetit']::text[]
$$;
COMMENT ON FUNCTION public.ambiance_codes() IS
  'Ambiances votables (app/src/lib/ambiances.ts, votable: true). « ferme-tard » n''y est pas : elle se déduit des horaires.';

-- Combien de Spawters différents, dans des avis réels, pour qu'une ambiance votée soit portée.
CREATE FUNCTION public.ambiance_vote_threshold()
RETURNS integer LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT 2 $$;
COMMENT ON FUNCTION public.ambiance_vote_threshold() IS
  'Seuil de votes (Spawters distincts, avis réels) pour qu''une ambiance soit portée par un lieu.';

-- ━━━ Ce que l'équipe a validé ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CREATE TABLE public.place_ambiances (
  place_id     uuid        NOT NULL REFERENCES public.places(id) ON DELETE CASCADE,
  ambiance     text        NOT NULL CHECK (ambiance = ANY (public.ambiance_codes())),
  source       text        NOT NULL CHECK (source IN ('equipe', 'gerant', 'spawter')),
  validated_by uuid        NOT NULL REFERENCES public.spawt_staff(id),
  validated_at timestamptz NOT NULL DEFAULT now(),
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (place_id, ambiance)
);
COMMENT ON TABLE public.place_ambiances IS
  'Ambiances validées par l''équipe (« Ambiances en série », admin.spawt). Écriture : set_place_ambiances() seulement. '
  'Lecture publique des lieux publiés, sans validated_by.';

ALTER TABLE public.place_ambiances ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.place_ambiances FROM PUBLIC, anon, authenticated;
-- La RLS filtre des lignes, pas des colonnes (leçon de 0066) : « validée par » ne sort pas.
GRANT SELECT (place_id, ambiance, source, validated_at, created_at)
  ON public.place_ambiances TO anon, authenticated;
CREATE POLICY place_ambiances_select_published ON public.place_ambiances
  FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.places p
                  WHERE p.id = place_ambiances.place_id AND p.is_published));
CREATE POLICY place_ambiances_select_staff ON public.place_ambiances
  FOR SELECT TO authenticated
  USING (public.is_active_staff());
-- Aucune policy d'écriture : ni anon, ni un Spawter, ni l'équipe en direct.

CREATE TRIGGER place_ambiances_content_revision
  AFTER INSERT OR UPDATE OR DELETE ON public.place_ambiances
  FOR EACH STATEMENT EXECUTE FUNCTION public.bump_public_content_revision();

-- ━━━ Écriture par l'équipe ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- Remplace l'ensemble des ambiances validées d'un lieu.
--   p_ambiances : l'ensemble voulu (vide = plus aucune) ;
--   p_source    : d'où viennent les ambiances AJOUTÉES (equipe, gerant, spawter) ;
--   p_expected  : l'ensemble lu par la page avant la saisie. S'il a changé
--                 entre-temps, rien n'est écrit (ambiances_revision_conflict).
-- Une ambiance gardée garde sa source et sa date d'entrée, et elle est revalidée
-- (validated_by, validated_at) : l'équipe vient de la confirmer.
-- Trace dans editorial_history, comme set_place_editorial_adn (ADN en série).
CREATE FUNCTION public.set_place_ambiances(
  p_place_id uuid, p_ambiances text[], p_source text, p_expected text[]
)
RETURNS text[] LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_wanted text[];
  v_expected text[];
  v_before text[];
  v_after text[];
BEGIN
  IF NOT public.is_active_staff() THEN
    RAISE EXCEPTION 'staff_required' USING ERRCODE = '42501';
  END IF;
  IF p_source IS NULL OR p_source NOT IN ('equipe', 'gerant', 'spawter') THEN
    RAISE EXCEPTION 'invalid_source' USING ERRCODE = '22023';
  END IF;
  IF p_ambiances IS NULL OR EXISTS (
    SELECT 1 FROM unnest(p_ambiances) a WHERE a IS NULL OR NOT (a = ANY (public.ambiance_codes()))
  ) THEN
    RAISE EXCEPTION 'invalid_ambiance' USING ERRCODE = '22023';
  END IF;

  PERFORM 1 FROM public.places WHERE id = p_place_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'place_missing' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(array_agg(DISTINCT a ORDER BY a), '{}') INTO v_wanted FROM unnest(p_ambiances) a;
  SELECT COALESCE(array_agg(DISTINCT e ORDER BY e), '{}') INTO v_expected FROM unnest(COALESCE(p_expected, '{}')) e;
  SELECT COALESCE(array_agg(ambiance ORDER BY ambiance), '{}') INTO v_before
    FROM public.place_ambiances WHERE place_id = p_place_id;
  IF v_before IS DISTINCT FROM v_expected THEN
    RAISE EXCEPTION 'ambiances_revision_conflict' USING ERRCODE = '40001';
  END IF;

  DELETE FROM public.place_ambiances
   WHERE place_id = p_place_id AND NOT (ambiance = ANY (v_wanted));
  INSERT INTO public.place_ambiances (place_id, ambiance, source, validated_by, validated_at)
  SELECT p_place_id, a, p_source, auth.uid(), now() FROM unnest(v_wanted) a
  ON CONFLICT (place_id, ambiance)
    DO UPDATE SET validated_by = EXCLUDED.validated_by, validated_at = EXCLUDED.validated_at;

  SELECT COALESCE(array_agg(ambiance ORDER BY ambiance), '{}') INTO v_after
    FROM public.place_ambiances WHERE place_id = p_place_id;
  INSERT INTO public.editorial_history (actor_id, entity_table, entity_key, before_value, after_value)
  VALUES (auth.uid(), 'place_ambiances', p_place_id::text,
          jsonb_build_object('ambiances', to_jsonb(v_before)),
          jsonb_build_object('ambiances', to_jsonb(v_after), 'source', p_source));
  RETURN v_after;
END $$;
REVOKE ALL ON FUNCTION public.set_place_ambiances(uuid, text[], text, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_place_ambiances(uuid, text[], text, text[]) TO authenticated;

-- ━━━ Ce que l'app lit ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- Une ligne par lieu publié et par ambiance portée :
--   source  : celle de l'équipe si elle l'a validée, sinon « avis » (votes des Spawters) ;
--   votes   : Spawters distincts qui l'ont cochée dans un avis réel (0 si personne) ;
--   seen_at : la preuve la plus récente (validation de l'équipe ou dernier avis qui la coche).
-- La vue s'exécute avec les droits de son propriétaire (lecture de spawt_checkin, fermée à anon) :
-- sa liste de colonnes EST le contrôle d'accès. Ni Spawter, ni avis, ni « validée par » n'en sortent.
CREATE VIEW public.public_place_ambiances WITH (security_barrier = true) AS
WITH votes AS (
  SELECT sc.place_id, a.ambiance,
         count(DISTINCT sc.spawter_id)::integer AS votes,
         max(sc.created_at) AS last_vote_at
    FROM public.spawt_checkin sc
   CROSS JOIN LATERAL unnest(sc.ambiances) AS a(ambiance)
   WHERE sc.is_seed = false
     AND sc.note_etoiles IS NOT NULL
     AND sc.deleted_at IS NULL
     AND sc.is_cancelled = false
     AND a.ambiance = ANY (public.ambiance_codes())
   GROUP BY sc.place_id, a.ambiance
), carried AS (
  SELECT COALESCE(t.place_id, v.place_id) AS place_id,
         COALESCE(t.ambiance, v.ambiance) AS ambiance,
         COALESCE(t.source, 'avis') AS source,
         COALESCE(v.votes, 0) AS votes,
         GREATEST(t.validated_at, v.last_vote_at) AS seen_at
    FROM public.place_ambiances t
    FULL JOIN votes v ON v.place_id = t.place_id AND v.ambiance = t.ambiance
   WHERE t.place_id IS NOT NULL OR v.votes >= public.ambiance_vote_threshold()
)
SELECT c.place_id, c.ambiance, c.source, c.votes, c.seen_at
  FROM carried c
  JOIN public.places p ON p.id = c.place_id
 WHERE p.is_published;

COMMENT ON VIEW public.public_place_ambiances IS
  'Ambiances portées par les lieux publiés : validées par l''équipe, ou cochées par au moins '
  'ambiance_vote_threshold() Spawters distincts dans des avis réels (is_seed = false). '
  'Droits du propriétaire : la liste de colonnes est le contrôle d''accès.';

REVOKE ALL ON public.public_place_ambiances FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_place_ambiances TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
