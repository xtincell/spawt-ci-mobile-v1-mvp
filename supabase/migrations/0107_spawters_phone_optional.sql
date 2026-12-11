BEGIN;
-- Connexion Google (bêta 2, drapeau beta-google) : un Spawter peut exister sans numéro.
--
-- `spawters.phone_e164` est NOT NULL depuis 0001. Un compte ouvert par Google n'a pas de numéro
-- vérifié : son profil serait refusé (23502), et l'app n'inventera jamais un numéro pour passer.
-- Le format E.164 et l'unicité restent : la contrainte CHECK laisse passer NULL, l'index UNIQUE
-- admet plusieurs NULL. Les comptes par numéro ne changent pas.
--
-- Hors périmètre, relevé au passage : `request_account_deletion()` (0029) écrit
-- `phone_e164 = NULL` et `gender = NULL`, deux colonnes NOT NULL en production. La suppression
-- de compte échoue donc aujourd'hui (23502) ; 0107 ne lève que la première des deux causes.
--
-- `spawter_phone_optional()` dit à l'app si la colonne accepte NULL, d'après le catalogue (pas
-- un drapeau) : tant que cette migration n'est pas appliquée, la fonction n'existe pas, l'app ne
-- crée aucun compte Google et le dit à l'écran.

ALTER TABLE public.spawters ALTER COLUMN phone_e164 DROP NOT NULL;

COMMENT ON COLUMN public.spawters.phone_e164 IS
  'Téléphone E.164 vérifié par OTP. NULL pour un compte ouvert par Google (0107) ou anonymisé (0029).';

CREATE OR REPLACE FUNCTION public.spawter_phone_optional()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
  SELECT COALESCE((
    SELECT NOT a.attnotnull
      FROM pg_catalog.pg_attribute a
     WHERE a.attrelid = 'public.spawters'::regclass
       AND a.attname = 'phone_e164'
       AND NOT a.attisdropped
  ), false)
$$;

COMMENT ON FUNCTION public.spawter_phone_optional() IS
  'Vrai si un Spawter peut exister sans numéro (connexion Google). Lu par l''app avant d''ouvrir un compte Google.';

REVOKE ALL ON FUNCTION public.spawter_phone_optional() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.spawter_phone_optional() TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
