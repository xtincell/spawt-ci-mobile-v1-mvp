-- Temps déclaré entre la commande et le premier plat, en minutes.
ALTER TABLE public.spawt_checkin ADD COLUMN service_wait_minutes smallint
  CHECK (service_wait_minutes BETWEEN 1 AND 180);

COMMENT ON COLUMN public.spawt_checkin.service_wait_minutes IS
  'Temps déclaré par le Spawter entre la commande et le premier plat. Seuls les agrégats sont publics.';

-- Le staff garde ses droits de modération sans pouvoir saisir de mesure sur l'avis d'un autre.
CREATE FUNCTION public.guard_service_wait_update()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.service_wait_minutes IS DISTINCT FROM OLD.service_wait_minutes
     AND auth.uid() IS NOT NULL AND auth.uid() <> OLD.spawter_id THEN
    RAISE EXCEPTION 'Service wait can only be changed by the review author' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER guard_service_wait_update
BEFORE UPDATE OF service_wait_minutes ON public.spawt_checkin
FOR EACH ROW EXECUTE FUNCTION public.guard_service_wait_update();

CREATE INDEX idx_spawt_checkin_service_wait ON public.spawt_checkin (place_id, spawter_id, checked_in_at DESC)
  WHERE service_wait_minutes IS NOT NULL AND is_verified AND NOT is_cancelled AND deleted_at IS NULL;

CREATE FUNCTION public.place_service_speed(p_city_code text)
RETURNS TABLE (place_id uuid, median_minutes numeric, sample_count integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH latest AS (
    SELECT DISTINCT ON (s.place_id, s.spawter_id) s.place_id, s.service_wait_minutes
    FROM public.spawt_checkin s
    JOIN public.places p ON p.id = s.place_id AND p.is_published AND p.city_code = p_city_code
    JOIN public.spawters a ON a.id = s.spawter_id AND NOT a.is_internal AND NOT a.is_seed
    WHERE s.service_wait_minutes IS NOT NULL AND s.is_verified AND NOT s.is_seed AND NOT s.is_cancelled
      AND s.deleted_at IS NULL AND s.flag_reason IS NULL AND s.note_etoiles IS NOT NULL
      AND s.check_in_type <> 'passive'
      AND s.checked_in_at BETWEEN now() - interval '90 days' AND now()
    ORDER BY s.place_id, s.spawter_id, s.checked_in_at DESC, s.id DESC
  )
  SELECT latest.place_id,
    (percentile_cont(0.5) WITHIN GROUP (ORDER BY service_wait_minutes))::numeric AS median_minutes,
    count(*)::integer AS sample_count
  FROM latest
  GROUP BY latest.place_id
  HAVING count(*) >= 3
  ORDER BY median_minutes, sample_count DESC, latest.place_id;
$$;

REVOKE ALL ON FUNCTION public.place_service_speed(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.place_service_speed(text) TO anon, authenticated;

COMMENT ON FUNCTION public.place_service_speed(text) IS
  'Médiane publique sur 90 jours. Une mesure par Spawter vérifié et par lieu. Au moins 3 Spawters distincts.';
