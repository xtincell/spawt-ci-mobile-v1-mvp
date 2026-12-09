-- Retour arrière de 0102 : ambiances des lieux.
-- L'app lit la vue en échouant en douceur : sans elle, seules les puces déduites des horaires
-- (« Ouvert maintenant », « Ça ferme tard ») restent sur l'accueil.
-- Les traces dans editorial_history (entity_table = 'place_ambiances') sont gardées : c'est un journal.
-- La colonne spawt_checkin.ambiances appartient à 0101 et n'est pas touchée ici.

BEGIN;

DROP VIEW IF EXISTS public.public_place_ambiances;
DROP FUNCTION IF EXISTS public.set_place_ambiances(uuid, text[], text, text[]);
DROP TABLE IF EXISTS public.place_ambiances;
DROP FUNCTION IF EXISTS public.ambiance_vote_threshold();
DROP FUNCTION IF EXISTS public.ambiance_codes();

NOTIFY pgrst, 'reload schema';

COMMIT;
