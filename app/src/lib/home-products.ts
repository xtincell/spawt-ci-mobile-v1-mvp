import { useEffect, useState } from "react";
import type { ImageSourcePropType } from "react-native";
import { dishVisual, type DishVisual } from "./dish-visual";
import { menuDishPhoto } from "../components/place/place-menu-photos";
import { useContentRevision } from "./content-sync";
import { withReadTimeout } from "./data-read-error";
import { isSupabaseConfigured } from "./data-source";
import { readMenuInventory } from "./menu-inventory";
import type { MenuItem } from "./outings";
import { placeDishes } from "./place-menu-catalog";
import { subscribeReviewChanges } from "./review-events";
import type { PublicAuthor } from "./review-author";
import { STADES, type Stade } from "../types/stade";
import { isKnownTitleKey } from "./titres-catalogue";

export interface HomeProduct {
  dish: MenuItem;
  photo: ImageSourcePropType;
  visual?: DishVisual | undefined;
  quote?: PublicAuthor & { id: string; author: string; avatar: string | null; text: string };
}

interface ProductReview {
  id: string;
  place_id: string;
  dish_id: string | null;
  display_name: string | null;
  avatar_url: string | null;
  texte_avis: string | null;
  is_seed: boolean;
}

// La recette publiée porte le favori, même si la photo est commune.
// Une photo de couverture du lieu ne permet jamais de déduire le produit.
export function homeProducts(placeId: string, menu: readonly MenuItem[], reviews: readonly ProductReview[] = []): HomeProduct[] {
  const products: HomeProduct[] = [];
  for (const item of placeDishes(placeId, menu)) {
    const dish = item.published;
    if (!dish?.name.trim()) continue;
    const photo = menuDishPhoto(placeId, item);
    if (!photo) continue;
    const review = reviews.find(r => r.is_seed === false && r.place_id === placeId && r.dish_id === dish.id
      && r.display_name?.trim() && r.texte_avis?.trim());
    const product: HomeProduct = { dish, photo, visual: dishVisual(placeId,item) };
    if (review) product.quote = {
      id: review.id, author: review.display_name!.trim(), avatar: review.avatar_url, text: review.texte_avis!.trim(),
    };
    products.push(product);
    if (products.length === 3) break;
  }
  return products;
}

type ProductsByPlace = ReadonlyMap<string, HomeProduct[]>;

export function useHomeProducts(ids: string, refreshKey: number): ProductsByPlace {
  const revision = useContentRevision();
  const [changes, setChanges] = useState(0);
  const [products, setProducts] = useState<ProductsByPlace>(new Map());
  useEffect(() => subscribeReviewChanges(id => {
    if (ids.split("|").includes(id)) setChanges(n => n + 1);
  }), [ids]);
  useEffect(() => {
    let live = true;
    if (!ids) { setProducts(new Map()); return; }
    const places = ids.split("|");
    const load = async () => {
      const menu = await readMenuInventory(revision).catch(() => []);
      if (!live) return;
      const byPlace = (reviews: ProductReview[]) => new Map(places.map(id => [id, homeProducts(id, menu, reviews)]));
      const cards = byPlace([]);
      setProducts(cards);
      const targets = [...cards.values()].flatMap(items => items.map(item => item.dish.id));
      if (!targets.length || !isSupabaseConfigured) return;
      // Une seule lecture publique pour les trois cartes, sans accéder au journal privé.
      const { supabase } = await import("./supabase");
      const { data, error } = await withReadTimeout("home_products", signal => supabase.from("public_product_reviews")
        .select("id,place_id,dish_id,display_name,avatar_url,texte_avis,is_seed")
        .in("dish_id", targets).eq("is_seed", false).not("texte_avis", "is", null)
        .order("created_at", { ascending: false }).limit(60).abortSignal(signal));
      if (!live || error || !data) return;
      const published = byPlace(data);
      setProducts(published);
      // La vue produit utilise l'ID de public_reviews, mais ne contient pas ses marques d'auteur.
      const ids = [...new Set([...published.values()].flatMap(items => items.flatMap(p => p.quote ? [p.quote.id] : [])))];
      if (!ids.length) return;
      const { data: authors } = await withReadTimeout("home_review_authors", signal => supabase.from("public_reviews")
        .select("id,place_id,is_team,displayed_title,stade").in("id",ids).abortSignal(signal));
      if (!live || !authors?.length) return;
      const enriched = new Map([...published].map(([id,items]) => [id,items.map(product => {
        const quote = product.quote;
        if (!quote) return product;
        const author = authors.find(row => row.id === quote.id && row.place_id === id);
        if (!author) return product;
        return {...product, quote: {...quote,
          ...(author.is_team === true ? {spawter_is_team:true} : {}),
          ...(typeof author.displayed_title === "string" && isKnownTitleKey(author.displayed_title) ? {spawter_title_key:author.displayed_title} : {}),
          ...(STADES.includes(author.stade) ? {spawter_stage:author.stade as Stade} : {}),
        }};
      })]));
      setProducts(enriched);
    };
    void load().catch(() => { /* Menu ou avis indisponible : la fiche reste accessible. */ });
    return () => { live = false; };
  }, [ids, revision, refreshKey, changes]);
  return products;
}
