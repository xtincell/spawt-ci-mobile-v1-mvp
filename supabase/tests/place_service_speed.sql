\set ON_ERROR_STOP on
BEGIN;
SET LOCAL request.jwt.claims = '{"role":"service_role"}';

INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current, phone_change, phone_change_token, reauthentication_token)
SELECT ('d1110000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid,
  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
  'service-speed-test-' || n || '@example.invalid', '', now(), now(), now(),
  '', '', '', '', '', '', '', '' FROM generate_series(1,6) n;

INSERT INTO public.spawters (id, phone_e164, display_name, country_code, is_seed, is_internal)
SELECT ('d1110000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid, '+22500001110' || lpad(n::text,2,'0'),
  'Test SQL 0111', 'CI', false, n = 6 FROM generate_series(1,6) n;

UPDATE public.spawters SET is_internal = true WHERE id='d1110000-0000-4000-8000-000000000006';

INSERT INTO public.places (id, name, lat, lng, descriptive_address, neighborhood, city, city_code, price_tier, is_published)
VALUES
  ('d1110000-0000-4000-8000-000000000100','Lieu SQL 0111',5.35,-3.99,'Fixture','Zone 4','Abidjan','abidjan',1,true),
  ('d1110000-0000-4000-8000-000000000200','Lieu publié avec peu de mesures',5.35,-3.99,'Fixture','Zone 4','Abidjan','abidjan',1,true),
  ('d1110000-0000-4000-8000-000000000300','Lieu privé SQL 0111',5.35,-3.99,'Fixture','Zone 4','Abidjan','abidjan',1,false);

INSERT INTO public.spawt_checkin (id, spawter_id, place_id, arrived_at, checked_in_at, check_in_type, geolocation_source, is_verified, note_etoiles, service_wait_minutes)
SELECT ('d1110000-0000-4000-8000-' || lpad((1000+i)::text,12,'0'))::uuid,
  ('d1110000-0000-4000-8000-' || lpad(a::text,12,'0'))::uuid,
  ('d1110000-0000-4000-8000-' || lpad(p::text,12,'0'))::uuid,
  now() - make_interval(days => days, mins => i * 30), now() - make_interval(days => days, mins => i * 30),
  'active', 'gps', verified, 4, minutes
FROM (VALUES (1,1,100,6,100,true),(2,1,100,4,8,true),(3,2,100,4,12,true),(4,3,100,4,16,true),
             (5,4,100,91,175,true),(6,5,100,4,180,false),(7,6,100,4,180,true),
             (8,1,200,3,5,true),(9,2,200,3,5,true),
             (10,1,300,2,5,true),(11,2,300,2,5,true),(12,3,300,2,5,true)) AS v(i,a,p,days,minutes,verified);

-- Simule la preuve persistée par verify_visit_presence, y compris pour les anciennes visites.
INSERT INTO public.visit_presence_evidence (spawt_id, spawter_id, place_id, lat, lng, accuracy_meters, measured_at, distance_meters)
SELECT id, spawter_id, place_id, 5.35, -3.99, 10, checked_in_at, 0
FROM public.spawt_checkin WHERE id::text LIKE 'd1110000-0000-4000-8000-%'
  AND id <> 'd1110000-0000-4000-8000-000000001006';

UPDATE public.spawt_checkin s SET geolocation_lat = e.lat, geolocation_lng = e.lng, flag_reason = NULL
FROM public.visit_presence_evidence e WHERE s.id = e.spawt_id AND s.id::text LIKE 'd1110000-0000-4000-8000-%';

DO $$ BEGIN
  BEGIN
    UPDATE public.spawt_checkin SET service_wait_minutes = 181 WHERE id='d1110000-0000-4000-8000-000000001002';
    RAISE EXCEPTION 'service_time_out_of_range_accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $$;

SET LOCAL ROLE anon;
SET LOCAL request.jwt.claims = '{"role":"anon"}';
DO $$ DECLARE result record; BEGIN
  SELECT * INTO STRICT result FROM public.place_service_speed('abidjan')
  WHERE place_id = 'd1110000-0000-4000-8000-000000000100';
  IF result.median_minutes <> 12 OR result.sample_count <> 3 THEN
    RAISE EXCEPTION 'Invalid median or count: %', result;
  END IF;
  IF EXISTS (SELECT 1 FROM public.place_service_speed('abidjan')
      WHERE place_id IN ('d1110000-0000-4000-8000-000000000200','d1110000-0000-4000-8000-000000000300'))
    OR EXISTS (SELECT 1 FROM public.place_service_speed('unknown-city')) THEN
    RAISE EXCEPTION 'Insufficient samples, an unpublished place, or wrong city exposed';
  END IF;
  IF has_column_privilege('anon','public.spawt_checkin','service_wait_minutes','SELECT')
    OR EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
      AND table_name = 'public_reviews' AND column_name = 'service_wait_minutes') THEN
    RAISE EXCEPTION 'Individual measurements accessible to anon';
  END IF;
END $$;
ROLLBACK;
