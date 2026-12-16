-- Retour arrière 0110. Refuse la perte des listes et entrées Fêtes.
BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.personal_lists WHERE holiday_season IS NOT NULL)
    OR EXISTS (SELECT 1 FROM public.place_events WHERE holiday_season IS NOT NULL) THEN
    RAISE EXCEPTION 'holiday_data_present: sauvegarder et traiter les sorties et listes avant le retour arrière';
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.public_outing_list(p_token uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT jsonb_build_object('title',l.title,'occasion',l.occasion,'items',coalesce((SELECT jsonb_agg(jsonb_build_object(
 'place_id',p.id,'place_name',p.name,'neighborhood',p.neighborhood,'photo_url',CASE WHEN i.menu_item_id IS NULL THEN p.cover_photo_url ELSE m.photo_url END,
 'menu_item_id',m.id,'dish_name',m.name,'price_xof',m.price_xof,'observed_on',m.observed_on) ORDER BY i.created_at)
 FROM public.personal_list_items i LEFT JOIN public.menu_items m ON m.id=i.menu_item_id
 JOIN public.places p ON p.id=coalesce(i.place_id,m.place_id)
 WHERE i.list_id=l.id AND p.is_published AND (i.menu_item_id IS NULL OR m.is_published)),'[]'))
 FROM public.personal_lists l WHERE l.share_token=p_token
$$;

DROP FUNCTION public.mutate_holiday_outing(uuid, text, jsonb, uuid);
DROP FUNCTION public.holiday_agenda(integer);
DROP FUNCTION public.holiday_featured_until(public.place_events);
ALTER POLICY place_events_select_published ON public.place_events
  USING (is_published AND coalesce(ends_at, starts_at) >= now());

ALTER TABLE public.personal_list_items
  DROP CONSTRAINT personal_list_items_event_unique,
  DROP CONSTRAINT personal_list_items_event_snapshot_check,
  DROP CONSTRAINT personal_list_items_target_check,
  DROP COLUMN event_id, DROP COLUMN event_title, DROP COLUMN event_starts_at,
  DROP COLUMN event_place_id, DROP COLUMN event_image_url, DROP COLUMN event_selected_on,
  ADD CONSTRAINT personal_list_items_check CHECK (num_nonnulls(place_id, menu_item_id) = 1);
DROP INDEX public.personal_lists_holiday_season_idx;
ALTER TABLE public.personal_lists DROP COLUMN holiday_season;

DELETE FROM public.feature_flags WHERE flag_code = 'vacances-abidjan';
DROP INDEX public.place_events_holiday_calendar_idx;
DROP INDEX public.place_events_holiday_editorial_day_idx;
ALTER TABLE public.place_events
  DROP CONSTRAINT place_events_holiday_publication_check,
  DROP CONSTRAINT place_events_holiday_editorial_check,
  DROP COLUMN editorial_on, DROP COLUMN editorial_byline,
  DROP COLUMN holiday_season, DROP COLUMN kind, DROP COLUMN status,
  DROP COLUMN verified_at, DROP COLUMN source, DROP COLUMN commune,
  DROP COLUMN adult_xof, DROP COLUMN child_xof, DROP COLUMN price_label,
  DROP COLUMN phone, DROP COLUMN booking_url, DROP COLUMN includes, DROP COLUMN tags;

COMMIT;
