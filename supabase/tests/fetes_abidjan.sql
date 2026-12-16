\set ON_ERROR_STOP on
-- 0110. Données fictives, annulées après les contrôles.
BEGIN;

CREATE FUNCTION pg_temp.fetes_id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE
AS $$ SELECT md5('fetes-0110/' || n)::uuid $$;
CREATE FUNCTION pg_temp.fetes_assert(test boolean, label text) RETURNS void LANGUAGE plpgsql
AS $$ BEGIN IF test IS DISTINCT FROM true THEN RAISE EXCEPTION 'Fêtes : %', label; END IF; END $$;
CREATE FUNCTION pg_temp.fetes_error(command text, expected text) RETURNS boolean LANGUAGE plpgsql
AS $$ BEGIN EXECUTE command; RETURN false; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE = expected; END $$;
CREATE FUNCTION pg_temp.fetes_mutate(mutation integer, action text, event integer, owner integer DEFAULT 1)
RETURNS jsonb LANGUAGE sql AS $$
  SELECT public.mutate_holiday_outing(
    pg_temp.fetes_id(mutation), action, jsonb_build_object(
      'event_id', pg_temp.fetes_id(event), 'list_id', pg_temp.fetes_id(30),
      'holiday_season', 2026, 'event_title', 'Titre non canonique'
    ), pg_temp.fetes_id(owner)
  );
$$;

INSERT INTO auth.users(id) VALUES (pg_temp.fetes_id(1)), (pg_temp.fetes_id(2));
INSERT INTO public.spawters(id, phone_e164, display_name)
VALUES (pg_temp.fetes_id(1), '+225770011001', 'Fictif 1'), (pg_temp.fetes_id(2), '+225770011002', 'Fictif 2');

INSERT INTO public.places(id, name, descriptive_address, neighborhood, city, is_published)
VALUES (pg_temp.fetes_id(10), 'Lieu fictif', 'Rue fictive', 'Cocody', 'Abidjan', true);

INSERT INTO public.place_events(id, place_id, title, starts_at, holiday_season)
VALUES (pg_temp.fetes_id(11), pg_temp.fetes_id(10), 'Brouillon fictif', now() + interval '1 day', 2026);
SELECT pg_temp.fetes_assert(pg_temp.fetes_error(
  'UPDATE public.place_events SET is_published = true WHERE id = pg_temp.fetes_id(11)', '23514'
), 'exige source, type, vérification et image pour publier');

INSERT INTO public.place_events(id, place_id, title, starts_at, holiday_season, kind, is_published, verified_at, source, image_url)
VALUES
  (pg_temp.fetes_id(12), pg_temp.fetes_id(10), 'Sortie fictive 1', now() + interval '1 day',
   2026, 'table', true, now(), 'Source fictive', 'https://example.org/fetes1.jpg'),
  (pg_temp.fetes_id(13), pg_temp.fetes_id(10), 'Sortie fictive 2', now() + interval '2 days',
   2026, 'brunch', true, now(), 'Source fictive', 'https://example.org/fetes2.jpg');

UPDATE public.place_events SET editorial_on = '2026-12-22', editorial_byline = 'Rédaction fictive' WHERE id = pg_temp.fetes_id(12);
SELECT pg_temp.fetes_assert(pg_temp.fetes_error(
  'UPDATE public.place_events SET editorial_on = ''2026-12-22'', editorial_byline = ''Rédaction fictive'' WHERE id = pg_temp.fetes_id(13)',
  '23505'
), 'une seule Une confirmée et publiée par jour');
SELECT pg_temp.fetes_assert(pg_temp.fetes_error(
  'UPDATE public.place_events SET editorial_on = ''2026-12-23'' WHERE id = pg_temp.fetes_id(13)',
  '23514'
), 'exige la signature du choix éditorial');

SET LOCAL ROLE anon;
SELECT pg_temp.fetes_assert(NOT has_function_privilege(
  'anon', 'public.mutate_holiday_outing(uuid,text,jsonb,uuid)', 'EXECUTE'
), 'écriture interdite sans compte');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', pg_temp.fetes_id(1)::text, true);
SELECT pg_temp.fetes_assert(pg_temp.fetes_error(
  'SELECT pg_temp.fetes_mutate(40, ''holiday_save'', 11)', '22023'
), 'ne permet pas de garder un brouillon');
SELECT pg_temp.fetes_mutate(40, 'holiday_save', 12);
SELECT pg_temp.fetes_mutate(40, 'holiday_save', 12);
SELECT pg_temp.fetes_mutate(41, 'holiday_save', 13);
SELECT pg_temp.fetes_assert(
  (SELECT array_agg(event_title ORDER BY event_title) FROM public.personal_list_items WHERE list_id = pg_temp.fetes_id(30))
    = ARRAY['Sortie fictive 1','Sortie fictive 2'],
  'répétition idempotente et deux sorties distinctes au même lieu'
);
SELECT set_config('request.jwt.claim.sub', pg_temp.fetes_id(2)::text, true);
SELECT pg_temp.fetes_assert(
  NOT EXISTS (SELECT 1 FROM public.personal_list_items WHERE list_id = pg_temp.fetes_id(30)),
  'liste privée isolée par compte'
);
SELECT pg_temp.fetes_assert(pg_temp.fetes_error(
  'SELECT pg_temp.fetes_mutate(42, ''holiday_remove'', 12)', '42501'
), 'refuse la modification pour le compte d’un autre');
RESET ROLE;

UPDATE public.personal_lists SET share_token = pg_temp.fetes_id(50) WHERE id = pg_temp.fetes_id(30);
SET LOCAL ROLE anon;
SELECT pg_temp.fetes_assert(
  jsonb_array_length(public.public_outing_list(pg_temp.fetes_id(50)) -> 'items') = 2,
  'partage les deux sorties publiées'
);
RESET ROLE;
UPDATE public.place_events SET is_published = false WHERE id = pg_temp.fetes_id(12);
SET LOCAL ROLE anon;
SELECT pg_temp.fetes_assert(
  jsonb_array_length(public.public_outing_list(pg_temp.fetes_id(50)) -> 'items') = 1,
  'une sortie retirée disparaît du lien partagé'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', pg_temp.fetes_id(1)::text, true);
SELECT pg_temp.fetes_mutate(42, 'holiday_remove', 12);
SELECT pg_temp.fetes_assert(
  (SELECT array_agg(event_id) FROM public.personal_list_items WHERE list_id = pg_temp.fetes_id(30)) = ARRAY[pg_temp.fetes_id(13)],
  'retire une sortie sans supprimer l’autre'
);
RESET ROLE;
ROLLBACK;
