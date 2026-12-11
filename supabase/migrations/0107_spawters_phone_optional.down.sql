BEGIN;
-- Retour arrière de 0107_spawters_phone_optional : le numéro redevient obligatoire.
-- Échoue (23502) tant qu'un Spawter sans numéro existe : comptes Google ou comptes anonymisés.
-- Les traiter d'abord (suppression ou rattachement), jamais en leur inventant un numéro.
DROP FUNCTION IF EXISTS public.spawter_phone_optional();
ALTER TABLE public.spawters ALTER COLUMN phone_e164 SET NOT NULL;
COMMENT ON COLUMN public.spawters.phone_e164 IS
  'Téléphone E.164 (CI : +225XXXXXXXXXX). UNIQUE — un spawter par numéro.';
NOTIFY pgrst, 'reload schema';
COMMIT;
