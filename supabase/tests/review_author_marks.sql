\set ON_ERROR_STOP on
-- 0116 : public_reviews expose la marque équipe et le titre choisi par l'auteur.
BEGIN;
CREATE FUNCTION pg_temp.i(n int) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT md5('author-marks/'||n)::uuid $$;
CREATE FUNCTION pg_temp.check_that(ok boolean,msg text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'Failed: %',msg; END IF; END $$;

INSERT INTO auth.users(id) SELECT pg_temp.i(n) FROM generate_series(1,2) n;
-- is_internal est posé par le serveur depuis la liste d'autorisation (0060).
INSERT INTO public.internal_phone_allowlist(phone_e164,note) VALUES ('+22577009601','test 0116');
INSERT INTO public.spawters(id,phone_e164,display_name) VALUES
(pg_temp.i(1),'+22577009601','Équipe'),(pg_temp.i(2),'+22577009602','Public');
SELECT pg_temp.check_that((SELECT is_internal FROM public.spawters WHERE id = pg_temp.i(1)),'allowlisted account is internal');
INSERT INTO public.cities(code,name,country,default_lat,default_lng,communes,is_active)
VALUES ('qa_marques','Ville marques','CI',5,-4,'[]',false);
INSERT INTO public.places(id,name,city,city_code,neighborhood,descriptive_address,is_published)
VALUES (pg_temp.i(10),'Adresse marques','Ville marques','qa_marques','Quartier','',true);
INSERT INTO public.collection_titres(spawter_id,title_key,source,is_displayed) VALUES
(pg_temp.i(1),'title.archetype.braise','badge',true),
(pg_temp.i(2),'title.archetype.lame','badge',false);
INSERT INTO public.spawt_checkin(id,spawter_id,place_id,arrived_at,checked_in_at,check_in_type,geolocation_source,note_etoiles,created_at)
SELECT pg_temp.i(20+n),pg_temp.i(n),pg_temp.i(10),timestamptz '2026-12-01 12:00+00',timestamptz '2026-12-01 12:00+00','active','gps',4,timestamptz '2026-12-01 12:00+00'
FROM generate_series(1,2) n;

SET LOCAL ROLE anon;
SELECT pg_temp.check_that((SELECT is_team AND displayed_title = 'title.archetype.braise' FROM public.public_reviews WHERE id = pg_temp.i(21)),
  'team author shows the mark and the chosen title');
SELECT pg_temp.check_that((SELECT NOT is_team AND displayed_title IS NULL FROM public.public_reviews WHERE id = pg_temp.i(22)),
  'a title that is not displayed stays private');
ROLLBACK;
