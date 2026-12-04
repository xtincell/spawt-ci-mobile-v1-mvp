BEGIN;
-- Direct-path confirmation timestamps cannot be reconstructed from a later snapshot.
DO $$ BEGIN
 IF EXISTS(SELECT FROM pilot_private.favorite_receipts WHERE install IS NOT NULL OR writer IS NOT NULL) THEN
   RAISE EXCEPTION 'favorite_receipts_rollback_requires_data_retention';
 END IF;
END $$;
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
CREATE OR REPLACE FUNCTION pilot_private.activations(start_at timestamptz,end_at timestamptz)
RETURNS TABLE(person_id text,place_id uuid,activated_at timestamptz,origin text)
LANGUAGE sql STABLE SET search_path='' AS $$
 WITH eligible AS (
   SELECT * FROM pilot_private.usage WHERE at_utc>=start_at AND at_utc<end_at
    AND population IN ('externe','beta_externe') AND event IN ('place_viewed','saved_place_added')
 )
 SELECT DISTINCT ON (s.person_id) s.person_id,s.place_id,s.at_utc,s.origin
 FROM eligible s
 WHERE s.event='saved_place_added' AND EXISTS(SELECT FROM eligible v WHERE v.event='place_viewed'
   AND v.person_id=s.person_id AND v.place_id=s.place_id AND v.at_utc<s.at_utc)
 ORDER BY s.person_id,s.at_utc,s.place_id,s.origin;
$$;
DROP VIEW pilot_private.confirmed_favorites;
DROP TRIGGER pilot_link_favorite ON pilot_private.actions;
DROP TRIGGER pilot_confirm_favorite ON public.saved_places;
DROP FUNCTION pilot_private.link_confirmed_favorite(),pilot_private.capture_favorite();
DROP TABLE pilot_private.favorite_receipts;
NOTIFY pgrst,'reload schema';
COMMIT;
