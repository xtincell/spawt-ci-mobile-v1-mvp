-- ============================================================================
-- Migration 0116 — l'auteur d'un avis : marque équipe et titre affiché
-- ============================================================================
-- Besoin (Alexandre, 22 déc. 2026) : sur ses avis, une marque « staff » visible
-- et son titre d'archétype.
--
-- Ce qu'ajoute la vue `public_reviews` (deux colonnes en fin de liste, donc un
-- simple CREATE OR REPLACE, les vues qui en dépendent restent en place) :
--   * `is_team` : `spawters.is_internal` de l'auteur affiché. C'est le statut
--     « compte de l'équipe » du compte APP (0060) ; `spawt_staff` reste séparé
--     et n'est jamais exposé.
--   * `displayed_title` : le titre que l'auteur a lui-même choisi d'afficher
--     (`collection_titres.is_displayed`). On n'expose PAS `quiz_archetype` :
--     le résultat du quiz reste privé tant que la personne n'a pas affiché le
--     titre qui en découle.
-- Pour un avis fondateur rattaché à un profil (0072), c'est ce profil qui compte.
-- Date : 2026-12-22

CREATE OR REPLACE VIEW public.public_reviews
  WITH (security_invoker = false)
AS
  SELECT
    sc.id,
    sc.place_id,
    -- `spawter_id` reste exposé : l'app en a besoin pour savoir si un avis est
    -- le sien (bouton « modifier ») et pour dédupliquer. C'est un identifiant
    -- opaque, déjà porté par `spawters_public`. Ce qui ne sort pas, c'est ce
    -- qu'on ne peut pas relier à un identifiant sans le compromettre : la
    -- position et l'horodatage de passage.
    COALESCE(author.id, sc.spawter_id) AS spawter_id,
    sc.note_etoiles,
    sc.texte_avis,
    sc.photos,
    sc.tags,
    sc.is_seed,
    sc.created_at,
    COALESCE(author.display_name, sp.display_name) AS display_name,
    CASE WHEN author.id IS NOT NULL THEN author.avatar_url ELSE sp.avatar_url END AS avatar_url,
    COALESCE(author.stade, sp.stade) AS stade,
    sc.note_cuisine,
    sc.note_cadre,
    sc.note_service,
    public.review_global_rating(sc.note_etoiles, sc.note_cuisine, sc.note_cadre, sc.note_service) AS note_globale,
    dish.id AS dish_id,
    COALESCE(dish.name, sc.dish_name) AS dish_name,
    sc.price_paid_xof,
    sc.ambiances,
    sc.review_products,
    CASE WHEN author.id IS NOT NULL THEN author.is_internal ELSE sp.is_internal END AS is_team,
    shown.title_key AS displayed_title
  FROM public.spawt_checkin sc
  JOIN public.spawters sp ON sp.id = sc.spawter_id
  LEFT JOIN public.review_author_attributions attribution ON attribution.review_id = sc.id
  LEFT JOIN public.spawters author ON author.id = attribution.spawter_id
  -- Le titre que l'auteur a choisi d'afficher (un seul possible, index 0014).
  LEFT JOIN public.collection_titres shown
    ON shown.spawter_id = COALESCE(author.id, sc.spawter_id) AND shown.is_displayed
  LEFT JOIN public.menu_items dish ON dish.id = sc.dish_id AND dish.is_published
  JOIN public.places p ON p.id = sc.place_id AND p.is_published
 WHERE sc.note_etoiles IS NOT NULL AND (sc.review_products IS NOT NULL OR NULLIF(btrim(sc.dish_name), '') IS NOT NULL
       -- Avis publiés avant les dégustations : ils restent visibles sans plat.
       OR (sc.review_products IS NULL AND sc.consumed_products IS NULL AND sc.created_at < timestamptz '2026-12-22 12:00:00+00'))
   AND sc.deleted_at IS NULL
   AND sc.is_cancelled = false;

GRANT SELECT ON public.public_reviews TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
