-- Avis structurés (0101) : plat, prix payé, ambiances. Droits réels du Spawter, du
-- staff et d'anon ; compatibilité des anciennes APK. Transaction annulée, aucun fixture
-- persistant. À jouer après 0101.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL request.jwt.claims = '{"role":"service_role"}';
INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current, phone_change, phone_change_token, reauthentication_token)
SELECT ('d1010000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid,
 '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'structured-sql-' || n || '@example.invalid', '', now(), now(), now(), '', '', '', '', '', '', '', '' FROM generate_series(1,3) n;
INSERT INTO public.spawters (id,phone_e164,display_name,country_code,is_seed) VALUES
 ('d1010000-0000-4000-8000-000000000001','+2250000101001','Auteur SQL 0101','CI',false),
 ('d1010000-0000-4000-8000-000000000003','+2250000101003','Autre Spawter SQL 0101','CI',false);
INSERT INTO public.spawt_staff (id,email,display_name,role,is_active) VALUES
 ('d1010000-0000-4000-8000-000000000002','structured-sql-2@example.invalid','Équipe SQL 0101','moderator',true);
INSERT INTO public.places (id,name,lat,lng,descriptive_address,neighborhood,city,price_tier,is_published) VALUES
 ('d1010000-0000-4000-8000-000000000100','Lieu SQL de l''avis structuré',5.35,-3.99,'Fixture transactionnelle','Zone 4','Abidjan',1,true),
 ('d1010000-0000-4000-8000-000000000200','Autre lieu SQL 0101',5.36,-3.98,'Fixture transactionnelle','Cocody','Abidjan',2,true);
INSERT INTO public.menu_items (id,place_id,name,price_xof,source_url,observed_on,is_published) VALUES
 ('d1010000-0000-4000-8000-000000000111','d1010000-0000-4000-8000-000000000100','Cheese Corn Dog SQL',3000,'https://example.invalid/carte',current_date,true),
 ('d1010000-0000-4000-8000-000000000112','d1010000-0000-4000-8000-000000000100','Plat dépublié SQL',2000,'https://example.invalid/carte',current_date,false),
 ('d1010000-0000-4000-8000-000000000211','d1010000-0000-4000-8000-000000000200','Plat d''un autre lieu SQL',4000,'https://example.invalid/carte',current_date,true);

-- 1. Une ligne écrite sans les nouveaux champs (APK 1.1.x) prend les défauts.
INSERT INTO public.spawt_checkin (id,spawter_id,place_id,arrived_at,check_in_type,geolocation_source,is_verified,note_etoiles,note_cuisine,note_cadre,note_service)
VALUES ('d1010000-0000-4000-8000-000000000101','d1010000-0000-4000-8000-000000000001','d1010000-0000-4000-8000-000000000100',now() - interval '1 day','manual','manual',false,4,4,4,4);
DO $$ BEGIN
 IF (SELECT ambiances <> '{}' OR price_paid_xof IS NOT NULL OR dish_id IS NOT NULL OR dish_name IS NOT NULL
       FROM public.spawt_checkin WHERE id='d1010000-0000-4000-8000-000000000101') THEN
  RAISE EXCEPTION 'ASSERT legacy row must keep empty structured fields'; END IF;
END $$;

-- 2. Le Spawter publie son avis structuré, avec ses propres droits.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"role":"authenticated","sub":"d1010000-0000-4000-8000-000000000001"}';
INSERT INTO public.spawt_checkin (id,spawter_id,place_id,arrived_at,check_in_type,geolocation_source,is_verified,note_etoiles,note_cuisine,note_cadre,note_service,texte_avis,dish_id,price_paid_xof,ambiances)
VALUES ('d1010000-0000-4000-8000-000000000102','d1010000-0000-4000-8000-000000000001','d1010000-0000-4000-8000-000000000100',now(),'manual','manual',false,4,4,4,3,
 'Le corn dog file comme il faut','d1010000-0000-4000-8000-000000000111',8500,ARRAY['tete-a-tete','calme']);
DO $$ DECLARE r record; BEGIN
 SELECT dish_id, dish_name, price_paid_xof, ambiances INTO r FROM public.spawt_checkin WHERE id='d1010000-0000-4000-8000-000000000102';
 IF r.dish_id <> 'd1010000-0000-4000-8000-000000000111' OR r.dish_name <> 'Cheese Corn Dog SQL' OR r.price_paid_xof <> 8500
    OR r.ambiances <> ARRAY['tete-a-tete','calme'] THEN
  RAISE EXCEPTION 'ASSERT structured review not stored as sent (dish name must come from the menu)'; END IF;
 SELECT dish_id, dish_name, price_paid_xof, ambiances INTO r FROM public.public_reviews WHERE id='d1010000-0000-4000-8000-000000000102';
 IF r.dish_id <> 'd1010000-0000-4000-8000-000000000111' OR r.dish_name <> 'Cheese Corn Dog SQL' OR r.price_paid_xof <> 8500
    OR r.ambiances <> ARRAY['tete-a-tete','calme'] THEN
  RAISE EXCEPTION 'ASSERT public view must expose the structured fields'; END IF;
END $$;

-- 3. Un plat d'un autre lieu se détache sans bloquer l'avis ; le nom choisi reste.
UPDATE public.spawt_checkin SET dish_id='d1010000-0000-4000-8000-000000000211', dish_name='Mochi mangue-passion'
 WHERE id='d1010000-0000-4000-8000-000000000102';
DO $$ BEGIN
 IF (SELECT dish_id IS NOT NULL OR dish_name <> 'Mochi mangue-passion' FROM public.spawt_checkin WHERE id='d1010000-0000-4000-8000-000000000102') THEN
  RAISE EXCEPTION 'ASSERT foreign dish must be detached, typed name kept'; END IF;
END $$;

-- 4. Plat dépublié : le lien reste en base, la vue ne montre que le nom.
UPDATE public.spawt_checkin SET dish_id='d1010000-0000-4000-8000-000000000112', dish_name=NULL
 WHERE id='d1010000-0000-4000-8000-000000000102';
DO $$ DECLARE r record; BEGIN
 SELECT dish_id, dish_name INTO r FROM public.public_reviews WHERE id='d1010000-0000-4000-8000-000000000102';
 IF r.dish_id IS NOT NULL OR r.dish_name <> 'Plat dépublié SQL' THEN
  RAISE EXCEPTION 'ASSERT unpublished dish must not be linked publicly'; END IF;
 IF (SELECT dish_id <> 'd1010000-0000-4000-8000-000000000112' FROM public.spawt_checkin WHERE id='d1010000-0000-4000-8000-000000000102') THEN
  RAISE EXCEPTION 'ASSERT unpublished dish of the same place must stay attached'; END IF;
END $$;

-- 5. Bornes du prix, vocabulaire et nombre des ambiances, longueur du nom.
DO $$
DECLARE bad text[];
BEGIN
 FOREACH bad SLICE 1 IN ARRAY ARRAY[
   ARRAY['price','99'], ARRAY['price','500001'], ARRAY['price','0'],
   ARRAY['ambiances','{maquis,calme,terrasse,business}'], ARRAY['ambiances','{ferme-tard}'],
   ARRAY['ambiances','{calme,calme}'], ARRAY['ambiances','{musique-live}'],
   ARRAY['dish_name',''], ARRAY['dish_name','   '], ARRAY['dish_name', repeat('x', 81)]] LOOP
  BEGIN
   IF bad[1] = 'price' THEN
    UPDATE public.spawt_checkin SET price_paid_xof = bad[2]::integer WHERE id='d1010000-0000-4000-8000-000000000102';
   ELSIF bad[1] = 'ambiances' THEN
    UPDATE public.spawt_checkin SET ambiances = bad[2]::text[] WHERE id='d1010000-0000-4000-8000-000000000102';
   ELSE
    UPDATE public.spawt_checkin SET dish_name = bad[2] WHERE id='d1010000-0000-4000-8000-000000000102';
   END IF;
   RAISE EXCEPTION 'ASSERT % = % accepted', bad[1], bad[2];
  EXCEPTION WHEN check_violation THEN NULL;
  END;
 END LOOP;
 UPDATE public.spawt_checkin SET price_paid_xof = 100, ambiances = '{}' WHERE id='d1010000-0000-4000-8000-000000000102';
 UPDATE public.spawt_checkin SET price_paid_xof = 500000, ambiances = ARRAY['maquis','apres-match','gros-appetit'] WHERE id='d1010000-0000-4000-8000-000000000102';
 UPDATE public.spawt_checkin SET price_paid_xof = NULL WHERE id='d1010000-0000-4000-8000-000000000102';
END $$;

-- 6. L'upsert d'une ancienne APK (sans les nouvelles colonnes) ne les efface pas.
INSERT INTO public.spawt_checkin (id,spawter_id,place_id,arrived_at,check_in_type,geolocation_source,note_etoiles)
VALUES ('d1010000-0000-4000-8000-000000000102','d1010000-0000-4000-8000-000000000001','d1010000-0000-4000-8000-000000000100',now(),'manual','manual',5)
ON CONFLICT (id) DO UPDATE SET note_etoiles = EXCLUDED.note_etoiles;
DO $$ BEGIN
 IF (SELECT ambiances <> ARRAY['maquis','apres-match','gros-appetit'] OR dish_name <> 'Plat dépublié SQL'
       FROM public.spawt_checkin WHERE id='d1010000-0000-4000-8000-000000000102') THEN
  RAISE EXCEPTION 'ASSERT legacy upsert erased structured fields'; END IF;
END $$;

-- 7. Un autre Spawter ne touche pas à cet avis (RLS : aucune ligne visée).
SET LOCAL request.jwt.claims = '{"role":"authenticated","sub":"d1010000-0000-4000-8000-000000000003"}';
UPDATE public.spawt_checkin SET price_paid_xof = 1000 WHERE id='d1010000-0000-4000-8000-000000000102';

-- 8. Le staff ne réécrit pas les champs d'un avis ; il peut toujours le masquer.
SET LOCAL request.jwt.claims = '{"role":"authenticated","sub":"d1010000-0000-4000-8000-000000000002"}';
DO $$
DECLARE stmt text;
BEGIN
 FOREACH stmt IN ARRAY ARRAY[
   'UPDATE public.spawt_checkin SET price_paid_xof = 1000 WHERE id=''d1010000-0000-4000-8000-000000000102''',
   'UPDATE public.spawt_checkin SET ambiances = ''{calme}'' WHERE id=''d1010000-0000-4000-8000-000000000102''',
   'UPDATE public.spawt_checkin SET dish_name = ''Autre'' WHERE id=''d1010000-0000-4000-8000-000000000102''',
   'UPDATE public.spawt_checkin SET dish_id = ''d1010000-0000-4000-8000-000000000111'' WHERE id=''d1010000-0000-4000-8000-000000000102'''] LOOP
  BEGIN
   EXECUTE stmt;
   RAISE EXCEPTION 'ASSERT staff rewrote a review field: %', stmt;
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
 END LOOP;
END $$;

-- 9. La suppression d'un plat par un outil de l'équipe (droits du propriétaire, jeton
-- du staff) détache le plat des avis sans être refusée par le garde.
RESET ROLE;
DELETE FROM public.menu_items WHERE id='d1010000-0000-4000-8000-000000000112';
SET LOCAL request.jwt.claims = '{"role":"service_role"}';
DO $$ BEGIN
 IF (SELECT dish_id IS NOT NULL OR dish_name <> 'Plat dépublié SQL' OR price_paid_xof IS NOT NULL
       FROM public.spawt_checkin WHERE id='d1010000-0000-4000-8000-000000000102') THEN
  RAISE EXCEPTION 'ASSERT dish deletion must detach the dish, keep its name, and other accounts must not write'; END IF;
END $$;

-- 10. anon lit les champs publics, et toujours ni position ni passage.
SET LOCAL ROLE anon;
SET LOCAL request.jwt.claims = '{"role":"anon"}';
DO $$ BEGIN
 IF (SELECT ambiances FROM public.public_reviews WHERE id='d1010000-0000-4000-8000-000000000102') <> ARRAY['maquis','apres-match','gros-appetit'] THEN
  RAISE EXCEPTION 'ASSERT anon must read review ambiances'; END IF;
 IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='public_reviews'
            AND (column_name LIKE '%geolocation%' OR column_name IN ('arrived_at','left_at','checked_in_at','phone_e164'))) THEN
  RAISE EXCEPTION 'ASSERT private data exposed'; END IF;
END $$;
RESET ROLE;
ROLLBACK;
