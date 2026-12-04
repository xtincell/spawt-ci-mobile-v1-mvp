\set ON_ERROR_STOP on
BEGIN;
CREATE FUNCTION pg_temp.fid(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS 'SELECT md5(''favorite-rule/''||n)::uuid';
CREATE FUNCTION pg_temp.check_count(expected integer,label text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE actual integer;
BEGIN
 SELECT count(*) INTO actual FROM pilot_private.activations(now()-interval '1 hour',clock_timestamp()+interval '1 minute');
 IF actual<>expected THEN RAISE EXCEPTION '%: expected %, got %',label,expected,actual; END IF;
END $$;
INSERT INTO auth.users(id) SELECT pg_temp.fid(n) FROM generate_series(1,4)n;
INSERT INTO public.internal_phone_allowlist(phone_e164,note) VALUES('+22577000804','Fixture temporaire');
INSERT INTO public.spawters(id,phone_e164,display_name,is_demo,is_internal)
 SELECT pg_temp.fid(n),'+2257700080'||n,'Fixture',n=3,n=4 FROM generate_series(1,4)n;
INSERT INTO public.places(id,name,lat,lng,descriptive_address,neighborhood,city,cuisine,is_published)
 SELECT pg_temp.fid(n),'Lieu test '||n,5.3,-4,'','Cocody','Abidjan','{}',true FROM generate_series(20,21)n;
SELECT pg_temp.check_count(0,'avant geste');
INSERT INTO public.saved_places(spawter_id,place_id) VALUES(pg_temp.fid(1),pg_temp.fid(20));
SELECT pg_temp.check_count(1,'ajout depuis accueil ou autre surface sans consultation');
INSERT INTO public.saved_places(spawter_id,place_id) VALUES(pg_temp.fid(1),pg_temp.fid(20)) ON CONFLICT DO NOTHING;
INSERT INTO public.saved_places(spawter_id,place_id) VALUES(pg_temp.fid(1),pg_temp.fid(21));
DELETE FROM public.saved_places WHERE spawter_id=pg_temp.fid(1);
SELECT pg_temp.check_count(1,'rejeu, second lieu et retrait');
INSERT INTO public.saved_places(spawter_id,place_id) SELECT pg_temp.fid(n),pg_temp.fid(20) FROM generate_series(3,4)n;
SELECT pg_temp.check_count(1,'démo et interne exclus');
DO $$ BEGIN
 IF EXISTS (SELECT FROM pilot_private.usage WHERE event='place_viewed') THEN RAISE EXCEPTION 'vue fabriquée'; END IF;
 IF (SELECT count(*) FROM pilot_private.favorite_receipts WHERE person=pg_temp.fid(1))<>2 THEN RAISE EXCEPTION 'rejeu compté'; END IF;
 IF EXISTS (SELECT FROM pilot_private.activations(now()-interval '2 days',now()-interval '1 day')) THEN RAISE EXCEPTION 'mauvaise période'; END IF;
END $$;
ROLLBACK;
