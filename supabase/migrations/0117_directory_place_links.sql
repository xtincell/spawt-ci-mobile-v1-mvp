-- ============================================================================
-- Migration 0117 — répertoire des sorties : chaque ligne ouvre son spawt
-- ============================================================================
-- Besoin (Alexandre, 22 déc. 2026) : chaque sortie du répertoire associée à un
-- ou plusieurs spawts, visible dans l'app.
--
-- Le lien est déjà en base : `research_records` (record_type `np_repertoire`)
-- porte `place_id` et, pour une ligne qui regroupe plusieurs lieux,
-- `facts.spawt_ids`. La table reste réservée à l'équipe (0075) ; cette vue
-- n'en expose que le libellé de la ligne (Lieu, Zone) et les spawts PUBLIÉS
-- qui lui sont liés. Aucune source, contact, prix ni statut interne.
-- Date : 2026-12-22

CREATE OR REPLACE VIEW public.directory_place_links
  WITH (security_invoker = false)
AS
  SELECT DISTINCT
    r.facts->>'Lieu' AS name,
    COALESCE(r.facts->>'Zone', '') AS area,
    p.id AS place_id,
    p.name AS place_name
  FROM public.research_records r
  CROSS JOIN LATERAL (
    SELECT r.place_id AS id
    UNION
    SELECT x::uuid
      FROM jsonb_array_elements_text(
        CASE WHEN jsonb_typeof(r.facts->'spawt_ids') = 'array' THEN r.facts->'spawt_ids' ELSE '[]'::jsonb END) AS x
     WHERE x ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  ) linked
  JOIN public.places p ON p.id = linked.id AND p.is_published
  WHERE r.record_type = 'np_repertoire'
    AND r.review_status = 'linked'
    AND COALESCE(r.facts->>'Lieu', '') <> '';

GRANT SELECT ON public.directory_place_links TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
