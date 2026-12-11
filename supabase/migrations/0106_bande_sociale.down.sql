-- Retour de la 0106 (Bande de la bêta 2). Les réactions « Utile » et les bulletins des invités sont
-- perdus ; rien d'autre n'est touché. L'app cache d'elle-même ce qui en dépendait.
DROP FUNCTION IF EXISTS public.purge_crew_guest_ballots();
DROP FUNCTION IF EXISTS public.crew_guest_counts(uuid);
DROP FUNCTION IF EXISTS public.crew_guest_vote(text, text, text, uuid[]);
DROP FUNCTION IF EXISTS public.crew_public_ballot(text);
DROP TABLE IF EXISTS public.crew_guest_ballots;
DROP FUNCTION IF EXISTS public.referral_progress();
DROP FUNCTION IF EXISTS public.commune_voices(text[], timestamptz, timestamptz);
DROP FUNCTION IF EXISTS public.crew_envies(uuid[]);
DROP FUNCTION IF EXISTS public.spawter_palais_accord(uuid);
DROP FUNCTION IF EXISTS public.review_passages(uuid[]);
DROP FUNCTION IF EXISTS public.set_review_useful(uuid, boolean);
DROP TABLE IF EXISTS public.review_useful;
