-- Lecture des espaces SPAWT Pro par l'équipe (miroir dans la console admin).
--
-- `pro_workspaces` reste lisible par son seul propriétaire : aucune politique
-- n'est ajoutée ni élargie. Une politique « l'équipe lit tout » casserait SPAWT
-- Pro pour un membre de l'équipe qui possède lui-même un espace : son
-- `.single()` recevrait plusieurs lignes (même piège que la migration 0062).
--
-- L'équipe passe donc par deux fonctions en lecture seule. Chacune redemande
-- au serveur « l'appelant est-il un membre actif de l'équipe ? » avec
-- `current_staff()` (migration 0062), et refuse sinon (42501). Aucune écriture :
-- `save_pro_workspace` continue d'exiger le propriétaire.
--
-- À appliquer après `schema.sql`. Ne modifie ni la table, ni ses droits, ni ses
-- politiques, ni aucune donnée.
BEGIN;
SELECT pg_advisory_xact_lock(hashtext('spawt-pro-workspaces-v1'));
DO $$ BEGIN
 IF to_regclass('public.pro_workspaces') IS NULL THEN
  RAISE EXCEPTION 'pro_workspaces est absente : appliquer deploy/schema.sql d''abord';
 END IF;
 IF to_regprocedure('public.current_staff()') IS NULL THEN
  RAISE EXCEPTION 'current_staff() est absente : appliquer la migration 0062 d''abord';
 END IF;
END $$;

-- Liste des espaces : de quoi choisir, sans leur contenu.
CREATE OR REPLACE FUNCTION public.staff_pro_workspaces()
RETURNS TABLE (id uuid, slug text, is_demo boolean, place_name text, neighborhood text, version bigint, updated_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.current_staff()) THEN
  RAISE EXCEPTION 'Staff access required' USING ERRCODE='42501';
 END IF;
 RETURN QUERY
  SELECT w.id,w.slug,w.is_demo,w.data->'place'->>'name',w.data->'place'->>'neighborhood',w.version,w.updated_at
  FROM public.pro_workspaces w ORDER BY w.slug;
END;$$;
COMMENT ON FUNCTION public.staff_pro_workspaces() IS
 'Liste des espaces SPAWT Pro pour un membre actif de l''équipe (lecture seule). Refuse tout autre appelant (42501).';

-- Un espace, tel que son propriétaire le voit.
CREATE OR REPLACE FUNCTION public.staff_pro_workspace(p_id uuid)
RETURNS TABLE (id uuid, slug text, is_demo boolean, data jsonb, version bigint, updated_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.current_staff()) THEN
  RAISE EXCEPTION 'Staff access required' USING ERRCODE='42501';
 END IF;
 RETURN QUERY
  SELECT w.id,w.slug,w.is_demo,w.data,w.version,w.updated_at
  FROM public.pro_workspaces w WHERE w.id=p_id;
END;$$;
COMMENT ON FUNCTION public.staff_pro_workspace(uuid) IS
 'Contenu d''un espace SPAWT Pro pour un membre actif de l''équipe (lecture seule). Refuse tout autre appelant (42501).';

REVOKE ALL ON FUNCTION public.staff_pro_workspaces() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.staff_pro_workspace(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.staff_pro_workspaces() TO authenticated;
GRANT EXECUTE ON FUNCTION public.staff_pro_workspace(uuid) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
