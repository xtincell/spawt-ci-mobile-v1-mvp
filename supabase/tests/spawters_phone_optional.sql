\set ON_ERROR_STOP on
-- 0107 : un Spawter peut exister sans numéro (connexion Google). Tout est annulé à la fin.
BEGIN;
CREATE FUNCTION pg_temp.i(n int) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT md5('phone-optional-fixture/'||n)::uuid $$;
CREATE FUNCTION pg_temp.who(n int) RETURNS text LANGUAGE sql AS $$ SELECT set_config('request.jwt.claim.sub',pg_temp.i(n)::text,true) $$;
CREATE FUNCTION pg_temp.ok(ok boolean,msg text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'Failed: %',msg; END IF; END $$;
CREATE FUNCTION pg_temp.fails(cmd text,expected text) RETURNS boolean LANGUAGE plpgsql AS $$ BEGIN EXECUTE cmd; RETURN false; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE=expected; END $$;
INSERT INTO auth.users(id) SELECT pg_temp.i(n) FROM generate_series(1,4) n;

-- L'app lit l'état réel de la colonne ; personne d'anonyme ne l'appelle.
SELECT pg_temp.ok(NOT has_function_privilege('anon','public.spawter_phone_optional()','EXECUTE'),'anonymous call');
SELECT pg_temp.ok(has_function_privilege('authenticated','public.spawter_phone_optional()','EXECUTE'),'signed-in call');

SET LOCAL ROLE authenticated;
SELECT pg_temp.ok(public.spawter_phone_optional(),'the column accepts NULL');

-- Deux comptes Google, sans numéro, chacun crée son propre profil (RLS d'origine).
SELECT pg_temp.who(1);
INSERT INTO public.spawters(id,phone_e164,display_name) VALUES(pg_temp.i(1),NULL,'Google 1');
SELECT pg_temp.who(2);
INSERT INTO public.spawters(id,phone_e164,display_name) VALUES(pg_temp.i(2),NULL,'Google 2');
SELECT pg_temp.ok((SELECT phone_e164 IS NULL FROM public.spawters WHERE id=pg_temp.i(2)),'profile without a number');
SELECT pg_temp.ok(pg_temp.fails('INSERT INTO public.spawters(id,phone_e164,display_name) VALUES(pg_temp.i(1),NULL,''Usurpation'')','42501'),'still only its own row');

-- Le format et l'unicité du numéro tiennent toujours pour les comptes par numéro.
SELECT pg_temp.who(3);
SELECT pg_temp.ok(pg_temp.fails('INSERT INTO public.spawters(id,phone_e164,display_name) VALUES(pg_temp.i(3),'''',''Vide'')','23514'),'an empty number is not a number');
INSERT INTO public.spawters(id,phone_e164,display_name) VALUES(pg_temp.i(3),'+2257700010701','Numéro 3');
SELECT pg_temp.who(4);
SELECT pg_temp.ok(pg_temp.fails('INSERT INTO public.spawters(id,phone_e164,display_name) VALUES(pg_temp.i(4),''+2257700010701'',''Doublon'')','23505'),'one account per number');

RESET ROLE;
ROLLBACK;
