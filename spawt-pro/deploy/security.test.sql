BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
DO $$ BEGIN
 IF (SELECT count(*) FROM public.pro_workspaces)<>0 THEN RAISE EXCEPTION 'Cross-account read'; END IF;
 BEGIN
  PERFORM public.save_pro_workspace('978b45c8-4523-4897-b9a7-ba9a46a3a7ae',1,'{}'::jsonb);
  RAISE EXCEPTION 'Cross-account write allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','3960c617-fc75-4c7b-be3c-3440f573e390',true);
DO $$ DECLARE w record; result jsonb;
BEGIN
 SELECT * INTO STRICT w FROM public.pro_workspaces WHERE slug='le-jardin-demo';
 result:=public.save_pro_workspace(w.id,w.version,w.data);
 IF (result->>'version')::bigint<>w.version+1 THEN RAISE EXCEPTION 'Version not incremented'; END IF;
 BEGIN
  PERFORM public.save_pro_workspace(w.id,w.version,w.data);
  RAISE EXCEPTION 'Stale version accepted';
 EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
 BEGIN
  PERFORM public.save_pro_workspace(w.id,w.version+1,'{}'::jsonb);
  RAISE EXCEPTION 'Invalid data accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN
  UPDATE public.pro_workspaces SET slug='changed';
  RAISE EXCEPTION 'Direct update allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
ROLLBACK;
