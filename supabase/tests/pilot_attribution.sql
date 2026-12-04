BEGIN;
DO $$
DECLARE k uuid; j pilot_private.journeys; incoming text; expected text; outcome text;
BEGIN
 FOR incoming,expected IN VALUES ('  Fb ','facebook'),('IG','instagram'),('TiKTok','tiktok'),
   ('META','meta'),('wa','whatsapp'),('OTHER','other'),('arbitrary','unknown'),(NULL,'unknown') LOOP
   k:=gen_random_uuid();
   PERFORM public.pilot_campaign_touch(k,'arrival',incoming,'organic','abidjan_beta_20261204','unapproved');
   PERFORM public.pilot_campaign_touch(k,'download_click','fb','paid_social','abidjan_beta_20261204','pancakes_v2');
   SELECT * INTO STRICT j FROM pilot_private.journeys WHERE visit_key=k;
   IF j.source<>expected OR j.campaign IS DISTINCT FROM 'abidjan_beta_20261204' OR j.creative IS NOT NULL
     OR j.destination IS NOT NULL OR j.token IS NULL THEN RAISE EXCEPTION 'bad first touch: %',expected; END IF;
 END LOOP;
 k:=gen_random_uuid();
 PERFORM public.pilot_campaign_touch(k,'download_click','tiktok','paid_social','arbitrary','pancakes_v2');
 SELECT * INTO STRICT j FROM pilot_private.journeys WHERE visit_key=k;
 IF j.destination IS NOT NULL OR j.campaign IS NOT NULL OR j.creative IS DISTINCT FROM 'pancakes_v2' THEN RAISE EXCEPTION 'bad creative'; END IF;
 FOREACH outcome IN ARRAY ARRAY['native_unmeasurable','interrupted','cancelled','interrupted'] LOOP
   PERFORM public.pilot_download_status_v1(k,60,outcome);
 END LOOP;
 IF (SELECT count(*) FROM pilot_private.download_status_v1 WHERE journey=j.id)<>3 THEN RAISE EXCEPTION 'duplicate status'; END IF;
 IF EXISTS(SELECT FROM pilot_private.download_receipts WHERE journey=j.id) OR j.install IS NOT NULL THEN RAISE EXCEPTION 'false success'; END IF;
 BEGIN
   PERFORM public.pilot_download_status_v1(k,60,'arbitrary');
   RAISE EXCEPTION 'invalid status accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
 IF NOT EXISTS(SELECT FROM pilot_private.funnel(now()-interval '1 hour',now()+interval '1 hour') WHERE origin='tiktok' AND arrivals=2 AND download_clicks=2)
   THEN RAISE EXCEPTION 'missing tiktok'; END IF;
END $$;
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 BEGIN
  PERFORM public.admin_pilot_funnel(now()-interval '1 hour',now()+interval '1 hour');
  RAISE EXCEPTION 'admin gate missing';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
INSERT INTO auth.users(id) VALUES ('c1f20000-0000-4000-8000-000000000001');
INSERT INTO public.spawt_staff(id,email,display_name,role,is_active)
 VALUES ('c1f20000-0000-4000-8000-000000000001','fixture@example.invalid','Fixture','admin',true);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c1f20000-0000-4000-8000-000000000001',true);
DO $$ DECLARE r jsonb; row_tiktok jsonb; BEGIN
 r:=public.admin_pilot_funnel(now()-interval '1 hour',now()+interval '1 hour');
 SELECT item INTO STRICT row_tiktok FROM jsonb_array_elements(r->'origins') item WHERE item->>'origin'='tiktok';
 IF NOT (row_tiktok @> '{"arrivals":2,"download_clicks":2,"interrupted":1,"cancelled":1,"native_unmeasurable":1,"download_receipts":0,"acquired_installs":0}')
  THEN RAISE EXCEPTION 'incorrect admin totals'; END IF;
END $$;
ROLLBACK;
