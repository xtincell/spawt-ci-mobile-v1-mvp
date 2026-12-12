\set ON_ERROR_STOP on
-- 0104 : capture jointe à un retour privé. Transaction annulée à la fin.
BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('eeee0000-0000-4000-8000-0000000104a1','capture-a@spawt.local'),
 ('eeee0000-0000-4000-8000-0000000104a2','capture-b@spawt.local'),
 ('eeee0000-0000-4000-8000-0000000104a3','capture-staff@spawt.local');
INSERT INTO spawters(id,phone_e164,display_name) VALUES
 ('eeee0000-0000-4000-8000-0000000104a1','+22577001041','Capture A'),
 ('eeee0000-0000-4000-8000-0000000104a2','+22577001042','Capture B');
INSERT INTO spawt_staff(id,email,display_name,role,is_active) VALUES
 ('eeee0000-0000-4000-8000-0000000104a3','capture-staff@spawt.local','Équipe recette','operator',true);
-- A feedback older than one day no longer accepts a capture.
INSERT INTO app_feedback(id,spawter_id,kind,message,context,created_at) VALUES
 ('eeee0000-0000-4000-8000-0000000104f4','eeee0000-0000-4000-8000-0000000104a2','bug','Un ancien souci','app',now()-interval '2 days');
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM storage.buckets WHERE id='app-feedback' AND NOT public AND file_size_limit=3145728
  AND allowed_mime_types=ARRAY['image/jpeg','image/png','image/webp']) THEN
  RAISE EXCEPTION 'ASSERT: capture bucket public or unbounded'; END IF;
 -- No UPDATE or DELETE policy: a capture sent to the team is never replaced or removed by a client.
 IF EXISTS(SELECT 1 FROM pg_policy WHERE polrelid='storage.objects'::regclass AND polcmd IN ('w','d','*')
  AND (pg_get_expr(polqual,polrelid) LIKE '%app-feedback%' OR pg_get_expr(polwithcheck,polrelid) LIKE '%app-feedback%')) THEN
  RAISE EXCEPTION 'ASSERT: capture can be replaced or removed'; END IF;
END $$;

SET LOCAL ROLE anon;
DO $$ BEGIN
 BEGIN PERFORM public.attach_app_feedback_capture('eeee0000-0000-4000-8000-0000000104f1','x');
  RAISE EXCEPTION 'ASSERT: anonymous attach'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;

SELECT set_config('request.jwt.claim.sub','eeee0000-0000-4000-8000-0000000104a1',true);
SET LOCAL ROLE authenticated;
SELECT public.submit_app_feedback('eeee0000-0000-4000-8000-0000000104f1','bug','La fiche ne charge pas','app','{"screenContext":"/place/*"}');
SELECT public.submit_app_feedback('eeee0000-0000-4000-8000-0000000104f2','bug','Le Palais reste vide','app','{}');
INSERT INTO storage.objects(bucket_id,name,owner) VALUES
 ('app-feedback','eeee0000-0000-4000-8000-0000000104a1/eeee0000-0000-4000-8000-0000000104f1.jpg','eeee0000-0000-4000-8000-0000000104a1');
DO $$ BEGIN
 BEGIN INSERT INTO storage.objects(bucket_id,name,owner) VALUES
  ('app-feedback','eeee0000-0000-4000-8000-0000000104a1/eeee0000-0000-4000-8000-0000000104ff.jpg',auth.uid());
  RAISE EXCEPTION 'ASSERT: capture without its feedback'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN INSERT INTO storage.objects(bucket_id,name,owner) VALUES
  ('app-feedback','eeee0000-0000-4000-8000-0000000104a2/eeee0000-0000-4000-8000-0000000104f4.jpg',auth.uid());
  RAISE EXCEPTION 'ASSERT: capture in another account folder'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN INSERT INTO storage.objects(bucket_id,name,owner) VALUES
  ('app-feedback','eeee0000-0000-4000-8000-0000000104a1/eeee0000-0000-4000-8000-0000000104f2.png',auth.uid());
  RAISE EXCEPTION 'ASSERT: unexpected capture name'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF public.attach_app_feedback_capture('eeee0000-0000-4000-8000-0000000104f1','eeee0000-0000-4000-8000-0000000104a1/eeee0000-0000-4000-8000-0000000104f1.jpg')
  IS DISTINCT FROM 'eeee0000-0000-4000-8000-0000000104a1/eeee0000-0000-4000-8000-0000000104f1.jpg' THEN
  RAISE EXCEPTION 'ASSERT: capture not attached'; END IF;
 -- Retrying after a lost response returns the same path.
 IF public.attach_app_feedback_capture('eeee0000-0000-4000-8000-0000000104f1','eeee0000-0000-4000-8000-0000000104a1/eeee0000-0000-4000-8000-0000000104f1.jpg')
  IS DISTINCT FROM 'eeee0000-0000-4000-8000-0000000104a1/eeee0000-0000-4000-8000-0000000104f1.jpg' THEN
  RAISE EXCEPTION 'ASSERT: retry not idempotent'; END IF;
 IF (SELECT attachment_path FROM app_feedback WHERE id='eeee0000-0000-4000-8000-0000000104f1')
  IS DISTINCT FROM 'eeee0000-0000-4000-8000-0000000104a1/eeee0000-0000-4000-8000-0000000104f1.jpg'
  OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='app-feedback') THEN
  RAISE EXCEPTION 'ASSERT: author cannot read own capture'; END IF;
 BEGIN PERFORM public.attach_app_feedback_capture('eeee0000-0000-4000-8000-0000000104f2','eeee0000-0000-4000-8000-0000000104a1/eeee0000-0000-4000-8000-0000000104f2.jpg');
  RAISE EXCEPTION 'ASSERT: capture never uploaded'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.attach_app_feedback_capture('eeee0000-0000-4000-8000-0000000104f2','eeee0000-0000-4000-8000-0000000104a1/eeee0000-0000-4000-8000-0000000104f1.jpg');
  RAISE EXCEPTION 'ASSERT: another feedback capture attached'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 -- A second upload on an attached feedback is refused.
 BEGIN INSERT INTO storage.objects(bucket_id,name,owner) VALUES
  ('app-feedback','eeee0000-0000-4000-8000-0000000104a1/eeee0000-0000-4000-8000-0000000104f1.jpg',auth.uid());
  RAISE EXCEPTION 'ASSERT: attached capture replaced'; EXCEPTION WHEN insufficient_privilege OR unique_violation THEN NULL; END;
 UPDATE storage.objects SET name=name WHERE bucket_id='app-feedback';
 IF FOUND THEN RAISE EXCEPTION 'ASSERT: capture can be rewritten'; END IF;
 BEGIN UPDATE app_feedback SET attachment_path=NULL WHERE id='eeee0000-0000-4000-8000-0000000104f1';
  RAISE EXCEPTION 'ASSERT: author rewrites attachment'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;

SELECT set_config('request.jwt.claim.sub','eeee0000-0000-4000-8000-0000000104a2',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='app-feedback') THEN RAISE EXCEPTION 'ASSERT: another account sees a capture'; END IF;
 BEGIN PERFORM public.attach_app_feedback_capture('eeee0000-0000-4000-8000-0000000104f1','eeee0000-0000-4000-8000-0000000104a2/eeee0000-0000-4000-8000-0000000104f1.jpg');
  RAISE EXCEPTION 'ASSERT: stolen feedback id'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN INSERT INTO storage.objects(bucket_id,name,owner) VALUES
  ('app-feedback','eeee0000-0000-4000-8000-0000000104a2/eeee0000-0000-4000-8000-0000000104f4.jpg',auth.uid());
  RAISE EXCEPTION 'ASSERT: capture on an old feedback'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;

SELECT set_config('request.jwt.claim.sub','eeee0000-0000-4000-8000-0000000104a3',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='app-feedback'
  AND name='eeee0000-0000-4000-8000-0000000104a1/eeee0000-0000-4000-8000-0000000104f1.jpg')
  OR NOT EXISTS(SELECT 1 FROM app_feedback WHERE id='eeee0000-0000-4000-8000-0000000104f1' AND attachment_path IS NOT NULL) THEN
  RAISE EXCEPTION 'ASSERT: team cannot read the capture'; END IF;
 BEGIN PERFORM public.attach_app_feedback_capture('eeee0000-0000-4000-8000-0000000104f2','eeee0000-0000-4000-8000-0000000104a1/eeee0000-0000-4000-8000-0000000104f2.jpg');
  RAISE EXCEPTION 'ASSERT: team attaches for the author'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;

SET LOCAL ROLE anon;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='app-feedback') THEN RAISE EXCEPTION 'ASSERT: capture public'; END IF;
END $$;
RESET ROLE;

-- The stored path always designates the author's own folder and the feedback itself.
DO $$ BEGIN
 BEGIN UPDATE app_feedback SET attachment_path='eeee0000-0000-4000-8000-0000000104a2/eeee0000-0000-4000-8000-0000000104f2.jpg'
  WHERE id='eeee0000-0000-4000-8000-0000000104f2';
  RAISE EXCEPTION 'ASSERT: foreign path stored'; EXCEPTION WHEN check_violation THEN NULL; END;
END $$;

-- A suspended account sends no capture.
UPDATE spawters SET is_banned=true,banned_at=now(),banned_reason='Recette transactionnelle' WHERE id='eeee0000-0000-4000-8000-0000000104a1';
SELECT set_config('request.jwt.claim.sub','eeee0000-0000-4000-8000-0000000104a1',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 BEGIN INSERT INTO storage.objects(bucket_id,name,owner) VALUES
  ('app-feedback','eeee0000-0000-4000-8000-0000000104a1/eeee0000-0000-4000-8000-0000000104f2.jpg',auth.uid());
  RAISE EXCEPTION 'ASSERT: banned upload accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.attach_app_feedback_capture('eeee0000-0000-4000-8000-0000000104f2','eeee0000-0000-4000-8000-0000000104a1/eeee0000-0000-4000-8000-0000000104f2.jpg');
  RAISE EXCEPTION 'ASSERT: banned attach accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK;
