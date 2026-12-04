BEGIN;
-- Serialize the initial copy with the transition to the insert trigger.
LOCK TABLE public.saved_places IN SHARE ROW EXCLUSIVE MODE;
CREATE TABLE pilot_private.favorite_receipts (
  receipt_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  person uuid NOT NULL REFERENCES public.spawters(id) ON DELETE CASCADE,
  place_id uuid NOT NULL REFERENCES public.places(id) ON DELETE CASCADE,
  confirmed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  writer xid8,
  install uuid REFERENCES pilot_private.installs(id) ON DELETE SET NULL
);
CREATE INDEX favorite_receipts_time ON pilot_private.favorite_receipts(confirmed_at,person);
CREATE INDEX favorite_receipts_writer ON pilot_private.favorite_receipts(writer,person,place_id)
 WHERE writer IS NOT NULL;
-- Dated AFTER INSERT evidence only. Never derive a historical event from current inventory.
INSERT INTO pilot_private.favorite_receipts(person,place_id,confirmed_at)
 SELECT spawter_id,place_id,created_at FROM public.outing_intent_events
 WHERE kind='save' AND menu_item_id IS NULL ORDER BY created_at,id;

CREATE FUNCTION pilot_private.capture_favorite() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO pilot_private.favorite_receipts(person,place_id,writer)
 VALUES(NEW.spawter_id,NEW.place_id,pg_current_xact_id());
 RETURN NULL;
END $$;
CREATE TRIGGER pilot_confirm_favorite AFTER INSERT ON public.saved_places
 FOR EACH ROW EXECUTE FUNCTION pilot_private.capture_favorite();

-- pilot_saved_place inserts the favorite and its applied action in the same transaction.
-- Other entry points confirm the save equally, without inventing an associated install.
CREATE FUNCTION pilot_private.link_confirmed_favorite() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 UPDATE pilot_private.favorite_receipts SET install=NEW.install,writer=NULL
 WHERE receipt_id=(SELECT receipt_id FROM pilot_private.favorite_receipts
   WHERE writer=pg_current_xact_id() AND person=NEW.person AND place_id=NEW.place_id
   ORDER BY receipt_id DESC LIMIT 1);
 RETURN NULL;
END $$;
CREATE TRIGGER pilot_link_favorite AFTER INSERT ON pilot_private.actions
 FOR EACH ROW WHEN (NEW.kind='saved_place_added' AND NEW.applied)
 EXECUTE FUNCTION pilot_private.link_confirmed_favorite();
REVOKE ALL ON FUNCTION pilot_private.capture_favorite(),pilot_private.link_confirmed_favorite() FROM PUBLIC,anon,authenticated;

CREATE VIEW pilot_private.confirmed_favorites AS
 SELECT f.receipt_id,p.alias AS person_id,f.place_id,f.confirmed_at,
        coalesce(j.source,nullif(p.recruitment,'unknown'),'unknown') AS origin
 FROM pilot_private.favorite_receipts f JOIN pilot_private.people p ON p.person=f.person
 LEFT JOIN pilot_private.journeys j ON j.install=f.install AND j.person=f.person AND j.clicked_at<=f.confirmed_at
 WHERE p.population IN ('externe','beta_externe');
CREATE OR REPLACE FUNCTION pilot_private.activations(start_at timestamptz,end_at timestamptz)
RETURNS TABLE(person_id text,place_id uuid,activated_at timestamptz,origin text)
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT DISTINCT ON (f.person_id) f.person_id,f.place_id,f.confirmed_at,f.origin
 FROM pilot_private.confirmed_favorites f
 WHERE f.confirmed_at>=start_at AND f.confirmed_at<end_at
 ORDER BY f.person_id,f.confirmed_at,f.receipt_id
$$;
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
    
    count(DISTINCT u.person_id) FILTER(WHERE u.event='spawt_confirmed') AS spawters
   FROM pilot_private.usage u WHERE u.at_utc>=start_at AND u.at_utc<end_at AND u.population IN ('externe','beta_externe') GROUP BY u.origin
 ), saved AS (
   SELECT f.origin,count(DISTINCT f.person_id) n FROM pilot_private.confirmed_favorites f
   WHERE f.confirmed_at>=start_at AND f.confirmed_at<end_at GROUP BY f.origin
 ), actives AS (SELECT a.origin,count(*) n FROM pilot_private.activations(start_at,end_at) a GROUP BY a.origin)
 SELECT s.origin,coalesce(j.arrivals,0),coalesce(j.clicks,0),coalesce(f.firsts,0),coalesce(f.acquired,0),
  coalesce(r.opens,0),coalesce(a.viewers,0),coalesce(sv.n,0),coalesce(x.n,0),coalesce(a.spawters,0)
 FROM sources s LEFT JOIN j_events j ON j.source=s.origin LEFT JOIN firsts f ON f.source=s.origin
 LEFT JOIN returns r ON r.source=s.origin LEFT JOIN activity a ON a.origin=s.origin LEFT JOIN saved sv ON sv.origin=s.origin LEFT JOIN actives x ON x.origin=s.origin;
$$;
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
    'activation_rule','confirmed_place_favorite_v2',
    'savers',(SELECT count(*) FROM pilot_private.activations(p_start,p_end)),
    'recent',(SELECT coalesce(jsonb_agg(to_jsonb(item) - 'receipt_id' ORDER BY item.at_utc DESC,item.receipt_id DESC),'[]'::jsonb)
      FROM (SELECT f.confirmed_at AS at_utc,f.origin,left(f.person_id,12) AS person_ref,
          coalesce(l.name,'Lieu indisponible') AS place,f.receipt_id
        FROM pilot_private.confirmed_favorites f LEFT JOIN public.places l ON l.id=f.place_id
        WHERE f.confirmed_at>=p_start AND f.confirmed_at<p_end
        ORDER BY f.confirmed_at DESC,f.receipt_id DESC LIMIT 50) item),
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
