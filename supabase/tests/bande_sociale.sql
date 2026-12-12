\set ON_ERROR_STOP on
-- 0106 Bande de la bêta 2 : « Utile », statut du passage, accord des axes, envies en Crew, voix de
-- la commune, parrainage, vote sans l'app. Tout est annulé à la fin.
BEGIN;
CREATE FUNCTION pg_temp.i(n int) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT md5('bande-0106/'||n)::uuid $$;
CREATE FUNCTION pg_temp.who(n int) RETURNS text LANGUAGE sql AS $$ SELECT set_config('request.jwt.claim.sub',pg_temp.i(n)::text,true) $$;
CREATE FUNCTION pg_temp.ok(ok boolean,msg text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'Failed: %',msg; END IF; END $$;
CREATE FUNCTION pg_temp.fails(cmd text,expected text) RETURNS boolean LANGUAGE plpgsql AS $$ BEGIN EXECUTE cmd; RETURN false; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE=expected; END $$;

-- Quatre Spawters : 1 (toi), 2 (Crew avec toi), 3 (jamais en Crew avec toi), 4 (auteur vérifié).
INSERT INTO auth.users(id) SELECT pg_temp.i(n) FROM generate_series(1,4) n;
INSERT INTO public.spawters(id,phone_e164,display_name) SELECT pg_temp.i(n),'+2257700106'||lpad(n::text,2,'0'),'Bande '||n FROM generate_series(1,4) n;
INSERT INTO public.places(id,name,descriptive_address,neighborhood,city,is_published) VALUES
  (pg_temp.i(10),'Lieu de Marcory','','Zone 4','Abidjan',true),
  (pg_temp.i(11),'Lieu de Cocody','','Cocody','Abidjan',true),
  (pg_temp.i(12),'Lieu caché','','Zone 4','Abidjan',false);
-- Un avis déclaré (2, Cocody), un avis vérifié (4, Zone 4), un avis de démonstration (4).
INSERT INTO public.spawt_checkin(id,spawter_id,place_id,arrived_at,check_in_type,geolocation_source,is_verified,note_etoiles,texte_avis)
VALUES (pg_temp.i(20),pg_temp.i(2),pg_temp.i(11),now()-interval '3 hours','manual','manual',false,4,'Avis déclaré.');
INSERT INTO public.spawt_checkin(id,spawter_id,place_id,arrived_at,checked_in_at,left_at,check_in_type,session_duration_minutes,
  geolocation_lat,geolocation_lng,geolocation_source,distance_to_lieu_meters,is_verified,note_etoiles,texte_avis)
VALUES (pg_temp.i(21),pg_temp.i(4),pg_temp.i(10),now()-interval '2 hours',now()-interval '100 minutes',now()-interval '1 hour',
  'manual',40,5.3,-4.0,'gps',0,true,5,'Avis vérifié.');
INSERT INTO public.spawt_checkin(id,spawter_id,place_id,arrived_at,check_in_type,geolocation_source,note_etoiles,is_seed)
VALUES (pg_temp.i(22),pg_temp.i(4),pg_temp.i(11),now()-interval '4 hours','manual','manual',3,true);
UPDATE public.spawt_checkin SET is_verified=true WHERE id=pg_temp.i(21);

-- Palais : 1 et 2 nets et d'accord sur Nomade et Table ; 3 trop flou.
INSERT INTO public.user_palais(spawter_id,axe_racines_horizons,axe_taniere_nomade,axe_exigeant_enthousiaste,axe_foule_secret,axe_maquis_table,confidence_score)
VALUES (pg_temp.i(1),0.3,0.4,0.05,-0.2,0.6,0.5),
       (pg_temp.i(2),-0.4,0.4,0,0.4,0.4,0.31),
       (pg_temp.i(3),0.3,0.4,0.2,-0.2,0.6,0.2)
ON CONFLICT (spawter_id) DO UPDATE SET axe_racines_horizons=EXCLUDED.axe_racines_horizons,axe_taniere_nomade=EXCLUDED.axe_taniere_nomade,
  axe_exigeant_enthousiaste=EXCLUDED.axe_exigeant_enthousiaste,axe_foule_secret=EXCLUDED.axe_foule_secret,
  axe_maquis_table=EXCLUDED.axe_maquis_table,confidence_score=EXCLUDED.confidence_score;

-- Envies et Crew : 1 et 2 ont voté ensemble ; 3 jamais.
INSERT INTO public.saved_places(spawter_id,place_id) VALUES (pg_temp.i(2),pg_temp.i(10)),(pg_temp.i(2),pg_temp.i(12)),(pg_temp.i(3),pg_temp.i(11));
INSERT INTO public.crew_sessions(id,code,host_id,expires_at) VALUES (pg_temp.i(30),'BQ7KZ',pg_temp.i(1),now()+interval '2 hours'),
  (pg_temp.i(31),'BQ7KY',pg_temp.i(1),now()-interval '1 minute');
INSERT INTO public.crew_members(session_id,spawter_id) VALUES (pg_temp.i(30),pg_temp.i(1)),(pg_temp.i(30),pg_temp.i(2)),(pg_temp.i(31),pg_temp.i(1));
INSERT INTO public.crew_proposals(id,session_id,place_id,proposed_by) VALUES (pg_temp.i(40),pg_temp.i(30),pg_temp.i(10),pg_temp.i(1)),
  (pg_temp.i(41),pg_temp.i(30),pg_temp.i(11),pg_temp.i(1));

-- ── Droits : personne d'anonyme ne lit les réactions ni ne réagit ──────────
SET LOCAL ROLE anon;
SELECT pg_temp.ok(NOT has_table_privilege('anon','public.review_useful','SELECT'),'anonymous useful read');
SELECT pg_temp.ok(NOT has_function_privilege('anon','public.set_review_useful(uuid,boolean)','EXECUTE'),'anonymous useful');
SELECT pg_temp.ok(NOT has_function_privilege('anon','public.spawter_palais_accord(uuid)','EXECUTE'),'anonymous accord');
SELECT pg_temp.ok(NOT has_function_privilege('anon','public.crew_envies(uuid[])','EXECUTE'),'anonymous envies');
SELECT pg_temp.ok(NOT has_table_privilege('anon','public.crew_guest_ballots','SELECT'),'anonymous ballots read');
-- Le statut du passage d'un avis public se lit sans compte, jamais celui d'un avis de démonstration.
SELECT pg_temp.ok((SELECT count(*) FROM public.review_passages(ARRAY[pg_temp.i(20),pg_temp.i(21),pg_temp.i(22)]))=2,'public reviews only');
SELECT pg_temp.ok((SELECT verified FROM public.review_passages(ARRAY[pg_temp.i(21)]))=true,'verified passage');
SELECT pg_temp.ok((SELECT verified FROM public.review_passages(ARRAY[pg_temp.i(20)]))=false,'declared passage');
RESET ROLE;

-- ── « Utile » ───────────────────────────────────────────────────────────────
SET LOCAL ROLE authenticated;
SELECT pg_temp.who(1);
SELECT pg_temp.ok(public.set_review_useful(pg_temp.i(21),true)=true,'useful on');
SELECT pg_temp.ok(public.set_review_useful(pg_temp.i(21),true)=true,'useful twice is one reaction');
SELECT pg_temp.ok((SELECT count(*) FROM public.review_useful)=1,'one reaction, visible to its author');
SELECT pg_temp.ok(pg_temp.fails('SELECT public.set_review_useful(pg_temp.i(22),true)','22023'),'no reaction on a demonstration review');
SELECT pg_temp.ok(pg_temp.fails('INSERT INTO public.review_useful(review_id,spawter_id) VALUES(pg_temp.i(20),pg_temp.i(1))','42501'),'no direct insert');
SELECT pg_temp.who(4);
SELECT pg_temp.ok(pg_temp.fails('SELECT public.set_review_useful(pg_temp.i(21),true)','22023'),'not on your own review');
SELECT pg_temp.ok(NOT EXISTS(SELECT FROM public.review_useful),'reactions of others stay private (no counter)');
SELECT pg_temp.who(2);
SELECT pg_temp.ok(public.set_review_useful(pg_temp.i(20),false)=false,'useful off is safe');

-- ── Les voix de ta commune : vérifié, jugé utile par un autre, ce mois-ci, dans la zone ─────
SELECT pg_temp.ok((SELECT array_agg(spawter_id) FROM public.commune_voices(ARRAY['Marcory','Zone 4'],date_trunc('month',now()),date_trunc('month',now())+interval '1 month'))=ARRAY[pg_temp.i(4)],'the verified, useful author is a voice of Marcory');
SELECT pg_temp.ok(NOT EXISTS(SELECT FROM public.commune_voices(ARRAY['Cocody'],date_trunc('month',now()),date_trunc('month',now())+interval '1 month')),'no voice in Cocody (declared passage)');
SELECT pg_temp.ok(NOT EXISTS(SELECT FROM public.commune_voices(ARRAY['Zone 4'],now()-interval '1 year',now())),'a window longer than a month is refused');
SELECT pg_temp.ok((SELECT proargnames FROM pg_proc WHERE proname='commune_voices')::text !~ 'count|rank|votes','no count, no rank in the voices');

-- ── D'accord avec toi sur N axes sur 5 ─────────────────────────────────────
SELECT pg_temp.who(1);
SELECT pg_temp.ok(public.spawter_palais_accord(pg_temp.i(2))=jsonb_build_object('ready',true,'axes',jsonb_build_array(
  jsonb_build_object('axis','taniere_nomade','pole','pos'),jsonb_build_object('axis','maquis_table','pole','pos'))),'Nomade and Table');
SELECT pg_temp.ok((public.spawter_palais_accord(pg_temp.i(3))->>'ready')::boolean=false,'other Palais below 0.3');
SELECT pg_temp.ok((public.spawter_palais_accord(pg_temp.i(1))->>'ready')::boolean=false,'not with yourself');
SELECT pg_temp.ok((public.spawter_palais_accord(pg_temp.i(2))::text) !~ '0\.4','the other Palais never leaks');

-- ── Les envies de ton Crew ─────────────────────────────────────────────────
SELECT pg_temp.ok((SELECT array_agg(place_id) FROM public.crew_envies(ARRAY[pg_temp.i(2),pg_temp.i(3)]))=ARRAY[pg_temp.i(10)],'only Crew mates, only published places');
SELECT pg_temp.who(3);
SELECT pg_temp.ok(NOT EXISTS(SELECT FROM public.crew_envies(ARRAY[pg_temp.i(2)])),'a stranger reads no envies');

-- ── Parrainage : la mesure du badge, zéro sans code ────────────────────────
SELECT pg_temp.ok(public.referral_progress()=0,'no code, no referral');
RESET ROLE;

-- ── Le vote sans l'app ─────────────────────────────────────────────────────
SET LOCAL ROLE anon;
SELECT pg_temp.ok((public.crew_public_ballot('bq7kz')->>'ok')::boolean,'ballot by code, any case');
SELECT pg_temp.ok(jsonb_array_length(public.crew_public_ballot('BQ7KZ')->'places')=2,'two places in the ballot');
SELECT pg_temp.ok(public.crew_public_ballot('BQ7KY')->>'code'='session_closed','expired session');
SELECT pg_temp.ok(public.crew_public_ballot('ZZZZZ')->>'code'='session_not_found','unknown code');
SELECT pg_temp.ok(public.crew_guest_vote('BQ7KZ',repeat('a',8),'Awa',ARRAY[pg_temp.i(10)])->>'code'='bad_token','short token');
SELECT pg_temp.ok(public.crew_guest_vote('BQ7KZ',repeat('a',40),' ',ARRAY[pg_temp.i(10)])->>'code'='bad_name','a first name is needed');
SELECT pg_temp.ok(public.crew_guest_vote('BQ7KZ',repeat('a',40),'Awa',ARRAY[pg_temp.i(12)])->>'code'='no_place','only places in the vote');
SELECT pg_temp.ok((public.crew_guest_vote('BQ7KZ',repeat('a',40),'Awa',ARRAY[pg_temp.i(10),pg_temp.i(11)])->>'ok')::boolean,'guest votes');
SELECT pg_temp.ok((public.crew_guest_vote('BQ7KZ',repeat('a',40),'Awa',ARRAY[pg_temp.i(11)])->>'ok')::boolean,'guest changes the ballot');
SELECT pg_temp.ok((public.crew_guest_vote('BQ7KZ',repeat('b',40),'Kofi',ARRAY[pg_temp.i(11)])->>'ok')::boolean,'second guest');
SELECT pg_temp.ok(public.crew_guest_vote('BQ7KY',repeat('c',40),'Ama',ARRAY[pg_temp.i(10)])->>'code'='session_closed','no vote after the end');
SELECT pg_temp.ok(NOT has_function_privilege('anon','public.crew_guest_counts(uuid)','EXECUTE'),'anonymous counts');
RESET ROLE;
SELECT pg_temp.ok((SELECT count(*) FROM public.crew_guest_ballots)=2,'one ballot per guest');
SELECT pg_temp.ok(NOT EXISTS(SELECT FROM public.crew_guest_ballots WHERE guest_hash=repeat('a',40)),'the token itself is never stored');
SET LOCAL ROLE authenticated;
SELECT pg_temp.who(2);
SELECT pg_temp.ok((SELECT votes FROM public.crew_guest_counts(pg_temp.i(30)) WHERE place_id=pg_temp.i(11))=2,'members count guest votes');
SELECT pg_temp.ok(NOT EXISTS(SELECT FROM public.crew_guest_counts(pg_temp.i(30)) WHERE place_id=pg_temp.i(10)),'a changed ballot no longer counts');
SELECT pg_temp.who(3);
SELECT pg_temp.ok(NOT EXISTS(SELECT FROM public.crew_guest_counts(pg_temp.i(30))),'non members read nothing');
RESET ROLE;
UPDATE public.crew_guest_ballots SET created_at=now()-interval '31 days' WHERE first_name='Kofi';
SELECT pg_temp.ok(public.purge_crew_guest_ballots()=1,'purged at 30 days');

ROLLBACK;
