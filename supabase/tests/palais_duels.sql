\set ON_ERROR_STOP on
-- 0105 duels du Palais et top personnel : droits réels du Spawter, d'un autre compte et d'anon ;
-- garde-fous (lieux spawtés, visite vérifiée, poids, limite du jour). Tout est annulé à la fin.
BEGIN;
CREATE FUNCTION pg_temp.i(n int) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT md5('palais-duels-fixture/'||n)::uuid $$;
CREATE FUNCTION pg_temp.who(n int) RETURNS text LANGUAGE sql AS $$ SELECT set_config('request.jwt.claim.sub',pg_temp.i(n)::text,true) $$;
CREATE FUNCTION pg_temp.ok(ok boolean,msg text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'Failed: %',msg; END IF; END $$;
CREATE FUNCTION pg_temp.fails(cmd text,expected text) RETURNS boolean LANGUAGE plpgsql AS $$ BEGIN EXECUTE cmd; RETURN false; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE=expected; END $$;
INSERT INTO auth.users(id) SELECT pg_temp.i(n) FROM generate_series(1,2) n;
INSERT INTO public.spawters(id,phone_e164,display_name) SELECT pg_temp.i(n),'+2257700105'||lpad(n::text,2,'0'),'Duel '||n FROM generate_series(1,2) n;
INSERT INTO public.places(id,name,cuisine,descriptive_address,neighborhood,city,is_published)
SELECT pg_temp.i(10+n),'Lieu duel '||n,ARRAY['asiatique'],'','Zone 4','Abidjan',true FROM generate_series(1,4) n;
-- Le Spawter 1 a spawté les lieux 1 (vérifié), 2 (vérifié) et 3 (non vérifié) ; jamais le lieu 4.
INSERT INTO public.spawt_checkin(id,spawter_id,place_id,arrived_at,checked_in_at,check_in_type,geolocation_source,is_verified)
VALUES (pg_temp.i(21),pg_temp.i(1),pg_temp.i(11),now()-interval '3 days',now()-interval '3 days','manual','gps',true),
       (pg_temp.i(22),pg_temp.i(1),pg_temp.i(12),now()-interval '2 days',now()-interval '2 days','manual','gps',true),
       (pg_temp.i(23),pg_temp.i(1),pg_temp.i(13),now()-interval '1 day',now()-interval '1 day','manual','manual',false),
       -- Le Spawter 2 connaît aussi les lieux 1 et 2 : seule la RLS l'empêche d'écrire au nom du 1.
       (pg_temp.i(24),pg_temp.i(2),pg_temp.i(11),now()-interval '3 days',now()-interval '3 days','manual','manual',false),
       (pg_temp.i(25),pg_temp.i(2),pg_temp.i(12),now()-interval '2 days',now()-interval '2 days','manual','manual',false);
UPDATE public.spawt_checkin SET is_verified = (id <> pg_temp.i(23)) WHERE spawter_id = pg_temp.i(1);

-- Anon ne lit ni n'écrit rien.
SET LOCAL ROLE anon;
SELECT pg_temp.ok(NOT has_table_privilege('anon','public.palais_duels','SELECT'),'anonymous duels read');
SELECT pg_temp.ok(NOT has_table_privilege('anon','public.spawter_place_rank','SELECT'),'anonymous top read');
SELECT pg_temp.ok(NOT has_function_privilege('anon','public.progression_place_spawted(uuid,uuid,boolean)','EXECUTE'),'anonymous helper');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT pg_temp.who(1);
-- Un duel vérifié entre deux visites vérifiées, poids plein.
INSERT INTO public.palais_duels(id,spawter_id,spawt_id,place_a,place_b,winner,category,genre,verified,weight)
VALUES (pg_temp.i(31),pg_temp.i(1),pg_temp.i(22),pg_temp.i(12),pg_temp.i(11),pg_temp.i(12),'lourd','asiatique',true,0.01);
-- Rejouer le même envoi ne double rien (ON CONFLICT DO NOTHING, comme l'app).
INSERT INTO public.palais_duels(id,spawter_id,spawt_id,place_a,place_b,winner,category,genre,verified,weight)
VALUES (pg_temp.i(31),pg_temp.i(1),pg_temp.i(22),pg_temp.i(12),pg_temp.i(11),pg_temp.i(12),'lourd','asiatique',true,0.01) ON CONFLICT (id) DO NOTHING;
SELECT pg_temp.ok((SELECT count(*) FROM public.palais_duels)=1,'retry is idempotent');
-- « Trop dur à dire » avec un lieu non vérifié : moitié du poids.
INSERT INTO public.palais_duels(id,spawter_id,spawt_id,place_a,place_b,winner,category,genre,verified,weight)
VALUES (pg_temp.i(32),pg_temp.i(1),pg_temp.i(23),pg_temp.i(13),pg_temp.i(11),NULL,'ca_va','asiatique',false,0.005);
SELECT pg_temp.ok(pg_temp.fails($$INSERT INTO public.palais_duels(id,spawter_id,place_a,place_b,winner,category,genre,verified,weight)
  VALUES (pg_temp.i(33),pg_temp.i(1),pg_temp.i(13),pg_temp.i(11),pg_temp.i(13),'ca_va','asiatique',true,0.01)$$,'23514'),'verified needs two verified visits');
SELECT pg_temp.ok(pg_temp.fails($$INSERT INTO public.palais_duels(id,spawter_id,place_a,place_b,winner,category,genre,verified,weight)
  VALUES (pg_temp.i(33),pg_temp.i(1),pg_temp.i(14),pg_temp.i(11),pg_temp.i(14),'lourd','asiatique',false,0.005)$$,'23514'),'never spawted place');
SELECT pg_temp.ok(pg_temp.fails($$INSERT INTO public.palais_duels(id,spawter_id,place_a,place_b,winner,category,genre,verified,weight)
  VALUES (pg_temp.i(33),pg_temp.i(1),pg_temp.i(12),pg_temp.i(11),pg_temp.i(12),'lourd','asiatique',true,0.05)$$,'23514'),'weight is fixed');
SELECT pg_temp.ok(pg_temp.fails($$INSERT INTO public.palais_duels(id,spawter_id,place_a,place_b,winner,category,genre,verified,weight)
  VALUES (pg_temp.i(33),pg_temp.i(1),pg_temp.i(12),pg_temp.i(11),pg_temp.i(13),'lourd','asiatique',true,0.01)$$,'23514'),'winner is one of the two');
SELECT pg_temp.ok(pg_temp.fails($$INSERT INTO public.palais_duels(id,spawter_id,place_a,place_b,winner,category,genre,verified,weight)
  VALUES (pg_temp.i(33),pg_temp.i(1),pg_temp.i(12),pg_temp.i(11),NULL,'super','asiatique',true,0.01)$$,'23514'),'unknown category');
SELECT pg_temp.ok(pg_temp.fails($$INSERT INTO public.palais_duels(id,spawter_id,place_a,place_b,winner,category,genre,verified,weight)
  VALUES (pg_temp.i(33),pg_temp.i(2),pg_temp.i(12),pg_temp.i(11),NULL,'lourd','asiatique',false,0.005)$$,'42501'),'no duel in another name');
SELECT pg_temp.ok(pg_temp.fails($$UPDATE public.palais_duels SET winner=pg_temp.i(11) WHERE id=pg_temp.i(31)$$,'42501'),'a duel is not rewritten');

-- Le top : des lieux spawtés seulement, réécrit en entier par l'app.
INSERT INTO public.spawter_place_rank(spawter_id,place_id,category,position)
VALUES (pg_temp.i(1),pg_temp.i(12),'lourd',1),(pg_temp.i(1),pg_temp.i(11),'lourd',2),(pg_temp.i(1),pg_temp.i(13),'ca_va',3);
INSERT INTO public.spawter_place_rank(spawter_id,place_id,category,position) VALUES (pg_temp.i(1),pg_temp.i(11),'lourd',1)
  ON CONFLICT (spawter_id,place_id) DO UPDATE SET position=excluded.position, category=excluded.category;
SELECT pg_temp.ok((SELECT position FROM public.spawter_place_rank WHERE place_id=pg_temp.i(11))=1,'top upsert');
SELECT pg_temp.ok(pg_temp.fails($$INSERT INTO public.spawter_place_rank(spawter_id,place_id,category,position) VALUES (pg_temp.i(1),pg_temp.i(14),'bof',4)$$,'23514'),'top only holds spawted places');
SELECT pg_temp.ok(pg_temp.fails($$INSERT INTO public.spawter_place_rank(spawter_id,place_id,category,position) VALUES (pg_temp.i(1),pg_temp.i(12),'lourd',0)$$,'23514'),'position starts at 1');
DELETE FROM public.spawter_place_rank WHERE spawter_id=pg_temp.i(1) AND place_id NOT IN (pg_temp.i(11),pg_temp.i(12));
SELECT pg_temp.ok((SELECT count(*) FROM public.spawter_place_rank)=2,'removed lines go away');

-- Un autre compte ne voit rien, n'efface rien.
SELECT pg_temp.who(2);
SELECT pg_temp.ok(NOT EXISTS(SELECT FROM public.palais_duels) AND NOT EXISTS(SELECT FROM public.spawter_place_rank),'private to their author');
DELETE FROM public.palais_duels; DELETE FROM public.spawter_place_rank;
SELECT pg_temp.who(1);
SELECT pg_temp.ok((SELECT count(*) FROM public.palais_duels)=2 AND (SELECT count(*) FROM public.spawter_place_rank)=2,'nothing deleted by another account');
RESET ROLE;

-- Limite : quarante duels par jour.
INSERT INTO public.palais_duels(id,spawter_id,place_a,place_b,winner,category,genre,verified,weight)
SELECT gen_random_uuid(),pg_temp.i(1),pg_temp.i(12),pg_temp.i(11),NULL,'lourd','asiatique',true,0.01 FROM generate_series(1,38);
SELECT pg_temp.ok(pg_temp.fails($$INSERT INTO public.palais_duels(id,spawter_id,place_a,place_b,winner,category,genre,verified,weight)
  VALUES (gen_random_uuid(),pg_temp.i(1),pg_temp.i(12),pg_temp.i(11),NULL,'lourd','asiatique',true,0.01)$$,'P0001'),'daily limit');

-- Le Spawter efface les siens ; un compte supprimé emporte tout ; rien de public n'a bougé.
SET LOCAL ROLE authenticated;
SELECT pg_temp.who(1);
DELETE FROM public.palais_duels WHERE id=pg_temp.i(32);
SELECT pg_temp.ok(NOT EXISTS(SELECT FROM public.palais_duels WHERE id=pg_temp.i(32)),'own delete');
RESET ROLE;
SELECT pg_temp.ok((SELECT coalesce(sum(total_reviews),0) FROM public.place_adn WHERE place_id IN (pg_temp.i(11),pg_temp.i(12),pg_temp.i(13)))=0,'duels never touch public counts');
DELETE FROM public.spawters WHERE id=pg_temp.i(1);
SELECT pg_temp.ok(NOT EXISTS(SELECT FROM public.palais_duels WHERE spawter_id=pg_temp.i(1)) AND NOT EXISTS(SELECT FROM public.spawter_place_rank WHERE spawter_id=pg_temp.i(1)),'deleted account');
ROLLBACK;
