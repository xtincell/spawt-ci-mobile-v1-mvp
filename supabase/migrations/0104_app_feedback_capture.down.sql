-- Do not silently discard captures sent to the team: preserve them before reverting this schema.
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='app-feedback')
  OR EXISTS(SELECT 1 FROM public.app_feedback WHERE attachment_path IS NOT NULL) THEN
  RAISE EXCEPTION 'Feedback captures exist: preserve them before reverting this schema'; END IF;
END $$;
DROP FUNCTION public.attach_app_feedback_capture(uuid,text);
DROP POLICY feedback_capture_read ON storage.objects;
DROP POLICY feedback_capture_insert ON storage.objects;
DELETE FROM storage.buckets WHERE id='app-feedback';
ALTER TABLE public.app_feedback DROP COLUMN attachment_path;
