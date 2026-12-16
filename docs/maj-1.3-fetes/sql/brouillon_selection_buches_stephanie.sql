-- =============================================================================
-- BROUILLON — NON APPLIQUÉ (16 décembre 2026)
-- Sélection gratuite « Les bûches de Noël de Stéphanie ».
-- Prérequis : les colonnes author_kind / author_label de
-- brouillon_carnets_partenaires.sql, et les cinq fiches pâtisseries publiées.
-- Remplacer les noms ci-dessous par les noms exacts des fiches une fois
-- vérifiés avec Stéphanie (Nael Taan / Nael Tan).
-- Les textes (280 caractères max) restent NULL tant que Stéphanie ne les a pas
-- fournis : nom de la bûche, prix, taille, date du relevé.
-- =============================================================================
DO $$
DECLARE
  wanted text[] := ARRAY['Maison Kayser','Des Gâteaux et du Pain','Pistache et Chocolat','Pikado','Nael Taan'];
  found  int;
  coll   uuid;
BEGIN
  SELECT count(*) INTO found
  FROM unnest(wanted) w(name)
  WHERE EXISTS (SELECT 1 FROM public.places p
                WHERE p.is_published AND lower(p.name) = lower(w.name));
  IF found <> 5 THEN
    RAISE EXCEPTION 'Il manque % fiche(s) publiée(s) sur 5 : rien n''est créé', 5 - found;
  END IF;

  INSERT INTO public.explore_collections
    (slug, title_key, subtitle_key, is_published, audience, author_kind, author_label)
  VALUES
    ('buches-de-noel-stephanie', 'Les bûches de Noël de Stéphanie',
     'Son top 5 pour le réveillon', false, 'general', 'equipe', 'Le choix de Stéphanie')
  RETURNING id INTO coll;

  INSERT INTO public.explore_items (collection_id, place_id, editorial_text, sort_order)
  SELECT coll, p.id, NULL, w.ord
  FROM unnest(wanted) WITH ORDINALITY w(name, ord)
  JOIN public.places p ON p.is_published AND lower(p.name) = lower(w.name);
  -- Publication : passer is_published à true après relecture des textes.
END $$;
