BEGIN;
CREATE FUNCTION pg_temp.did(n int) RETURNS uuid LANGUAGE sql IMMUTABLE AS 'SELECT md5(''distribution-test/''||n)::uuid';
INSERT INTO auth.users(id) SELECT pg_temp.did(n) FROM generate_series(1,5)n;
INSERT INTO public.spawters(id,phone_e164,display_name)
 SELECT pg_temp.did(n),'+2257700010'||lpad(n::text,2,'0'),'Fixture' FROM generate_series(1,4)n;
INSERT INTO public.places(id,name,lat,lng,descriptive_address,neighborhood,city,cuisine,is_published)
 VALUES(pg_temp.did(10),'Lieu',5,-4,'','Cocody','Abidjan','{}',true);
INSERT INTO pilot_private.installs(id,secret,first_open_at,installed_at,existing,first_owner)
 SELECT pg_temp.did(20+n),pg_temp.did(30+n),'2026-10-01 09:05Z','2026-10-01 09:04Z',n=3,pg_temp.did(n) FROM generate_series(1,4)n;
INSERT INTO pilot_private.journeys(visit_key,source,person,install,clicked_at,claimed_at,acquisition)
 SELECT pg_temp.did(40+n),CASE WHEN n=4 THEN 'facebook' ELSE 'unknown' END,pg_temp.did(n),pg_temp.did(20+n),
  '2026-10-01 09:00Z','2026-10-01 09:10Z',n<>3 FROM (VALUES(1),(3),(4)) v(n);
INSERT INTO pilot_private.favorite_receipts(person,place_id,install,confirmed_at)
 SELECT pg_temp.did(n),pg_temp.did(10),pg_temp.did(20+n),'2026-10-01 09:15Z' FROM generate_series(1,4)n;
INSERT INTO pilot_private.favorite_receipts(person,place_id,install,confirmed_at) VALUES
 (pg_temp.did(1),pg_temp.did(10),NULL,'2026-10-01 09:16Z'),
 (pg_temp.did(1),pg_temp.did(10),pg_temp.did(21),'2026-10-01 09:06Z'),
 (pg_temp.did(1),pg_temp.did(10),pg_temp.did(21),'2026-10-02 00:00Z');
INSERT INTO public.spawt_staff(id,email,display_name,role,is_active) VALUES
 (pg_temp.did(5),'qa@example.invalid','Fixture','admin',true);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub',pg_temp.did(5)::text,true);
DO $$ DECLARE r jsonb; BEGIN
 r:=public.admin_pilot_funnel('2026-10-01Z','2026-10-02Z');
 IF NOT (r->'distribution_channels' @> '[{"channel":"site_direct","favorite_adds":2,"first_opens":2},{"channel":"not_established","favorite_adds":4,"first_opens":1}]')
 OR NOT (r->'recent' @> '[{"distribution_channel":"site_direct","origin":"unknown"},{"distribution_channel":"site_direct","origin":"facebook"},{"distribution_channel":"not_established","origin":"unknown"}]')
 OR (r->>'active')::int<>4 THEN RAISE EXCEPTION 'distribution incorrecte'; END IF;
 IF EXISTS (SELECT FROM jsonb_array_elements(public.admin_pilot_funnel('2026-10-03Z','2026-10-04Z')->'distribution_channels') x
 WHERE (x->>'favorite_adds')::int<>0 OR (x->>'first_opens')::int<>0) THEN RAISE EXCEPTION 'mauvaise fenêtre'; END IF;
END $$;
ROLLBACK;
