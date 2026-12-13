-- Retour arrière de 0109 : les numéros « à vérifier » sont perdus (aucun n'a jamais servi à se connecter).
DROP TABLE IF EXISTS public.pending_phone_numbers;
DROP FUNCTION IF EXISTS public.pending_phone_numbers_touch();
NOTIFY pgrst, 'reload schema';
