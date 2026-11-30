-- Test de la lecture équipe (staff-read.sql), dans une transaction annulée.
-- Crée ses propres comptes et espaces fictifs : ne dépend d'aucune ligne
-- existante et ne laisse rien derrière lui.
--   a… = propriétaire d'un espace, hors équipe     b… = autre propriétaire
--   c… = membre actif de l'équipe, sans espace     d… = membre désactivé
--   e… = compte connecté quelconque
BEGIN;
INSERT INTO auth.users(id) VALUES
 ('aaaaaaaa-0000-4000-8000-000000000001'),('bbbbbbbb-0000-4000-8000-000000000002'),
 ('cccccccc-0000-4000-8000-000000000003'),('dddddddd-0000-4000-8000-000000000004'),
 ('eeeeeeee-0000-4000-8000-000000000005');
INSERT INTO public.spawt_staff(id,email,display_name,role,is_active) VALUES
 ('cccccccc-0000-4000-8000-000000000003','equipe-test@exemple.invalid','Équipe (test)','operator',true),
 ('dddddddd-0000-4000-8000-000000000004','ancien-test@exemple.invalid','Ancien (test)','admin',false);
INSERT INTO public.pro_workspaces(id,owner_id,slug,data) VALUES
 ('11111111-0000-4000-8000-00000000000a','aaaaaaaa-0000-4000-8000-000000000001','test-lieu-a',
  '{"place":{"name":"Lieu A (test)","neighborhood":"Zone 4"},"menu":[],"programs":[],"actions":[],"reviews":[],"replies":{}}'),
 ('22222222-0000-4000-8000-00000000000b','bbbbbbbb-0000-4000-8000-000000000002','test-lieu-b',
  '{"place":{"name":"Lieu B (test)","neighborhood":"Cocody"},"menu":[{"id":"m1"}],"programs":[],"actions":[],"reviews":[],"replies":{}}');

-- Droits : rien pour `anon`, exécution pour `authenticated`.
DO $$ BEGIN
 IF has_function_privilege('anon','public.staff_pro_workspaces()','EXECUTE')
 OR has_function_privilege('anon','public.staff_pro_workspace(uuid)','EXECUTE') THEN
  RAISE EXCEPTION 'anon peut exécuter la lecture équipe';
 END IF;
 IF NOT has_function_privilege('authenticated','public.staff_pro_workspaces()','EXECUTE')
 OR NOT has_function_privilege('authenticated','public.staff_pro_workspace(uuid)','EXECUTE') THEN
  RAISE EXCEPTION 'authenticated ne peut pas exécuter la lecture équipe';
 END IF;
END $$;

SET LOCAL ROLE authenticated;

-- Un compte quelconque, un propriétaire hors équipe et un membre désactivé sont refusés.
DO $$ DECLARE who text;
BEGIN
 FOREACH who IN ARRAY ARRAY['eeeeeeee-0000-4000-8000-000000000005','aaaaaaaa-0000-4000-8000-000000000001','dddddddd-0000-4000-8000-000000000004'] LOOP
  PERFORM set_config('request.jwt.claim.sub',who,true);
  BEGIN
   PERFORM * FROM public.staff_pro_workspaces();
   RAISE EXCEPTION 'Liste ouverte hors équipe (%)',who;
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
   PERFORM * FROM public.staff_pro_workspace('22222222-0000-4000-8000-00000000000b');
   RAISE EXCEPTION 'Espace ouvert hors équipe (%)',who;
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 END LOOP;
END $$;

-- Le propriétaire garde exactement sa lecture d'origine : sa ligne, et elle seule.
SELECT set_config('request.jwt.claim.sub','aaaaaaaa-0000-4000-8000-000000000001',true);
DO $$ BEGIN
 IF (SELECT count(*) FROM public.pro_workspaces)<>1
 OR (SELECT slug FROM public.pro_workspaces)<>'test-lieu-a' THEN
  RAISE EXCEPTION 'La lecture du propriétaire a changé';
 END IF;
END $$;

-- Le membre actif lit la liste et le contenu, mais rien d'autre ne lui est ouvert.
SELECT set_config('request.jwt.claim.sub','cccccccc-0000-4000-8000-000000000003',true);
DO $$ DECLARE row_a record; row_b record;
BEGIN
 IF (SELECT count(*) FROM public.staff_pro_workspaces() WHERE slug IN ('test-lieu-a','test-lieu-b'))<>2 THEN
  RAISE EXCEPTION 'La liste équipe est incomplète';
 END IF;
 SELECT * INTO STRICT row_a FROM public.staff_pro_workspaces() WHERE slug='test-lieu-a';
 IF row_a.place_name<>'Lieu A (test)' OR row_a.neighborhood<>'Zone 4' OR NOT row_a.is_demo OR row_a.version<>1 THEN
  RAISE EXCEPTION 'Résumé inexact : %',row_a;
 END IF;
 SELECT * INTO STRICT row_b FROM public.staff_pro_workspace('22222222-0000-4000-8000-00000000000b');
 IF row_b.slug<>'test-lieu-b' OR row_b.data->'place'->>'name'<>'Lieu B (test)' OR jsonb_array_length(row_b.data->'menu')<>1 THEN
  RAISE EXCEPTION 'Contenu inexact : %',row_b.slug;
 END IF;
 IF EXISTS(SELECT 1 FROM public.staff_pro_workspace('33333333-0000-4000-8000-00000000000c')) THEN
  RAISE EXCEPTION 'Un espace inconnu renvoie une ligne';
 END IF;
 -- Aucune politique élargie : la table elle-même reste fermée à l'équipe.
 IF (SELECT count(*) FROM public.pro_workspaces)<>0 THEN
  RAISE EXCEPTION 'La table est devenue lisible par l''équipe';
 END IF;
 -- Lecture seule : l'équipe ne peut pas enregistrer dans l'espace d'un autre.
 BEGIN
  PERFORM public.save_pro_workspace('22222222-0000-4000-8000-00000000000b',1,row_b.data);
  RAISE EXCEPTION 'L''équipe peut écrire dans un espace';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  UPDATE public.pro_workspaces SET slug='modifie';
  RAISE EXCEPTION 'Écriture directe autorisée';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
ROLLBACK;
