DROP FUNCTION public.place_service_speed(text);
DROP INDEX public.idx_spawt_checkin_service_wait;
DROP TRIGGER guard_service_wait_update ON public.spawt_checkin;
DROP FUNCTION public.guard_service_wait_update();
ALTER TABLE public.spawt_checkin DROP COLUMN service_wait_minutes;
