\set ON_ERROR_STOP on
-- 0110. Données fictives, annulées après les contrôles.
BEGIN;

CREATE FUNCTION pg_temp.fetes_id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE
AS $$ SELECT md5('fetes-0110/' || n)::uuid $$;
CREATE FUNCTION pg_temp.fetes_assert(test boolean, label text) RETURNS void LANGUAGE plpgsql
AS $$ BEGIN IF test IS DISTINCT FROM true THEN RAISE EXCEPTION 'Fêtes : %', label; END IF; END $$;
CREATE FUNCTION pg_temp.fetes_error(command text, expected text) RETURNS boolean LANGUAGE plpgsql
AS $$ BEGIN EXECUTE command; RETURN false; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE = expected; END $$;
CREATE FUNCTION pg_temp.fetes_mutate(mutation integer, action text, event integer, owner integer DEFAULT 1, day text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql AS $$
  SELECT public.mutate_holiday_outing(
    pg_temp.fetes_id(mutation), action, jsonb_build_object(
      'event_id', pg_temp.fetes_id(event), 'list_id', pg_temp.fetes_id(30),
      'holiday_season', 2026, 'event_title', 'Titre non canonique', 'event_selected_on', day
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

UPDATE public.place_events SET adult_xof = 0 WHERE id = pg_temp.fetes_id(12);
UPDATE public.place_events SET ends_at = starts_at + interval '1 day' WHERE id = pg_temp.fetes_id(13);
SELECT pg_temp.fetes_assert(
  (SELECT public.holiday_featured_until(e) = e.starts_at FROM public.place_events e WHERE id = pg_temp.fetes_id(12)),
  'la gratuité rend une sortie admissible jusqu’à son terme'
);
SELECT pg_temp.fetes_assert(
  (SELECT public.holiday_featured_until(e) IS NULL FROM public.place_events e WHERE id = pg_temp.fetes_id(13)),
  'un prix inconnu ne permet pas une mise en avant'
);
UPDATE public.place_events SET verified_at = now() - interval '8 days' WHERE id = pg_temp.fetes_id(12);
SELECT pg_temp.fetes_assert(
  (SELECT public.holiday_featured_until(e) < now() FROM public.place_events e WHERE id = pg_temp.fetes_id(12)),
  'la mise en avant expire après sept jours'
);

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
SELECT pg_temp.fetes_assert(NOT has_function_privilege(
  'anon', 'public.holiday_agenda(integer)', 'EXECUTE'
), 'agenda accessible à un compte, listes partagées accessibles sans compte');
RESET ROLE;

INSERT INTO public.place_events(id, place_id, title, starts_at, is_published)
VALUES (pg_temp.fetes_id(14), pg_temp.fetes_id(10), 'Événement classique', now() + interval '1 day', true);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', pg_temp.fetes_id(1)::text, true);
SELECT pg_temp.fetes_assert(
  (SELECT array_agg(id ORDER BY id) FROM public.place_events WHERE place_id = pg_temp.fetes_id(10))
    = ARRAY[pg_temp.fetes_id(14)],
  'les anciens écrans gardent les événements classiques'
);
SELECT pg_temp.fetes_assert(
  jsonb_array_length(public.holiday_agenda(2026)) = 2 AND NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(public.holiday_agenda(2026)) AS e
    WHERE e ? 'created_by' OR e ->> 'id' = pg_temp.fetes_id(11)::text
  ), 'agenda avec sorties publiques uniquement et champs explicites'
);
SELECT pg_temp.fetes_assert(pg_temp.fetes_error(
  'SELECT pg_temp.fetes_mutate(40, ''holiday_save'', 11)', '22023'
), 'ne permet pas de garder un brouillon');
SELECT pg_temp.fetes_mutate(40, 'holiday_save', 12);
SELECT pg_temp.fetes_mutate(40, 'holiday_save', 12);
SELECT pg_temp.fetes_mutate(41, 'holiday_save', 13);
SELECT pg_temp.fetes_assert(pg_temp.fetes_error(
  'SELECT pg_temp.fetes_mutate(48, ''holiday_save'', 13, 1, ''2026-02-30'')', '22023'
), 'rejette une date impossible');
SELECT pg_temp.fetes_assert(pg_temp.fetes_error(
  'SELECT pg_temp.fetes_mutate(48, ''holiday_save'', 13, 1, ''2000-01-01'')', '22023'
), 'rejette un jour hors de la sortie');
SELECT pg_temp.fetes_mutate(49, 'holiday_save', 13, 1,
  (((now() + interval '3 days') AT TIME ZONE 'Africa/Abidjan')::date)::text);
SELECT pg_temp.fetes_assert(
  (SELECT count(*) FROM public.outing_intent_events WHERE spawter_id = pg_temp.fetes_id(1) AND kind = 'save') = 2,
  'journalise un nouvel enregistrement, sans recompter le changement du jour ni la répétition'
);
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
SELECT pg_temp.fetes_assert(
  (public.public_outing_list(pg_temp.fetes_id(50)) -> 'items') @> jsonb_build_array(jsonb_build_object(
    'event_id', pg_temp.fetes_id(13), 'event_selected_on', ((now() + interval '3 days') AT TIME ZONE 'Africa/Abidjan')::date
  )), 'le jour choisi est transmis au lien partagé'
);
RESET ROLE;
UPDATE public.place_events SET status = 'cancelled',
  booking_url = 'https://example.org/reserver' WHERE id = pg_temp.fetes_id(13);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', pg_temp.fetes_id(1)::text, true);
SELECT pg_temp.fetes_assert(
  public.holiday_agenda(2026) @> jsonb_build_array(jsonb_build_object(
    'id', pg_temp.fetes_id(13), 'status', 'cancelled', 'booking_url', null, 'holiday_featured_until', null
  )), 'une annulation demeure visible et masque la réservation et la mise en avant'
);
RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.fetes_assert(
  (public.public_outing_list(pg_temp.fetes_id(50)) -> 'items') @> '[{"event_status": "cancelled"}]'::jsonb,
  'affiche une annulation sur une liste déjà partagée'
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
