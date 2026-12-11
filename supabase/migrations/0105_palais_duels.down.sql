BEGIN;
-- Retour arrière de 0105_palais_duels : les duels et le top personnel disparaissent du serveur.
-- La bêta les garde alors sur le téléphone, comme avant l'application de la migration.
DROP TABLE IF EXISTS public.palais_duels;
DROP TABLE IF EXISTS public.spawter_place_rank;
DROP FUNCTION IF EXISTS public.assert_palais_duel_places();
DROP FUNCTION IF EXISTS public.progression_place_spawted(uuid, uuid, boolean);
NOTIFY pgrst, 'reload schema';
COMMIT;
