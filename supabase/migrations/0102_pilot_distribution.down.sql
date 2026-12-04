BEGIN;
DROP FUNCTION public.admin_pilot_funnel(timestamptz,timestamptz);
ALTER FUNCTION pilot_private.admin_pilot_funnel(timestamptz,timestamptz) SET SCHEMA public;
GRANT EXECUTE ON FUNCTION public.admin_pilot_funnel(timestamptz,timestamptz) TO authenticated;
DROP VIEW pilot_private.web_acquisitions;
NOTIFY pgrst,'reload schema';
COMMIT;
