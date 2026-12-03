BEGIN;
-- Échoue si un lieu est au niveau 4 : le repasser d'abord à 3.
ALTER TABLE public.places DROP CONSTRAINT places_price_tier_check;
ALTER TABLE public.places ADD CONSTRAINT places_price_tier_check CHECK (((price_tier >= 1) AND (price_tier <= 3)));
NOTIFY pgrst, 'reload schema';
COMMIT;
