BEGIN;
SELECT pg_advisory_xact_lock(hashtext('spawt-pro-workspaces-v1'));
CREATE TABLE IF NOT EXISTS public.pro_workspaces (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL UNIQUE REFERENCES auth.users(id),
 slug text NOT NULL UNIQUE,
 is_demo boolean NOT NULL DEFAULT true CHECK (is_demo),
 data jsonb NOT NULL CHECK (jsonb_typeof(data)='object'),
 version bigint NOT NULL DEFAULT 1,
 updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.pro_workspaces IS 'Espaces privés de démonstration SPAWT Pro. Aucune donnée des vrais spawters ou lieux. Écriture exclusivement via RPC avec verrou optimiste.';
ALTER TABLE public.pro_workspaces ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pro_workspaces FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.pro_workspaces TO authenticated;
DROP POLICY IF EXISTS pro_workspace_own ON public.pro_workspaces;
CREATE POLICY pro_workspace_own ON public.pro_workspaces FOR SELECT TO authenticated USING(owner_id=(SELECT auth.uid()));
CREATE OR REPLACE FUNCTION public.save_pro_workspace(p_id uuid,p_version bigint,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_version bigint; v_updated timestamptz;
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.pro_workspaces WHERE id=p_id AND owner_id=auth.uid()) THEN
  RAISE EXCEPTION 'Workspace access denied' USING ERRCODE='42501';
 END IF;
 IF p_data IS NULL OR jsonb_typeof(p_data)<>'object' OR octet_length(p_data::text)>4000000
 OR jsonb_typeof(p_data->'place') IS DISTINCT FROM 'object'
 OR jsonb_typeof(p_data->'menu') IS DISTINCT FROM 'array'
 OR jsonb_typeof(p_data->'programs') IS DISTINCT FROM 'array'
 OR jsonb_typeof(p_data->'actions') IS DISTINCT FROM 'array'
 OR jsonb_typeof(p_data->'reviews') IS DISTINCT FROM 'array'
 OR jsonb_typeof(p_data->'replies') IS DISTINCT FROM 'object' THEN
  RAISE EXCEPTION 'Invalid workspace data' USING ERRCODE='22023';
 END IF;
 UPDATE public.pro_workspaces SET data=p_data,version=version+1,updated_at=now()
 WHERE id=p_id AND owner_id=auth.uid() AND version=p_version RETURNING version,updated_at INTO v_version,v_updated;
 IF NOT FOUND THEN RAISE EXCEPTION 'Workspace version conflict' USING ERRCODE='PT409'; END IF;
 RETURN jsonb_build_object('version',v_version,'updated_at',v_updated);
END;$$;
REVOKE ALL ON FUNCTION public.save_pro_workspace(uuid,bigint,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_pro_workspace(uuid,bigint,jsonb) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
