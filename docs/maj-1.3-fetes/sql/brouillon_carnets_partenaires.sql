-- =============================================================================
-- BROUILLON — NON NUMÉROTÉ, NON APPLIQUÉ (16 décembre 2026)
-- Carnets signés (rédaction, équipe, partenaire), accès gratuit ou payant,
-- déblocage par consultation.
--
-- Avant d'en faire une migration :
--   1. Lire public.schema_migrations en production : le code de production
--      est sur release/1.2.0, dont les migrations vont jusqu'à 0109
--      (main : 0089 ; 0108 est un brouillon non appliqué, à ne pas
--      réutiliser). Numéro probable : 0110.
--   2. Décisions 14 et 15 du plan validées ; accord écrit de Numeric Products.
--   3. Écrire le .down.sql apparié et les tests dans supabase/tests/.
-- =============================================================================

-- Le partenaire qui signe et vend des carnets.
CREATE TABLE public.content_partners (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9_-]*$'),
  display_name        text NOT NULL CHECK (btrim(display_name) <> ''),
  contact_email       text,
  -- Sans accord daté, aucun carnet payant de ce partenaire n'est publiable.
  agreement_signed_on date,
  agreement_ref       text,
  revenue_share_pct   numeric(5,2) CHECK (revenue_share_pct BETWEEN 0 AND 100),
  -- Compte de connexion du partenaire (ou raccord à SPAWT Pro, voir README).
  owner_spawter_id    uuid REFERENCES public.spawters(id) ON DELETE SET NULL,
  is_active           boolean NOT NULL DEFAULT true,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

-- Chaque carnet dit qui parle, et s'il est gratuit.
ALTER TABLE public.explore_collections
  ADD COLUMN author_kind   text NOT NULL DEFAULT 'redaction'
                           CHECK (author_kind IN ('redaction','equipe','partenaire')),
  ADD COLUMN author_label  text,            -- « Le choix de Stéphanie », « La sélection Numeric Products »
  ADD COLUMN partner_id    uuid REFERENCES public.content_partners(id) ON DELETE RESTRICT,
  ADD COLUMN access        text NOT NULL DEFAULT 'free' CHECK (access IN ('free','paid')),
  ADD COLUMN price_xof     integer CHECK (price_xof IS NULL OR price_xof > 0),
  ADD COLUMN preview_items smallint NOT NULL DEFAULT 1 CHECK (preview_items >= 0),
  ADD CONSTRAINT explore_collections_partner_kind
      CHECK ((author_kind = 'partenaire') = (partner_id IS NOT NULL)),
  -- Seul un partenaire vend ; SPAWT ne fait jamais payer ses propres carnets.
  ADD CONSTRAINT explore_collections_paid_is_partner
      CHECK (access = 'free' OR (author_kind = 'partenaire' AND price_xof IS NOT NULL));

-- Un carnet payant publié exige un accord daté (trigger : la contrainte CHECK
-- ne peut pas lire content_partners).
CREATE OR REPLACE FUNCTION public.guard_paid_collection_agreement()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.is_published AND NEW.access = 'paid' AND NOT EXISTS (
       SELECT 1 FROM public.content_partners p
       WHERE p.id = NEW.partner_id AND p.is_active AND p.agreement_signed_on IS NOT NULL) THEN
    RAISE EXCEPTION 'carnet payant sans accord partenaire daté' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER explore_collections_paid_agreement
  BEFORE INSERT OR UPDATE ON public.explore_collections
  FOR EACH ROW EXECUTE FUNCTION public.guard_paid_collection_agreement();

-- Le déblocage d'un carnet payant par un spawter.
CREATE TABLE public.collection_unlocks (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id       uuid NOT NULL REFERENCES public.explore_collections(id) ON DELETE CASCADE,
  spawter_id          uuid NOT NULL REFERENCES public.spawters(id) ON DELETE CASCADE,
  payment_request_id  uuid REFERENCES public.payment_requests(id) ON DELETE SET NULL,
  price_xof           integer NOT NULL CHECK (price_xof > 0),
  granted_by          uuid REFERENCES public.spawt_staff(id) ON DELETE SET NULL,
  granted_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (collection_id, spawter_id)
);
ALTER TABLE public.collection_unlocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY collection_unlocks_select_own ON public.collection_unlocks
  FOR SELECT TO authenticated USING (spawter_id = auth.uid());
-- Écriture : uniquement par une fonction SECURITY DEFINER appelée à
-- l'approbation staff d'une payment_request de plan 'carnet' (à écrire).

-- payment_requests.plan : ajouter 'carnet' (remplacer le CHECK existant de 0063).
-- ALTER TABLE public.payment_requests DROP CONSTRAINT <nom du check plan>;
-- ALTER TABLE public.payment_requests ADD CONSTRAINT payment_requests_plan_check
--   CHECK (plan IN ('gold_monthly','gold_annual','pro','b2b_gold','carnet'));

-- Lecture des entrées d'un carnet payant : les preview_items premières pour
-- tous, le reste pour qui l'a débloqué ou pour l'équipe. À faire en remplaçant
-- explore_items_select_published (0045/0084) par une politique qui calcule le
-- rang de l'entrée (sort_order) et teste collection_unlocks, ou par une vue
-- publique dédiée. Couvrir par des tests SQL (anon, spawter, spawter débloqué, staff).
