BEGIN;
LOCK TABLE public.adn_editorial_traits IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
  IF EXISTS (SELECT FROM public.adn_editorial_traits) THEN
    RAISE EXCEPTION 'Sauvegarder et migrer les traits éditoriaux avant le retour arrière';
  END IF;
END $$;
DROP FUNCTION public.adn_trace(text,uuid);
DROP TRIGGER adn_place_facts ON public.places;
DROP FUNCTION public.adn_refresh_place_facts();
DROP TRIGGER adn_traffic_delete ON public.spawt_checkin;
DROP TRIGGER adn_traffic_insert ON public.spawt_checkin;
DROP TRIGGER adn_tasting_update ON public.spawt_checkin;
DROP TABLE public.adn_editorial_traits;
NOTIFY pgrst, 'reload schema';
COMMIT;
