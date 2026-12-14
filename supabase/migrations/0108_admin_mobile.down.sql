-- Retour arrière de 0108 (SPAWT Admin). Rend la base telle qu'avant, définitions des helpers
-- d'équipe comprises. Les données des tables retirées (jetons, réglages, journal, revendications)
-- sont perdues ; la colonne places.logo_url aussi.

DROP TRIGGER IF EXISTS notify_staff_review_report ON public.review_reports;
DROP TRIGGER IF EXISTS notify_staff_review_photo ON public.spawt_checkin;
DROP TRIGGER IF EXISTS notify_staff_feedback ON public.app_feedback;
DROP TRIGGER IF EXISTS notify_staff_freshness ON public.place_freshness_reports;
DROP TRIGGER IF EXISTS notify_staff_contribution ON public.place_contributions;
DROP TRIGGER IF EXISTS notify_staff_suggestion ON public.place_suggestions;
DROP TRIGGER IF EXISTS notify_staff_deletion ON public.spawters;
DROP TRIGGER IF EXISTS notify_staff_payment ON public.payment_requests;
DROP TRIGGER IF EXISTS notify_staff_claim ON public.place_claims;
DROP FUNCTION IF EXISTS public.notify_staff_on_event();

DROP POLICY IF EXISTS place_covers_staff_insert ON storage.objects;
DROP POLICY IF EXISTS place_covers_staff_update ON storage.objects;
DROP POLICY IF EXISTS place_covers_staff_delete ON storage.objects;

ALTER TABLE public.places DROP COLUMN IF EXISTS logo_url;

DROP FUNCTION IF EXISTS public.review_place_claim(uuid, text, text);
DROP TABLE IF EXISTS public.place_claims;

DROP FUNCTION IF EXISTS public.staff_notify_test();
DROP FUNCTION IF EXISTS public.notify_staff(text, text, text, text, uuid, boolean, uuid);
DROP TABLE IF EXISTS public.staff_notifications;
DROP TABLE IF EXISTS public.staff_notification_prefs;
DROP FUNCTION IF EXISTS public.claim_staff_push_token(text, text, text);
DROP TABLE IF EXISTS public.staff_push_tokens;

-- Helpers d'équipe : définitions d'avant 0108 (relues en production le 13/12/2026).
CREATE OR REPLACE FUNCTION public.is_active_staff(uid uuid DEFAULT auth.uid())
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM public.spawt_staff WHERE id = uid AND is_active = true);
$$;
CREATE OR REPLACE FUNCTION public.is_admin_staff(uid uuid DEFAULT auth.uid())
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM public.spawt_staff WHERE id = uid AND role = 'admin' AND is_active = true);
$$;
CREATE OR REPLACE FUNCTION public.current_staff()
RETURNS TABLE(id uuid, display_name text, role text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT s.id, s.display_name, s.role FROM public.spawt_staff s WHERE s.id = auth.uid() AND s.is_active;
$$;
DROP FUNCTION IF EXISTS public.session_par_code();

NOTIFY pgrst, 'reload schema';
