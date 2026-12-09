BEGIN;
-- Retour arrière de 0103_fiche_fraiche : les signalements et la date des horaires disparaissent.
DROP FUNCTION IF EXISTS public.review_place_freshness_report(uuid, text, text);
DROP FUNCTION IF EXISTS public.report_place_freshness(uuid, uuid, text);
DROP TABLE IF EXISTS public.place_freshness_reports;
ALTER TABLE public.places
  DROP CONSTRAINT IF EXISTS places_hours_dated_check,
  DROP CONSTRAINT IF EXISTS places_hours_source_check,
  DROP COLUMN IF EXISTS hours_source,
  DROP COLUMN IF EXISTS hours_confirmed_at;
NOTIFY pgrst, 'reload schema';
COMMIT;
