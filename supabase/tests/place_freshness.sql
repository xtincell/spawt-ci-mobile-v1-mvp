\set ON_ERROR_STOP on
-- 0103 fiche fraîche : signalement en un geste et horaires datés. Tout est annulé à la fin.
BEGIN;
CREATE FUNCTION pg_temp.i(n int) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT md5('freshness-fixture/'||n)::uuid $$;
CREATE FUNCTION pg_temp.who(n int) RETURNS text LANGUAGE sql AS $$ SELECT set_config('request.jwt.claim.sub',pg_temp.i(n)::text,true) $$;
CREATE FUNCTION pg_temp.ok(ok boolean,msg text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'Failed: %',msg; END IF; END $$;
CREATE FUNCTION pg_temp.fails(cmd text,expected text) RETURNS boolean LANGUAGE plpgsql AS $$ BEGIN EXECUTE cmd; RETURN false; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE=expected; END $$;
INSERT INTO auth.users(id) SELECT pg_temp.i(n) FROM generate_series(1,4) n;
INSERT INTO public.spawters(id,phone_e164,display_name) SELECT pg_temp.i(n),'+2257700103'||lpad(n::text,2,'0'),'Fraîcheur '||n FROM generate_series(1,3) n;
INSERT INTO public.spawt_staff(id,email,display_name,role,is_active) VALUES(pg_temp.i(4),'fraicheur103@example.test','Équipe recette','operator',true);
INSERT INTO public.places(id,name,descriptive_address,neighborhood,city,is_published)
VALUES(pg_temp.i(10),'Lieu public','','','Abidjan',true),(pg_temp.i(11),'Lieu privé','','','Abidjan',false);

-- Horaires datés : la date et la source vont ensemble, la source est contrôlée.
SELECT pg_temp.ok(pg_temp.fails('UPDATE public.places SET hours_confirmed_at=now() WHERE id=pg_temp.i(10)','23514'),'a date needs its source');
SELECT pg_temp.ok(pg_temp.fails('UPDATE public.places SET hours_confirmed_at=now(),hours_source=''voisin'' WHERE id=pg_temp.i(10)','23514'),'unknown source');

-- Personne d'anonyme ne lit ni n'écrit.
SET LOCAL ROLE anon;
SELECT pg_temp.ok(NOT has_table_privilege('anon','public.place_freshness_reports','SELECT'),'anonymous read');
SELECT pg_temp.ok(NOT has_function_privilege('anon','public.report_place_freshness(uuid,uuid,text)','EXECUTE'),'anonymous report');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT pg_temp.who(1);
SELECT pg_temp.ok(public.report_place_freshness(pg_temp.i(20),pg_temp.i(10),'horaires')=pg_temp.i(20),'report accepted');
SELECT pg_temp.ok(public.report_place_freshness(pg_temp.i(20),pg_temp.i(10),'horaires')=pg_temp.i(20),'retry with the same id is safe');
SELECT pg_temp.ok(public.report_place_freshness(pg_temp.i(21),pg_temp.i(10),'horaires')=pg_temp.i(20),'same pending report is not duplicated');
SELECT pg_temp.ok(public.report_place_freshness(pg_temp.i(22),pg_temp.i(10),'ferme')=pg_temp.i(22),'another kind is another report');
SELECT pg_temp.ok((SELECT count(*) FROM public.place_freshness_reports)=2,'two reports, both visible to their author');
SELECT pg_temp.ok(pg_temp.fails('SELECT public.report_place_freshness(pg_temp.i(23),pg_temp.i(10),''menu'')','22023'),'unknown kind');
SELECT pg_temp.ok(pg_temp.fails('SELECT public.report_place_freshness(pg_temp.i(23),pg_temp.i(11),''prix'')','22023'),'private place');
SELECT pg_temp.ok(pg_temp.fails('SELECT public.report_place_freshness(pg_temp.i(20),pg_temp.i(10),''prix'')','22023'),'id reused for another report');
SELECT pg_temp.ok(pg_temp.fails('INSERT INTO public.place_freshness_reports(id,place_id,spawter_id,kind) VALUES(pg_temp.i(24),pg_temp.i(10),pg_temp.i(1),''prix'')','42501'),'no direct insert');
SELECT pg_temp.ok(pg_temp.fails('UPDATE public.place_freshness_reports SET status=''confirmed'' WHERE id=pg_temp.i(20)','42501'),'no direct review');
SELECT pg_temp.ok(pg_temp.fails('SELECT public.review_place_freshness_report(pg_temp.i(20),''confirmed'','''')','42501'),'no self review');

-- Un autre compte ne voit pas ces signalements, et ne peut pas voler un identifiant.
SELECT pg_temp.who(2);
SELECT pg_temp.ok(NOT EXISTS(SELECT FROM public.place_freshness_reports),'reports are private');
SELECT pg_temp.ok(pg_temp.fails('SELECT public.report_place_freshness(pg_temp.i(20),pg_temp.i(10),''horaires'')','22023'),'stolen id');

-- Limite : dix signalements en attente au plus.
SELECT pg_temp.who(3);
RESET ROLE;
INSERT INTO public.places(id,name,descriptive_address,neighborhood,city,is_published)
 SELECT pg_temp.i(100+n),'Lieu '||n,'','','Abidjan',true FROM generate_series(1,5) n;
SET LOCAL ROLE authenticated;
SELECT pg_temp.who(3);
SELECT public.report_place_freshness(gen_random_uuid(),pg_temp.i(100+p),k) FROM generate_series(1,4) p, unnest(ARRAY['ferme','horaires','prix']) k LIMIT 10;
SELECT pg_temp.ok((SELECT count(*) FROM public.place_freshness_reports WHERE spawter_id=pg_temp.i(3))=10,'ten pending reports');
SELECT pg_temp.ok(pg_temp.fails('SELECT public.report_place_freshness(gen_random_uuid(),pg_temp.i(105),''prix'')','P0001'),'pending rate limit');
RESET ROLE;

-- L'équipe confirme : les horaires sont datés du jour, source « signalement ».
SET LOCAL ROLE authenticated;
SELECT pg_temp.who(4);
SELECT pg_temp.ok(EXISTS(SELECT FROM public.place_freshness_reports WHERE id=pg_temp.i(20)),'staff reads the queue');
SELECT pg_temp.ok(pg_temp.fails('SELECT public.review_place_freshness_report(pg_temp.i(22),''rejected'','''')','22023'),'a rejection says why');
SELECT pg_temp.ok((public.review_place_freshness_report(pg_temp.i(20),'confirmed','Horaires revus au téléphone')->>'status')='confirmed','confirmed');
SELECT pg_temp.ok((public.review_place_freshness_report(pg_temp.i(20),'confirmed','')->>'status')='confirmed','same decision is idempotent');
SELECT pg_temp.ok(pg_temp.fails('SELECT public.review_place_freshness_report(pg_temp.i(20),''rejected'',''Changement d avis'')','22023'),'no reversal');
SELECT pg_temp.ok((public.review_place_freshness_report(pg_temp.i(22),'rejected','Le lieu est bien ouvert')->>'status')='rejected','rejected');
RESET ROLE;
SELECT pg_temp.ok((SELECT hours_source='signalement' AND hours_confirmed_at>now()-interval '1 minute' FROM public.places WHERE id=pg_temp.i(10)),'confirmed hours are dated');
SELECT pg_temp.ok(NOT EXISTS(SELECT FROM public.spawt_checkin WHERE place_id=pg_temp.i(10)) AND NOT EXISTS(SELECT FROM public.paws_ledger WHERE spawter_id=pg_temp.i(1)),'a report never fabricates a visit or a reward');
-- Après traitement, le même geste peut être refait.
SET LOCAL ROLE authenticated;
SELECT pg_temp.who(1);
SELECT pg_temp.ok(public.report_place_freshness(pg_temp.i(25),pg_temp.i(10),'horaires')=pg_temp.i(25),'new report after review');
RESET ROLE;
-- Un compte supprimé emporte ses signalements.
DELETE FROM public.spawters WHERE id=pg_temp.i(1);
SELECT pg_temp.ok(NOT EXISTS(SELECT FROM public.place_freshness_reports WHERE spawter_id=pg_temp.i(1)),'deleted account');
ROLLBACK;
