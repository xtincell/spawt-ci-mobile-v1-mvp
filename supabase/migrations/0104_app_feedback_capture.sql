-- Bêta 2 (`beta-bug`) : une capture d'écran jointe à un retour privé (0082).
-- Le retour part d'abord, seul, par submit_app_feedback (inchangé). Son auteur dépose ensuite la
-- capture dans un seau privé, à un chemin unique tiré du retour, puis la rattache par
-- attach_app_feedback_capture. Une capture envoyée n'est jamais remplacée (pas de politique
-- UPDATE ni DELETE), comme les preuves des contributions (0085).
-- L'app tourne sans cette migration : le retour est reçu, et l'écran dit que la capture n'est pas partie.

ALTER TABLE public.app_feedback ADD COLUMN attachment_path text
  CONSTRAINT app_feedback_attachment_path_owned
  CHECK(attachment_path IS NULL OR attachment_path=spawter_id::text||'/'||id::text||'.jpg');
COMMENT ON COLUMN public.app_feedback.attachment_path IS
  'Capture jointe par l''auteur : chemin dans le seau privé app-feedback (storage://app-feedback/<chemin>). Lue par l''auteur et l''équipe seulement.';
-- La lecture suit la politique feedback_read (auteur ou équipe) ; aucune écriture directe :
-- UPDATE reste limité à status et staff_reply (0082), le rattachement passe par la fonction.

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('app-feedback','app-feedback',false,3145728,ARRAY['image/jpeg','image/png','image/webp']);

-- Dépôt : l'auteur seulement, dans son dossier, au chemin de l'un de ses retours de moins d'un jour
-- qui n'a pas encore de capture. Un compte suspendu ne dépose rien.
CREATE POLICY feedback_capture_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(
 bucket_id='app-feedback' AND (storage.foldername(name))[1]=auth.uid()::text
 AND name ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}\.jpg$'
 AND EXISTS(SELECT 1 FROM public.app_feedback f WHERE f.spawter_id=auth.uid() AND f.attachment_path IS NULL
  AND f.created_at>now()-interval '1 day' AND objects.name=f.spawter_id::text||'/'||f.id::text||'.jpg')
 AND EXISTS(SELECT 1 FROM public.spawters WHERE id=auth.uid() AND NOT is_banned));
-- Lecture : l'auteur et l'équipe ; personne d'autre, jamais en public.
CREATE POLICY feedback_capture_read ON storage.objects FOR SELECT TO authenticated USING(
 bucket_id='app-feedback' AND ((storage.foldername(name))[1]=auth.uid()::text OR public.is_active_staff()));

-- Rattache la capture déposée à son retour. Rejouable : un second appel rend le même chemin.
CREATE FUNCTION public.attach_app_feedback_capture(p_id uuid,p_path text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE owner_id uuid:=auth.uid(); existing public.app_feedback;
BEGIN
 IF owner_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.spawters WHERE id=owner_id AND NOT is_banned) THEN
  RAISE EXCEPTION 'account_required' USING ERRCODE='42501'; END IF;
 SELECT * INTO existing FROM public.app_feedback WHERE id=p_id AND spawter_id=owner_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'feedback_missing' USING ERRCODE='22023'; END IF;
 IF p_path IS DISTINCT FROM owner_id::text||'/'||p_id::text||'.jpg' THEN
  RAISE EXCEPTION 'owned_capture_required' USING ERRCODE='42501'; END IF;
 IF existing.attachment_path IS NOT NULL THEN RETURN existing.attachment_path; END IF;
 IF NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='app-feedback' AND name=p_path) THEN
  RAISE EXCEPTION 'owned_capture_required' USING ERRCODE='42501'; END IF;
 UPDATE public.app_feedback SET attachment_path=p_path WHERE id=p_id;
 RETURN p_path;
END $$;
REVOKE ALL ON FUNCTION public.attach_app_feedback_capture(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.attach_app_feedback_capture(uuid,text) TO authenticated;
