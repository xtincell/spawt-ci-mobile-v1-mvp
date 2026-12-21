-- Dico de Moka. Une association éditoriale relie une recette publiée à une spécialité.
-- L'identité de l'adresse est contrôlée à la lecture. Un homonyme n'est jamais ajouté par inférence.
BEGIN;
CREATE TABLE public.food_families(
  slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9-]+$'),
  title text NOT NULL, definition text NOT NULL, category text NOT NULL CHECK(category IN ('drink','salty','sweet')),
  illustration_key text,
  published boolean NOT NULL DEFAULT false
);
CREATE TABLE public.food_family_links(
  family text REFERENCES public.food_families(slug) ON DELETE CASCADE,
  item uuid REFERENCES public.menu_items(id) ON DELETE CASCADE,
  place uuid NOT NULL REFERENCES public.places(id) ON DELETE CASCADE,
  reviewed_name text NOT NULL,
  use_illustration boolean NOT NULL DEFAULT true,
  priority smallint NOT NULL DEFAULT 100,
  PRIMARY KEY(family,item)
);
ALTER TABLE public.food_families ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_family_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.food_families, public.food_family_links FROM PUBLIC,anon,authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.food_families, public.food_family_links TO authenticated;
CREATE POLICY food_families_admin ON public.food_families FOR ALL TO authenticated
 USING (public.is_admin_staff()) WITH CHECK (public.is_admin_staff());
CREATE POLICY food_links_admin ON public.food_family_links FOR ALL TO authenticated
 USING (public.is_admin_staff()) WITH CHECK (public.is_admin_staff());
CREATE TRIGGER content_revision AFTER INSERT OR UPDATE OR DELETE ON public.food_families
 FOR EACH STATEMENT EXECUTE FUNCTION public.bump_public_content_revision();
CREATE TRIGGER content_revision AFTER INSERT OR UPDATE OR DELETE ON public.food_family_links
 FOR EACH STATEMENT EXECUTE FUNCTION public.bump_public_content_revision();
CREATE INDEX food_family_links_by_item ON public.food_family_links(item,priority);
INSERT INTO public.food_families(slug,title,definition,category,published) VALUES
('croissant','Croissant','Une viennoiserie feuilletée, dorée et croustillante à l’extérieur. À déguster nature ou avec une boisson chaude.','sweet',true),
('bao','Bao','Un petit pain cuit à la vapeur, tendre et léger. Ici, tu le trouveras garni de bœuf ou de poulet.','salty',true),
('burger','Burger','Un pain coupé en deux, une garniture et une sauce. Regarde la viande et les accompagnements pour comparer les prix.','salty',true),
('pancake','Pancake','Une petite crêpe épaisse et moelleuse. Au petit déjeuner, elle se mange sucrée ou avec des œufs et du bacon.','sweet',true),
('garba','Garba','De l’attiéké, du thon frit et du piment. D’une adresse à l’autre, la portion et les garnitures changent.','salty',true),
('choukouya','Choukouya','De la viande assaisonnée, grillée puis découpée en morceaux. Ici, on te montre la version au poulet.','salty',true),
('corn-dog','Corn dog','Une brochette enrobée de pâte et frite. Selon la recette, tu peux trouver du fromage, une saucisse ou les deux.','salty',true),
('bubble-tea','Bubble tea','Un thé avec des perles à mâcher. Certaines versions sont au lait, d’autres aux fruits.','drink',true),
('tteokbokki','Tteokbokki','Des bâtonnets de riz moelleux servis dans une sauce. Demande si elle est très pimentée avant de commander.','salty',true),
('mochi','Mochi glacé','Une fine pâte de riz autour d’un cœur de glace.','sweet',true),
('katsu','Katsu','Une viande enrobée de chapelure puis frite. Elle peut aussi garnir un sandwich.','salty',true),
('tiramisu','Tiramisu','Un dessert en couches avec une crème onctueuse et des biscuits imbibés. Le parfum varie selon la recette.','sweet',true),
('mojito','Mojito','Une boisson fraîche à la menthe et au citron vert. Vérifie sur place si la version proposée contient de l’alcool.','drink',true);
INSERT INTO public.food_family_links(family,place,item,reviewed_name)
SELECT v.f,v.p::uuid,m.id,v.n FROM (VALUES
('croissant','c5acfd12-01dd-5cd3-9beb-0531d89c3e99','c5b32dae-24b3-5827-8042-eef89cc71d0e','Croissant'),
('bao','c5acfd12-01dd-5cd3-9beb-0531d89c3e99','239aab42-3620-50f5-97ab-a5b1d24f50b9','Bao de boeuf confit'),
('bao','c5acfd12-01dd-5cd3-9beb-0531d89c3e99','152de206-cdf4-5d84-93fa-e6b9fc7c399b','Bao de boeuf confit'),
('burger','c5acfd12-01dd-5cd3-9beb-0531d89c3e99','3b2b451c-7fad-554f-846d-f14d11c2941e','Burger de poulet'),
('burger','c5acfd12-01dd-5cd3-9beb-0531d89c3e99','1cc79c1f-b718-587c-aa8b-b564d8b77dbc','Burger de veau'),
('burger','c5acfd12-01dd-5cd3-9beb-0531d89c3e99','6a8fb17f-968d-55da-907e-58ff826b43b7','Burger de poulet'),
('burger','c5acfd12-01dd-5cd3-9beb-0531d89c3e99','c0888303-172a-5e60-ba88-476aa1ade30e','Burger de veau'),
('pancake','c5acfd12-01dd-5cd3-9beb-0531d89c3e99','551ba313-afd3-5a07-8de8-6448b554dcdf','Pancake egg & bacon'),
('pancake','c5acfd12-01dd-5cd3-9beb-0531d89c3e99','9911d127-8d45-50d2-8deb-0e2a20dc5481','Pancake chocolat banane'),
('garba','c5acfd12-01dd-5cd3-9beb-0531d89c3e99','2f44e7d2-498f-559c-956a-39fd28c707a1','Garba façon IN'''),
('choukouya','c5acfd12-01dd-5cd3-9beb-0531d89c3e99','72e46ba9-0468-57f9-bd41-8f991e51d288','Choukouya de poulet'),
('katsu','c5acfd12-01dd-5cd3-9beb-0531d89c3e99','47476edf-25d4-53be-9ef6-672880894939','Katsusando club sandwich'),
('katsu','c5acfd12-01dd-5cd3-9beb-0531d89c3e99','e2965c02-1814-5890-b169-67b32f2633bc','Katsusando club sandwich'),
('tiramisu','c5acfd12-01dd-5cd3-9beb-0531d89c3e99','ad021cf9-b434-5de9-98d2-c99bdde8b4e6','Tiramisu insolite')
) v(f,p,i,n) JOIN public.public_menu_items m ON m.id=v.i::uuid AND m.place_id=v.p::uuid AND m.name=v.n;
UPDATE public.food_families SET illustration_key=slug
 WHERE slug IN ('burger','bao','pancake','croissant','choukouya','garba','tteokbokki');
UPDATE public.food_family_links SET use_illustration=false WHERE family='pancake' AND reviewed_name='Pancake egg & bacon';
-- La famille peut être multiple, la photo de remplacement est unique.
-- Les prix, identités, lieux et URL proviennent exclusivement de la ligne du menu.
CREATE VIEW public.public_menu_catalog WITH (security_barrier=true) AS
 SELECT m.*,chosen.slug AS food_family,chosen.illustration_key
 FROM public.public_menu_items m
 LEFT JOIN LATERAL (
   SELECT f.slug,CASE WHEN x.use_illustration THEN f.illustration_key END AS illustration_key
   FROM public.food_family_links x JOIN public.food_families f ON f.slug=x.family
   WHERE x.item=m.id AND x.place=m.place_id AND x.reviewed_name=m.name AND f.published
   ORDER BY x.priority,f.slug LIMIT 1
 ) chosen ON true;
GRANT SELECT ON public.public_menu_catalog TO anon,authenticated;
CREATE VIEW public.public_food_guide WITH (security_barrier=true) AS
 SELECT f.slug,f.title,f.definition,f.category,f.illustration_key,m.place_id,m.id AS item_id,m.name AS item_name
 FROM public.food_families f
 LEFT JOIN (public.food_family_links x JOIN public.public_menu_items m
 ON m.id=x.item AND m.place_id=x.place AND m.name=x.reviewed_name) ON x.family=f.slug
 WHERE f.published;
GRANT SELECT ON public.public_food_guide TO anon,authenticated;
COMMIT;
