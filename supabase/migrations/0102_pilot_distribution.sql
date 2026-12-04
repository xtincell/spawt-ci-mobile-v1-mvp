BEGIN;
-- A web click is evidence of the acquisition path only after a successful claim.
CREATE VIEW pilot_private.web_acquisitions AS
 SELECT j.person,j.install,j.clicked_at,j.claimed_at FROM pilot_private.journeys j
 WHERE j.acquisition IS TRUE AND j.clicked_at IS NOT NULL AND j.claimed_at IS NOT NULL;
ALTER FUNCTION public.admin_pilot_funnel(timestamptz,timestamptz) SET SCHEMA pilot_private;
REVOKE ALL ON FUNCTION pilot_private.admin_pilot_funnel(timestamptz,timestamptz) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.admin_pilot_funnel(p_start timestamptz,p_end timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE report jsonb;
BEGIN
 -- Prior function enforces staff role, finite bounds and maximum report duration.
 report:=pilot_private.admin_pilot_funnel(p_start,p_end);
 RETURN (
  WITH favorites AS (
   SELECT f.*,CASE WHEN a.install IS NULL THEN 'not_established' ELSE 'site_direct' END AS distribution_channel
   FROM pilot_private.confirmed_favorites f JOIN pilot_private.favorite_receipts r USING(receipt_id)
   LEFT JOIN pilot_private.web_acquisitions a ON a.install=r.install AND a.person=r.person
     AND a.clicked_at<=f.confirmed_at AND a.claimed_at<=f.confirmed_at
   WHERE f.confirmed_at>=p_start AND f.confirmed_at<p_end
  ), opens AS (
   SELECT CASE WHEN a.install IS NULL THEN 'not_established' ELSE 'site_direct' END AS channel,count(*) AS n
   FROM pilot_private.installs i LEFT JOIN pilot_private.people p ON p.person=i.first_owner
   LEFT JOIN pilot_private.web_acquisitions a ON a.install=i.id AND a.person=i.first_owner AND a.clicked_at<=i.first_open_at
   WHERE NOT i.existing AND i.first_open_at>=p_start AND i.first_open_at<p_end
     AND (i.first_owner IS NULL OR p.population IN ('externe','beta_externe'))
   GROUP BY 1
  ), counts AS (
   SELECT distribution_channel,count(*) AS n FROM favorites GROUP BY 1
  ), channels AS (
   SELECT c.channel,coalesce(o.n,0) AS first_opens,coalesce(f.n,0) AS favorite_adds
   FROM (VALUES ('site_direct'),('not_established')) c(channel)
   LEFT JOIN opens o USING(channel) LEFT JOIN counts f ON f.distribution_channel=c.channel
  ), recent AS (
   SELECT f.confirmed_at AS at_utc,f.origin,f.distribution_channel,left(f.person_id,12) AS person_ref,
     coalesce(l.name,'Lieu indisponible') AS place,f.receipt_id
   FROM favorites f LEFT JOIN public.places l ON l.id=f.place_id
   ORDER BY f.confirmed_at DESC,f.receipt_id DESC LIMIT 50
  )
  SELECT report || jsonb_build_object(
    'distribution_channels',(SELECT jsonb_agg(to_jsonb(c) ORDER BY c.channel) FROM channels c),
    'recent',(SELECT coalesce(jsonb_agg(to_jsonb(r)-'receipt_id' ORDER BY r.at_utc DESC,r.receipt_id DESC),'[]'::jsonb) FROM recent r))
 );
END $$;
REVOKE ALL ON FUNCTION public.admin_pilot_funnel(timestamptz,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_pilot_funnel(timestamptz,timestamptz) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
