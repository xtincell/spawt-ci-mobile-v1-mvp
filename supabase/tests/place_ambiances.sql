-- Test de 0102 (ambiances des lieux), après 0101 (spawt_checkin.ambiances). Tout est annulé à la fin.
\set ON_ERROR_STOP on
BEGIN;
CREATE FUNCTION pg_temp.i(n int) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT md5('ambiances-fixture/'||n)::uuid $$;
CREATE FUNCTION pg_temp.who(n int) RETURNS text LANGUAGE sql AS $$ SELECT set_config('request.jwt.claim.sub',pg_temp.i(n)::text,true) $$;
CREATE FUNCTION pg_temp.ok(ok boolean,msg text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'Failed: %',msg; END IF; END $$;
CREATE FUNCTION pg_temp.fails(cmd text,expected text) RETURNS boolean LANGUAGE plpgsql AS $$ BEGIN EXECUTE cmd; RETURN false; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE=expected; END $$;
-- Ambiances portées d'un lieu, lues par la vue publique.
CREATE FUNCTION pg_temp.amb(n int) RETURNS text[] LANGUAGE sql AS $$
  SELECT COALESCE(array_agg(ambiance ORDER BY ambiance),'{}') FROM public.public_place_ambiances WHERE place_id=pg_temp.i(n) $$;

INSERT INTO auth.users(id) SELECT pg_temp.i(n) FROM generate_series(1,9) n;
INSERT INTO public.spawters(id,phone_e164,display_name) SELECT pg_temp.i(n),'+22577009900'||lpad(n::text,2,'0'),'Test '||n FROM generate_series(1,7) n;
INSERT INTO public.spawt_staff(id,email,display_name,role) VALUES(pg_temp.i(8),'moderator102@example.test','Modération','moderator'),(pg_temp.i(9),'admin102@example.test','Admin','admin');
INSERT INTO public.places(id,name,descriptive_address,neighborhood,city,is_published)
VALUES(pg_temp.i(10),'Test ambiances équipe','','','Abidjan',true),(pg_temp.i(11),'Test ambiances privé','','','Abidjan',false),(pg_temp.i(12),'Test ambiances votes','','','Abidjan',true);

-- ── Écriture : l'équipe seulement, par la RPC ──────────────────────────────
SET LOCAL ROLE anon;
SELECT pg_temp.ok(pg_temp.fails('INSERT INTO public.place_ambiances(place_id,ambiance,source,validated_by) VALUES(pg_temp.i(10),''calme'',''equipe'',pg_temp.i(8))','42501'),'anon cannot write');
SELECT pg_temp.ok(pg_temp.fails('SELECT public.set_place_ambiances(pg_temp.i(10),''{calme}'',''equipe'',''{}'')','42501'),'anon cannot call the RPC');
RESET ROLE; SET LOCAL ROLE authenticated;
SELECT pg_temp.who(1);
SELECT pg_temp.ok(pg_temp.fails('SELECT public.set_place_ambiances(pg_temp.i(10),''{calme}'',''equipe'',''{}'')','42501'),'a Spawter cannot set ambiances');
SELECT pg_temp.ok(pg_temp.fails('INSERT INTO public.place_ambiances(place_id,ambiance,source,validated_by) VALUES(pg_temp.i(10),''calme'',''equipe'',pg_temp.i(8))','42501'),'a Spawter cannot write directly');
SELECT pg_temp.who(8);
SELECT pg_temp.ok(pg_temp.fails('INSERT INTO public.place_ambiances(place_id,ambiance,source,validated_by) VALUES(pg_temp.i(10),''calme'',''equipe'',pg_temp.i(8))','42501'),'staff does not write directly either');
SELECT pg_temp.ok(public.set_place_ambiances(pg_temp.i(10),'{terrasse,calme,terrasse}','equipe','{}')='{calme,terrasse}','staff sets a deduplicated, sorted set');
SELECT pg_temp.ok(pg_temp.fails('SELECT public.set_place_ambiances(pg_temp.i(10),''{maquis}'',''equipe'',''{}'')','40001'),'stale writer rejected');
SELECT pg_temp.ok(pg_temp.fails('SELECT public.set_place_ambiances(pg_temp.i(10),''{ferme-tard}'',''equipe'',''{calme,terrasse}'')','22023'),'« ferme-tard » is deduced from hours, never stored');
SELECT pg_temp.ok(pg_temp.fails('SELECT public.set_place_ambiances(pg_temp.i(10),''{inconnue}'',''equipe'',''{calme,terrasse}'')','22023'),'unknown ambiance refused');
SELECT pg_temp.ok(pg_temp.fails('SELECT public.set_place_ambiances(pg_temp.i(10),''{calme}'',''google'',''{calme,terrasse}'')','22023'),'source is equipe, gerant or spawter');
SELECT pg_temp.ok(pg_temp.fails('SELECT public.set_place_ambiances(pg_temp.i(99),''{calme}'',''equipe'',''{}'')','22023'),'unknown place refused');
SELECT pg_temp.ok(public.set_place_ambiances(pg_temp.i(11),'{maquis}','gerant','{}')='{maquis}','an unpublished place keeps its ambiances privately');

-- ── Lecture : lieux publiés seulement, sans « validée par » ───────────────
RESET ROLE; SET LOCAL ROLE anon;
SELECT pg_temp.ok((SELECT count(*) FROM public.place_ambiances WHERE place_id=pg_temp.i(10))=2
  AND NOT EXISTS(SELECT FROM public.place_ambiances WHERE place_id=pg_temp.i(11)),'table readable for published places only');
SELECT pg_temp.ok(pg_temp.fails('SELECT validated_by FROM public.place_ambiances','42501'),'validated_by is not public');
SELECT pg_temp.ok(pg_temp.amb(10)='{calme,terrasse}' AND pg_temp.amb(11)='{}','view: team ambiances of published places');
SELECT pg_temp.ok((SELECT bool_and(source='equipe' AND votes=0 AND seen_at IS NOT NULL) FROM public.public_place_ambiances WHERE place_id=pg_temp.i(10)),'team source, no vote yet, dated');
RESET ROLE; SET LOCAL ROLE authenticated; SELECT pg_temp.who(9);
SELECT pg_temp.ok((SELECT count(*) FROM public.place_ambiances WHERE place_id=pg_temp.i(11))=1,'staff reads unpublished places');

-- ── Votes des Spawters (colonne de 0101) ────────────────────────────────
RESET ROLE;
INSERT INTO public.spawt_checkin(id,spawter_id,place_id,arrived_at,checked_in_at,left_at,check_in_type,session_duration_minutes,geolocation_lat,geolocation_lng,geolocation_source,distance_to_lieu_meters,is_verified,note_etoiles,texte_avis,is_seed,seed_batch_id,is_cancelled,deleted_at,deleted_by_staff_id,deleted_reason,ambiances)
SELECT pg_temp.i(100+k),pg_temp.i(s),pg_temp.i(p),now()-make_interval(days=>d),now()-make_interval(days=>d)+interval '10 minutes',now()-make_interval(days=>d)+interval '1 hour','manual',50,5.35,-3.99,'gps',0,true,
       r,CASE WHEN r IS NULL THEN NULL ELSE 'Avis de la fixture ambiances' END,seed,CASE WHEN seed THEN pg_temp.i(90) END,cancelled,
       CASE WHEN deleted THEN now() END,CASE WHEN deleted THEN pg_temp.i(9) END,CASE WHEN deleted THEN 'Test retrait' END,amb
FROM (VALUES
  -- k, spawter, lieu, il y a (jours), note, avis fondateur, annulé, supprimé, ambiances cochées
  (1, 1, 12, 9, 4,    false, false, false, '{tete-a-tete,ferme-tard,enfants}'::text[]),
  (2, 1, 12, 3, 5,    false, false, false, '{enfants}'::text[]),            -- même Spawter : une voix
  (3, 2, 12, 2, 4,    false, false, false, '{tete-a-tete,ferme-tard,business}'::text[]),
  (4, 3, 12, 2, 3,    true,  false, false, '{business}'::text[]),           -- avis fondateur : ne vote pas
  (5, 4, 12, 2, 3,    false, true,  false, '{business}'::text[]),           -- annulé
  (6, 5, 12, 2, 3,    false, false, true,  '{business}'::text[]),           -- supprimé
  (7, 6, 12, 2, NULL, false, false, false, '{business}'::text[]),           -- spawt sans avis
  (8, 1, 10, 2, 4,    false, false, false, '{terrasse}'::text[]),
  (9, 2, 10, 2, 4,    false, false, false, '{terrasse}'::text[]),
  (10,1, 11, 2, 4,    false, false, false, '{maquis}'::text[]),
  (11,2, 11, 2, 4,    false, false, false, '{maquis}'::text[])
) AS f(k,s,p,d,r,seed,cancelled,deleted,amb);

SET LOCAL ROLE anon;
SELECT pg_temp.ok(pg_temp.amb(12)='{tete-a-tete}','two distinct real Spawters carry an ambiance; one voice, seeds, cancelled, deleted and unrated visits do not; ferme-tard never');
SELECT pg_temp.ok((SELECT source='avis' AND votes=2 AND seen_at IS NOT NULL FROM public.public_place_ambiances WHERE place_id=pg_temp.i(12) AND ambiance='tete-a-tete'),'community source and vote count');
SELECT pg_temp.ok((SELECT source='equipe' AND votes=2 FROM public.public_place_ambiances WHERE place_id=pg_temp.i(10) AND ambiance='terrasse'),'team source kept, votes added');
SELECT pg_temp.ok(pg_temp.amb(11)='{}','votes on an unpublished place stay private');
SELECT pg_temp.ok(NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name='public_place_ambiances' AND column_name IN ('spawter_id','validated_by')),'view exposes no person');

-- ── Révision : on retire, on garde, on revalide, on trace ───────────────────
RESET ROLE; SET LOCAL ROLE authenticated; SELECT pg_temp.who(9);
SELECT pg_temp.ok(public.set_place_ambiances(pg_temp.i(10),'{terrasse,business}','spawter','{terrasse,calme}')='{business,terrasse}','admin removes calme, keeps terrasse, adds business');
RESET ROLE;
SELECT pg_temp.ok((SELECT source='equipe' AND validated_by=pg_temp.i(9) FROM public.place_ambiances WHERE place_id=pg_temp.i(10) AND ambiance='terrasse'),'a kept ambiance keeps its source and is revalidated');
SELECT pg_temp.ok((SELECT source='spawter' FROM public.place_ambiances WHERE place_id=pg_temp.i(10) AND ambiance='business'),'an added ambiance takes the given source');
SELECT pg_temp.ok((SELECT count(*) FROM public.editorial_history WHERE entity_table='place_ambiances' AND entity_key=pg_temp.i(10)::text)=2
  AND (SELECT before_value->'ambiances'='["calme","terrasse"]'::jsonb AND actor_id=pg_temp.i(9) FROM public.editorial_history
        WHERE entity_table='place_ambiances' AND entity_key=pg_temp.i(10)::text ORDER BY id DESC LIMIT 1),'each save is traced with its author');
SET LOCAL ROLE authenticated; SELECT pg_temp.who(8);
SELECT pg_temp.ok(public.set_place_ambiances(pg_temp.i(10),'{}','equipe','{business,terrasse}')='{}','the team can clear a place');
RESET ROLE; SET LOCAL ROLE anon;
SELECT pg_temp.ok(pg_temp.amb(10)='{terrasse}','cleared by the team, terrasse remains through two real votes');
RESET ROLE;
ROLLBACK;
