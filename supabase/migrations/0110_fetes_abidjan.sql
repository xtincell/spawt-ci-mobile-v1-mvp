-- 0110 — Agenda des fêtes, Une signée et sorties gardées dans Envies.
ALTER TABLE public.place_events
  ADD COLUMN holiday_season integer CHECK (holiday_season BETWEEN 2000 AND 2100),
  ADD COLUMN kind text CHECK (kind IN ('brunch', 'table', 'reveillon', 'marche', 'offre', 'sortie')),
  ADD COLUMN status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'tentative', 'cancelled', 'sold_out')),
  ADD COLUMN verified_at timestamptz,
  ADD COLUMN source text,
  ADD COLUMN commune text,
  ADD COLUMN adult_xof integer CHECK (adult_xof >= 0),
  ADD COLUMN child_xof integer CHECK (child_xof >= 0),
  ADD COLUMN price_label text,
  ADD COLUMN phone text,
  ADD COLUMN booking_url text,
  ADD COLUMN includes text[],
  ADD COLUMN tags text[],
  ADD COLUMN editorial_on date,
  ADD COLUMN editorial_byline text,
  ADD CONSTRAINT place_events_holiday_editorial_check CHECK (
    (editorial_on IS NULL AND editorial_byline IS NULL) OR (
      holiday_season IS NOT NULL AND editorial_on IS NOT NULL
      AND nullif(btrim(editorial_byline), '') IS NOT NULL
      AND editorial_on BETWEEN make_date(holiday_season, 12, 20) AND make_date(holiday_season + 1, 1, 5)
    )
  ),
  ADD CONSTRAINT place_events_holiday_publication_check CHECK (
    holiday_season IS NULL OR NOT is_published OR (
      kind IS NOT NULL AND verified_at IS NOT NULL AND verified_at <= CURRENT_TIMESTAMP
      AND nullif(btrim(source), '') IS NOT NULL
      AND image_url IS NOT NULL AND image_url ~ '^https://[^/[:space:]]+'
    )
  );

CREATE INDEX place_events_holiday_calendar_idx ON public.place_events(holiday_season, starts_at)
  WHERE holiday_season IS NOT NULL AND is_published;
CREATE UNIQUE INDEX place_events_holiday_editorial_day_idx ON public.place_events(editorial_on)
  WHERE editorial_on IS NOT NULL AND is_published AND status = 'confirmed';

INSERT INTO public.feature_flags(flag_code, spawter_id, enabled, scope)
SELECT 'vacances-abidjan', NULL, false, scope
FROM unnest(ARRAY['internal', 'alpha', 'beta', 'prod']::text[]) AS scopes(scope)
ON CONFLICT (flag_code, spawter_id, scope) DO NOTHING;

ALTER TABLE public.personal_lists ADD COLUMN holiday_season integer CHECK (holiday_season BETWEEN 2000 AND 2100);
CREATE UNIQUE INDEX personal_lists_holiday_season_idx ON public.personal_lists(spawter_id, holiday_season)
  WHERE holiday_season IS NOT NULL;

ALTER TABLE public.personal_list_items
  DROP CONSTRAINT personal_list_items_check,
  ADD COLUMN event_id uuid REFERENCES public.place_events(id) ON DELETE CASCADE,
  ADD COLUMN event_title text,
  ADD COLUMN event_starts_at timestamptz,
  ADD COLUMN event_place_id uuid REFERENCES public.places(id) ON DELETE CASCADE,
  ADD COLUMN event_image_url text,
  ADD CONSTRAINT personal_list_items_target_check CHECK (num_nonnulls(place_id, menu_item_id, event_id) = 1),
  ADD CONSTRAINT personal_list_items_event_snapshot_check CHECK (
    event_id IS NULL OR (event_title IS NOT NULL AND event_starts_at IS NOT NULL AND event_place_id IS NOT NULL)
  ),
  ADD CONSTRAINT personal_list_items_event_unique UNIQUE (list_id, event_id);

CREATE FUNCTION public.mutate_holiday_outing(p_id uuid, p_action text, p_payload jsonb, p_owner uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  owner_id uuid := auth.uid();
  previous public.outing_mutations;
  target_event public.place_events;
  event_key uuid;
  season_year integer;
  list_key uuid;
  result jsonb := '{}'::jsonb;
BEGIN
  IF owner_id IS NULL OR owner_id IS DISTINCT FROM p_owner OR NOT EXISTS (
    SELECT 1 FROM public.spawters WHERE id = owner_id AND NOT is_banned
  ) THEN
    RAISE EXCEPTION 'account_required' USING ERRCODE = '42501';
  END IF;
  IF p_id IS NULL OR p_action IS NULL OR p_action NOT IN ('holiday_save', 'holiday_remove')
    OR p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' OR pg_column_size(p_payload) > 8192 THEN
    RAISE EXCEPTION 'invalid_mutation' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(owner_id::text, 86));
  SELECT * INTO previous FROM public.outing_mutations WHERE spawter_id = owner_id AND id = p_id;
  IF FOUND THEN
    IF previous.action <> p_action OR previous.payload <> p_payload THEN
      RAISE EXCEPTION 'mutation_conflict' USING ERRCODE = '22023';
    END IF;
    RETURN previous.result;
  END IF;

  season_year := (p_payload ->> 'holiday_season')::integer;
  event_key := (p_payload ->> 'event_id')::uuid;
  IF season_year IS NULL OR season_year NOT BETWEEN 2000 AND 2100 OR event_key IS NULL THEN
    RAISE EXCEPTION 'event_required' USING ERRCODE = '22023';
  END IF;

  SELECT id INTO list_key FROM public.personal_lists WHERE spawter_id = owner_id AND holiday_season = season_year;
  IF p_action = 'holiday_save' THEN
    SELECT e.* INTO target_event FROM public.place_events e JOIN public.places p ON p.id = e.place_id
    WHERE e.id = event_key AND e.holiday_season = season_year AND e.is_published AND p.is_published
      AND e.status <> 'cancelled' AND e.verified_at <= now() AND coalesce(e.ends_at, e.starts_at) >= now();
    IF NOT FOUND THEN
      RAISE EXCEPTION 'event_unavailable' USING ERRCODE = '22023';
    END IF;

    IF list_key IS NULL THEN
      list_key := coalesce((p_payload ->> 'list_id')::uuid, gen_random_uuid());
      INSERT INTO public.personal_lists(id, spawter_id, title, occasion, holiday_season)
      VALUES (list_key, owner_id, format('Mes fêtes %s', season_year), 'autre', season_year);
    END IF;

    INSERT INTO public.personal_list_items(
      list_id, event_id, event_title, event_starts_at, event_place_id, event_image_url
    ) VALUES (
      list_key, target_event.id, target_event.title, target_event.starts_at, target_event.place_id, target_event.image_url
    ) ON CONFLICT (list_id, event_id) DO NOTHING;
  ELSIF list_key IS NOT NULL THEN
    DELETE FROM public.personal_list_items WHERE list_id = list_key AND event_id = event_key;
  END IF;

  result := jsonb_build_object('list_id', list_key);
  INSERT INTO public.outing_mutations(spawter_id, id, action, payload, result)
  VALUES (owner_id, p_id, p_action, p_payload, result);
  RETURN result;
END $$;

REVOKE ALL ON FUNCTION public.mutate_holiday_outing(uuid, text, jsonb, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mutate_holiday_outing(uuid, text, jsonb, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.public_outing_list(p_token uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT jsonb_build_object(
    'title', l.title, 'occasion', l.occasion,
    'items', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'place_id', p.id, 'place_name', p.name, 'neighborhood', p.neighborhood,
        'photo_url', CASE WHEN e.id IS NOT NULL THEN e.image_url
                         WHEN i.menu_item_id IS NOT NULL THEN m.photo_url ELSE p.cover_photo_url END,
        'menu_item_id', m.id, 'dish_name', m.name, 'price_xof', m.price_xof, 'observed_on', m.observed_on,
        'event_id', e.id, 'event_title', e.title, 'event_starts_at', e.starts_at
      ) ORDER BY i.created_at, i.id)
      FROM public.personal_list_items i
      LEFT JOIN public.menu_items m ON m.id = i.menu_item_id
      LEFT JOIN public.place_events e ON e.id = i.event_id
      JOIN public.places p ON p.id = coalesce(i.place_id, m.place_id, e.place_id)
      WHERE i.list_id = l.id AND p.is_published
        AND (i.menu_item_id IS NULL OR m.is_published)
        AND (i.event_id IS NULL OR (e.is_published AND e.verified_at <= now()))
    ), '[]')
  ) FROM public.personal_lists l WHERE l.share_token = p_token;
$$;
