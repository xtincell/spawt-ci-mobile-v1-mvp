BEGIN;
-- La liasse, « Budget de suspendu » (libellé du 05/12/2026) : un 4e niveau de budget (25 000 F CFA et plus par personne,
-- hors boissons), décidé par Alexandre le 02/12/2026 et appliqué en production le 03/12/2026.
-- Les propositions des spawters et la modération (submit_place_contribution,
-- moderate_place_contribution) restent limitées aux niveaux 1 à 3 : l'app publiée (build 60)
-- écarte un lieu au niveau 4. Elles s'ouvriront au 4 quand une app qui l'accepte sera publiée.
ALTER TABLE public.places DROP CONSTRAINT places_price_tier_check;
ALTER TABLE public.places ADD CONSTRAINT places_price_tier_check CHECK (((price_tier >= 1) AND (price_tier <= 4)));
NOTIFY pgrst, 'reload schema';
COMMIT;
