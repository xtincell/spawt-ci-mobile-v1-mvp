-- 0109 — Numéro « à vérifier » (onboarding v2, connexion Google d'abord).
--
-- Un Spawter qui entre par Google donne son numéro juste après. Tant que l'envoi de SMS (Termii)
-- n'est pas branché, ce numéro ne peut pas être vérifié. Il est donc rangé À PART de
-- `spawters.phone_e164` (le numéro vérifié par code) :
--   - il n'ouvre aucun compte : la connexion par numéro ne lit que les identités de connexion ;
--   - il n'est PAS unique : un numéro tapé par quelqu'un d'autre ne bloque jamais le vrai titulaire,
--     qui pourra toujours créer ou retrouver son compte ;
--   - quand Termii arrivera, un code par SMS le confirmera (verified_at), puis il rejoindra
--     `spawters.phone_e164`.
-- Une ligne par compte (clé = l'identité de connexion), qu'il ait déjà son profil ou non : l'écran
-- du numéro vient avant la création du profil.

CREATE TABLE public.pending_phone_numbers (
  spawter_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone_e164 text NOT NULL CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  verified_at timestamptz
);
CREATE INDEX pending_phone_numbers_phone ON public.pending_phone_numbers (phone_e164);
COMMENT ON TABLE public.pending_phone_numbers IS
  'Numéro donné après une connexion Google, à vérifier par SMS. Ne sert jamais à se connecter, non unique (0109).';

ALTER TABLE public.pending_phone_numbers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pending_phone_numbers FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.pending_phone_numbers TO authenticated;

-- Le titulaire lit et écrit sa propre ligne ; il ne peut jamais se déclarer vérifié.
CREATE POLICY pending_phone_own_read ON public.pending_phone_numbers FOR SELECT TO authenticated
  USING (spawter_id = auth.uid() OR public.is_active_staff());
CREATE POLICY pending_phone_own_insert ON public.pending_phone_numbers FOR INSERT TO authenticated
  WITH CHECK (spawter_id = auth.uid() AND verified_at IS NULL);
CREATE POLICY pending_phone_own_update ON public.pending_phone_numbers FOR UPDATE TO authenticated
  USING (spawter_id = auth.uid()) WITH CHECK (spawter_id = auth.uid() AND verified_at IS NULL);

CREATE OR REPLACE FUNCTION public.pending_phone_numbers_touch()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  NEW.updated_at := now();
  -- Changer de numéro efface toute vérification précédente.
  IF TG_OP = 'UPDATE' AND NEW.phone_e164 IS DISTINCT FROM OLD.phone_e164 THEN NEW.verified_at := NULL; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER pending_phone_numbers_touch BEFORE UPDATE ON public.pending_phone_numbers
  FOR EACH ROW EXECUTE FUNCTION public.pending_phone_numbers_touch();

NOTIFY pgrst, 'reload schema';
