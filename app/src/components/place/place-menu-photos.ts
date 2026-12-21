import type { ImageSourcePropType } from "react-native";
import { dishVisual } from "../../lib/dish-visual";
import { inMenuId, leChaMenuId, localMenuPhotography, menuPreviews, normalizedMenuText, type CatalogDish } from "../../lib/place-menu-catalog";

// Le Chā's cheddar corn dog and IN's editorial photo of its brunch are used for their own menus.
const cornDog = require("../../../assets/editorial/le-cha-officiel-corn-dog.webp");
const inBrunch = require("../../../assets/editorial/menu/in-brunch.jpg");
// These attributed dish photographs accompany the local validation copy only.
const previewPhotos: Record<string, ImageSourcePropType> = localMenuPhotography ? {
  "tteokbokki": require("../../../assets/editorial/menu/tteokbokki.webp"),
  "chicken katsu": require("../../../assets/editorial/menu/chicken-katsu.webp"),
  "okonomiyaki corn dog": require("../../../assets/editorial/menu/okonomiyaki.webp"),
  "mochi glace": require("../../../assets/editorial/menu/mochi.webp"),
  "bubble milk tea": require("../../../assets/editorial/menu/bubble-milk-tea.webp"),
} : {};

export function menuDishPhoto(placeId: string, dish: CatalogDish): ImageSourcePropType | undefined {
  if ((dish.placeId && dish.placeId !== placeId) || (dish.published && (dish.published.place_id !== placeId ||
      dish.published.id!==dish.key || dish.published.name!==dish.name || !dish.published.is_published))) return undefined;
  const image = dishVisual(placeId, dish);
  if (image) return image.source;
  if (placeId === leChaMenuId && !dish.published) {
    const name = normalizedMenuText(dish.name);
    if (previewPhotos[name]) return previewPhotos[name];
  }
  return dish.photoUrl ? { uri: dish.photoUrl } : undefined;
}

export function menuCoverPhoto(placeId: string, dishes: readonly CatalogDish[]): ImageSourcePropType | undefined {
  if (placeId === leChaMenuId) return cornDog;
  if (placeId === inMenuId) return inBrunch;
  const withPhoto = dishes.find(dish => dish.photoUrl);
  return withPhoto ? menuDishPhoto(placeId, withPhoto) : undefined;
}

/** Le produit ouvert est prioritaire. Deux recettes d'une même famille peuvent
 * conserver leur illustration commune sans monopoliser le ticket. */
export function menuTicketDishes(placeId: string, dishes: readonly CatalogDish[], featured?: CatalogDish): CatalogDish[] {
  const preferred = menuPreviews(dishes,placeId);
  const candidates = new Set([...preferred.filter(d=>d.published), ...dishes.filter(d=>d.published), ...preferred, ...dishes]);
  const selected = new Set<CatalogDish>(featured && dishes.includes(featured) ? [featured] : []);
  const pictures = new Set(Array.from(selected, dish=>JSON.stringify(menuDishPhoto(placeId,dish))));
  const photographed = Array.from(candidates).filter(d=>menuDishPhoto(placeId,d));
  for (const dish of [...photographed.filter(d=>!dishVisual(placeId,d)?.illustration), ...photographed]) {
    const key = JSON.stringify(menuDishPhoto(placeId,dish));
    if (!pictures.has(key)) {
      pictures.add(key);
      selected.add(dish);
      if (selected.size === 3) break;
    }
  }
  return Array.from(new Set([...selected,...photographed,...candidates])).slice(0,3);
}

