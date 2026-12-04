BEGIN;
ALTER TABLE pilot_private.journeys DROP CONSTRAINT journeys_source_check, ADD CONSTRAINT journeys_source_check CHECK (source IN ('facebook','instagram','tiktok','meta','whatsapp','other','unknown'));

ALTER TABLE pilot_private.journeys ADD COLUMN medium text CHECK(medium IN ('paid_social','social','organic'));

CREATE OR REPLACE FUNCTION public.pilot_campaign_touch(p_visit_key uuid,p_action text,p_source text,
  p_medium text,p_campaign text,p_creative text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path='' AS $$
DECLARE j pilot_private.journeys; canonical_source text; safe_campaign text; safe_creative text; safe_medium text;
BEGIN
  IF p_visit_key IS NULL OR p_action IS NULL OR p_action NOT IN ('arrival','download_click') THEN
    RAISE EXCEPTION 'invalid_visit'; END IF;
  canonical_source := CASE lower(btrim(p_source))
    WHEN 'fb' THEN 'facebook' WHEN 'facebook' THEN 'facebook'
    WHEN 'ig' THEN 'instagram' WHEN 'instagram' THEN 'instagram'
    WHEN 'wa' THEN 'whatsapp' WHEN 'whatsapp' THEN 'whatsapp'
    WHEN 'tiktok' THEN 'tiktok' WHEN 'meta' THEN 'meta'
    WHEN 'other' THEN 'other' ELSE 'unknown' END;
  safe_medium := CASE WHEN lower(btrim(p_medium)) IN ('paid_social','social','organic') THEN lower(btrim(p_medium)) END;
  safe_campaign := CASE WHEN lower(btrim(p_campaign))='abidjan_beta_20261204' THEN 'abidjan_beta_20261204' END;
  safe_creative := CASE WHEN lower(btrim(p_creative))='pancakes_v2' THEN 'pancakes_v2' END;
  INSERT INTO pilot_private.journeys(visit_key,source,medium,campaign,creative,destination)
    VALUES(p_visit_key,canonical_source,safe_medium,safe_campaign,safe_creative,
      CASE WHEN canonical_source IN ('facebook','instagram') AND safe_medium='paid_social'
        AND safe_campaign IS NOT NULL AND safe_creative IS NOT NULL
        THEN 'c5acfd12-01dd-5cd3-9beb-0531d89c3e99'::uuid END)
    ON CONFLICT(visit_key) DO NOTHING;
  SELECT * INTO j FROM pilot_private.journeys WHERE visit_key=p_visit_key FOR UPDATE;
  IF p_action='download_click' AND j.clicked_at IS NULL THEN
    UPDATE pilot_private.journeys SET clicked_at=clock_timestamp(), token=gen_random_uuid(),
      code=upper(left(replace(gen_random_uuid()::text,'-',''),12)), expires_at=clock_timestamp()+interval '7 days'
      WHERE id=j.id RETURNING * INTO j;
  END IF;
  RETURN jsonb_build_object('journey_id',j.id,'place_id',j.destination,
    'resume_token',CASE WHEN p_action='download_click' THEN j.token END,
    'resume_code',CASE WHEN p_action='download_click' THEN j.code END,'expires_at',j.expires_at);
END $$;

CREATE OR REPLACE FUNCTION pilot_private.funnel(start_at timestamptz,end_at timestamptz)
RETURNS TABLE(origin text,arrivals bigint,download_clicks bigint,first_opens bigint,acquired_installs bigint,
 reopens bigint,viewers bigint,savers bigint,active_people bigint,spawters bigint)
LANGUAGE sql STABLE SET search_path='' AS $$
 WITH sources(origin) AS (VALUES ('facebook'),('instagram'),('tiktok'),('meta'),('unknown'),('whatsapp'),('other')),
 valid_journeys AS (
   SELECT j.* FROM pilot_private.journeys j LEFT JOIN pilot_private.people p ON p.person=j.person
   WHERE j.person IS NULL OR p.population IN ('externe','beta_externe')
 ), j_events AS (
   SELECT source,
    count(*) FILTER(WHERE arrived_at>=start_at AND arrived_at<end_at) AS arrivals,
    count(*) FILTER(WHERE clicked_at>=start_at AND clicked_at<end_at) AS clicks
   FROM valid_journeys GROUP BY source
 ), eligible_installs AS (
   SELECT i.*,j.source,j.acquisition,j.clicked_at FROM pilot_private.installs i
   LEFT JOIN valid_journeys j ON j.install=i.id
   LEFT JOIN pilot_private.people p ON p.person=i.first_owner
   WHERE i.first_owner IS NULL OR p.population IN ('externe','beta_externe')
 ), firsts AS (
   SELECT CASE WHEN acquisition THEN source ELSE 'unknown' END AS source,
    count(*) AS firsts,count(*) FILTER(WHERE acquisition) AS acquired
   FROM eligible_installs WHERE NOT existing AND first_open_at>=start_at AND first_open_at<end_at GROUP BY 1
 ), returns AS (
   SELECT CASE WHEN i.clicked_at<=o.opened_at THEN i.source ELSE 'unknown' END AS source,count(DISTINCT i.id) AS opens
   FROM eligible_installs i JOIN pilot_private.opens o ON o.install=i.id
   WHERE (i.existing OR o.opened_at>i.first_open_at OR (i.installed_at<i.clicked_at AND o.opened_at>=i.clicked_at))
     AND o.opened_at>=start_at AND o.opened_at<end_at GROUP BY 1
 ), activity AS (
   SELECT u.origin,count(DISTINCT u.person_id) FILTER(WHERE u.event='place_viewed') AS viewers,
    count(DISTINCT u.person_id) FILTER(WHERE u.event='saved_place_added') AS savers,
    count(DISTINCT u.person_id) FILTER(WHERE u.event='spawt_confirmed') AS spawters
   FROM pilot_private.usage u WHERE u.at_utc>=start_at AND u.at_utc<end_at AND u.population IN ('externe','beta_externe') GROUP BY u.origin
 ), actives AS (SELECT a.origin,count(*) n FROM pilot_private.activations(start_at,end_at) a GROUP BY a.origin)
 SELECT s.origin,coalesce(j.arrivals,0),coalesce(j.clicks,0),coalesce(f.firsts,0),coalesce(f.acquired,0),
  coalesce(r.opens,0),coalesce(a.viewers,0),coalesce(a.savers,0),coalesce(x.n,0),coalesce(a.spawters,0)
 FROM sources s LEFT JOIN j_events j ON j.source=s.origin LEFT JOIN firsts f ON f.source=s.origin
 LEFT JOIN returns r ON r.source=s.origin LEFT JOIN activity a ON a.origin=s.origin LEFT JOIN actives x ON x.origin=s.origin;
$$;

CREATE TABLE pilot_private.download_status_v1 (
  journey uuid NOT NULL REFERENCES pilot_private.journeys(id) ON DELETE CASCADE,
  build integer NOT NULL CHECK(build > 0),
  status text NOT NULL CHECK(status IN ('native_unmeasurable','interrupted','cancelled')),
  reported_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(journey,build,status)
);
CREATE FUNCTION public.pilot_download_status_v1(p_visit_key uuid,p_build integer,p_status text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE jid uuid;
BEGIN
  SELECT id INTO jid FROM pilot_private.journeys WHERE visit_key=p_visit_key
    AND clicked_at IS NOT NULL AND expires_at>clock_timestamp();
  IF jid IS NULL THEN RAISE EXCEPTION 'invalid_download_status'; END IF;
  INSERT INTO pilot_private.download_status_v1(journey,build,status)
    VALUES(jid,p_build,p_status) ON CONFLICT(journey,build,status) DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION public.pilot_download_status_v1(uuid,integer,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_download_status_v1(uuid,integer,text) TO anon,authenticated;


CREATE OR REPLACE FUNCTION public.admin_pilot_funnel(p_start timestamptz,p_end timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE base jsonb;
BEGIN
 base:=public.admin_pilot_funnel_base(p_start,p_end);
 RETURN (
  WITH downloads AS (
    SELECT j.source,count(DISTINCT r.journey) n
    FROM pilot_private.download_receipts r JOIN pilot_private.journeys j ON j.id=r.journey
    LEFT JOIN pilot_private.people p ON p.person=j.person
    WHERE r.received_at>=p_start AND r.received_at<p_end
      AND (j.person IS NULL OR p.population IN ('externe','beta_externe')) GROUP BY j.source
  ), transfer_status AS (
    SELECT j.source,
      count(DISTINCT s.journey) FILTER (WHERE s.status='native_unmeasurable') AS native_unmeasurable,
      count(DISTINCT s.journey) FILTER (WHERE s.status='interrupted') AS interrupted,
      count(DISTINCT s.journey) FILTER (WHERE s.status='cancelled') AS cancelled
    FROM pilot_private.download_status_v1 s JOIN pilot_private.journeys j ON j.id=s.journey
    LEFT JOIN pilot_private.people p ON p.person=j.person
    WHERE s.reported_at>=p_start AND s.reported_at<p_end
      AND (j.person IS NULL OR p.population IN ('externe','beta_externe')) GROUP BY j.source
  ), onboardings AS (
    SELECT o.person,o.completed_at,coalesce(j.source,'unknown') AS origin,
      j.campaign AS campaign
    FROM pilot_private.onboarding_receipts o JOIN pilot_private.people p ON p.person=o.person
    LEFT JOIN pilot_private.journeys j ON j.install=o.install AND j.person=o.person AND j.clicked_at<=o.completed_at
    WHERE p.population IN ('externe','beta_externe')
    UNION ALL
    SELECT u.spawter_id,min(u.created_at),'unknown',NULL
    FROM public.user_signals u JOIN pilot_private.people p ON p.person=u.spawter_id
    JOIN public.user_palais pal ON pal.spawter_id=u.spawter_id
    WHERE u.event_name='onboarding_completed' AND u.created_at<p_end
      AND p.population IN ('externe','beta_externe')
      AND NOT EXISTS(SELECT FROM pilot_private.onboarding_receipts o WHERE o.person=u.spawter_id)
    GROUP BY u.spawter_id
  ), window_onboard AS (SELECT * FROM onboardings WHERE completed_at>=p_start AND completed_at<p_end),
  by_origin AS (SELECT origin,count(*) n FROM window_onboard GROUP BY origin),
  by_campaign AS (SELECT origin,campaign,count(*) n FROM window_onboard WHERE campaign IS NOT NULL GROUP BY origin,campaign)
  SELECT base || jsonb_build_object(
    'attribution_tags',(SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.origin,t.medium,t.campaign,t.creative),'[]'::jsonb)
      FROM (SELECT j.source AS origin,j.medium,j.campaign,j.creative,
          count(*) FILTER(WHERE j.arrived_at>=p_start AND j.arrived_at<p_end) AS arrivals,
          count(*) FILTER(WHERE j.clicked_at>=p_start AND j.clicked_at<p_end) AS download_clicks
        FROM pilot_private.journeys j LEFT JOIN pilot_private.people p ON p.person=j.person
        WHERE (j.person IS NULL OR p.population IN ('externe','beta_externe'))
          AND (j.arrived_at>=p_start AND j.arrived_at<p_end OR j.clicked_at>=p_start AND j.clicked_at<p_end)
        GROUP BY j.source,j.medium,j.campaign,j.creative) t),
    'download_receipts',(SELECT coalesce(sum(n),0) FROM downloads),
    'onboarded',(SELECT count(*) FROM window_onboard),
    'onboarding_campaigns',(SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.campaign,c.origin),'[]'::jsonb) FROM by_campaign c),
    'origins',(SELECT jsonb_agg(v.row || jsonb_build_object('download_receipts',coalesce(d.n,0),'onboarded',coalesce(o.n,0),
        'native_unmeasurable',coalesce(s.native_unmeasurable,0),'interrupted',coalesce(s.interrupted,0),'cancelled',coalesce(s.cancelled,0)) ORDER BY v.ordinal)
      FROM jsonb_array_elements(base->'origins') WITH ORDINALITY v(row,ordinal)
      LEFT JOIN transfer_status s ON s.source=v.row->>'origin' LEFT JOIN downloads d ON d.source=v.row->>'origin' LEFT JOIN by_origin o ON o.origin=v.row->>'origin')
  )
 );
END $$;
NOTIFY pgrst,'reload schema';
COMMIT;
