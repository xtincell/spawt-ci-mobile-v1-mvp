-- Tests de 0109 (numéro à vérifier). BEGIN … ROLLBACK : rien ne reste.
-- Prouve :
--   1. un compte écrit et lit SON numéro, sans pouvoir se déclarer vérifié ;
--   2. il ne lit ni n'écrit celui d'un autre ;
--   3. deux comptes peuvent donner le même numéro (pas de blocage du vrai titulaire) ;
--   4. changer de numéro efface la vérification ;
--   5. un format faux est refusé.
\set ON_ERROR_STOP on
BEGIN;
INSERT INTO auth.users (id, email) VALUES
  ('e0000000-0000-4000-8000-000000000001', 'a@test.invalid'),
  ('e0000000-0000-4000-8000-000000000002', 'b@test.invalid');
CREATE TEMP TABLE resultats (n serial, test text, ok boolean);
GRANT ALL ON resultats TO authenticated;
GRANT ALL ON SEQUENCE resultats_n_seq TO authenticated;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"e0000000-0000-4000-8000-000000000001","role":"authenticated","amr":[{"method":"oauth","timestamp":1}]}', true);
INSERT INTO public.pending_phone_numbers (spawter_id, phone_e164) VALUES ('e0000000-0000-4000-8000-000000000001', '+2250700000001');
INSERT INTO resultats(test, ok) SELECT '1a le compte lit son numéro', (SELECT count(*) FROM public.pending_phone_numbers) = 1;
DO $$ BEGIN
  BEGIN
    UPDATE public.pending_phone_numbers SET verified_at = now() WHERE spawter_id = 'e0000000-0000-4000-8000-000000000001';
    INSERT INTO resultats(test, ok) VALUES ('1b il ne peut pas se déclarer vérifié', false);
  EXCEPTION WHEN insufficient_privilege THEN
    INSERT INTO resultats(test, ok) VALUES ('1b il ne peut pas se déclarer vérifié', true);
  END;
  BEGIN
    INSERT INTO public.pending_phone_numbers (spawter_id, phone_e164) VALUES ('e0000000-0000-4000-8000-000000000002', '+2250700000002');
    INSERT INTO resultats(test, ok) VALUES ('2 il n''écrit pas pour un autre', false);
  EXCEPTION WHEN insufficient_privilege THEN
    INSERT INTO resultats(test, ok) VALUES ('2 il n''écrit pas pour un autre', true);
  END;
  BEGIN
    UPDATE public.pending_phone_numbers SET phone_e164 = '07' WHERE spawter_id = 'e0000000-0000-4000-8000-000000000001';
    INSERT INTO resultats(test, ok) VALUES ('5 format faux refusé', false);
  EXCEPTION WHEN check_violation THEN
    INSERT INTO resultats(test, ok) VALUES ('5 format faux refusé', true);
  END;
END $$;
SELECT set_config('request.jwt.claims', '{"sub":"e0000000-0000-4000-8000-000000000002","role":"authenticated","amr":[{"method":"oauth","timestamp":1}]}', true);
INSERT INTO resultats(test, ok) SELECT '2b il ne lit pas le numéro d''un autre', (SELECT count(*) FROM public.pending_phone_numbers) = 0;
INSERT INTO public.pending_phone_numbers (spawter_id, phone_e164) VALUES ('e0000000-0000-4000-8000-000000000002', '+2250700000001');
INSERT INTO resultats(test, ok) VALUES ('3 le même numéro chez deux comptes passe', true);
RESET ROLE;
UPDATE public.pending_phone_numbers SET verified_at = now() WHERE spawter_id = 'e0000000-0000-4000-8000-000000000002';
UPDATE public.pending_phone_numbers SET phone_e164 = '+2250700000009' WHERE spawter_id = 'e0000000-0000-4000-8000-000000000002';
INSERT INTO resultats(test, ok) SELECT '4 changer de numéro efface la vérification',
  (SELECT verified_at IS NULL FROM public.pending_phone_numbers WHERE spawter_id = 'e0000000-0000-4000-8000-000000000002');

DO $$
DECLARE r record; echecs integer := 0;
BEGIN
  FOR r IN SELECT * FROM resultats ORDER BY n LOOP
    RAISE NOTICE '% %', CASE WHEN r.ok THEN 'OK   ' ELSE 'ÉCHEC' END, r.test;
    IF NOT r.ok THEN echecs := echecs + 1; END IF;
  END LOOP;
  IF echecs > 0 THEN RAISE EXCEPTION '% test(s) en échec', echecs; END IF;
END $$;
ROLLBACK;
