-- Retour de 0117 : l'app retombe sur le répertoire sans lien vers les spawts.
DROP VIEW IF EXISTS public.directory_place_links;
NOTIFY pgrst, 'reload schema';
