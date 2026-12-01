-- Retire la lecture des espaces SPAWT Pro par l'équipe. Ne touche ni à la
-- table, ni à ses politiques, ni aux données : le miroir de la console cesse
-- simplement de pouvoir lire.
BEGIN;
DROP FUNCTION IF EXISTS public.staff_pro_workspace(uuid);
DROP FUNCTION IF EXISTS public.staff_pro_workspaces();
NOTIFY pgrst,'reload schema';
COMMIT;
