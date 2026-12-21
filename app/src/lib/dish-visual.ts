import type { ImageSourcePropType } from "react-native";
import type { MenuItem } from "./outings";
import { leChaMenuId, normalizedMenuText } from "./place-menu-catalog";
import families from "../data/saveurs.json";

// One editorial source for all surfaces. No restaurant URL or review ever travels to a different place.
const pictures: Record<string,ImageSourcePropType> = {
  burger: require("../../assets/editorial/burger.jpg"), bao: require("../../assets/editorial/bao.jpg"),
  pancake: require("../../assets/editorial/pancake.jpg"),
  croissant: require("../../assets/editorial/croissant.jpg"),
  garba: require("../../assets/editorial/garba.jpg"),
  choukouya: require("../../assets/editorial/choukouya.jpg"),
  tteokbokki: require("../../assets/editorial/tteokbokki.jpg"),
};
export function familyImage(key: string | null | undefined): ImageSourcePropType | undefined {
  return key && Object.prototype.hasOwnProperty.call(pictures,key) ? pictures[key] : undefined;
}

export type VisualDish = {key: string; name: string; placeId?: string; published?: MenuItem};
export const visualDish = (published: MenuItem): VisualDish => ({
  key: published.id, name: published.name, placeId: published.place_id, published,
});
const aliases: Record<string, string> = {
  cheeseburger:"burger", "cheese burger":"burger", "cheese burger frites":"burger", "cheeseburger frites":"burger",
  "burger frites":"burger", burger:"burger", bao:"bao", garba:"garba", croissant:"croissant", "choukouya de poulet":"choukouya",
  tteokbokki:"tteokbokki",
};
const normal = (s:string) => normalizedMenuText(s).replace(/[-–,·+&/]+/g," ").replace(/\s+/g," ").trim();

export function editorialFamily(placeId:string, dish:VisualDish): string|undefined {
  if (dish.placeId && dish.placeId!==placeId) return;
  const item=dish.published;
  if (item && (!item.is_published || item.place_id!==placeId || item.id!==dish.key || item.name!==dish.name)) return;
  if (item && Object.prototype.hasOwnProperty.call(item,"food_family")) return item.food_family || undefined;
  const link=families.find(f => f.links.some(l=>!("secondary" in l && l.secondary) && l.place===placeId && l.key===dish.key && l.label===dish.name));
  return link?.slug;
}
export interface DishVisual {source:ImageSourcePropType; illustration:boolean; fallback?: ImageSourcePropType | undefined}
export function dishVisual(placeId:string,dish:VisualDish):DishVisual|undefined {
  if (dish.placeId && dish.placeId!==placeId) return;
  const row=dish.published;
  if(row && (!row.is_published || row.place_id!==placeId || row.id!==dish.key || row.name!==dish.name))return;
  // An exact common name may suggest an illustration only. It never joins data, quotes, prices or ratings.
  const name = normal(dish.name);
  const alias = Object.prototype.hasOwnProperty.call(aliases,name) ? aliases[name] : undefined;
  const key = row && Object.prototype.hasOwnProperty.call(row,"illustration_key") ? row.illustration_key ?? (!row.food_family?alias:undefined) : editorialFamily(placeId,dish) ?? alias;
  // A sweet stack would misrepresent the savoury egg and bacon recipe.
  const art = key==="pancake" && normal(dish.name).includes("bacon") ? undefined : familyImage(key);
  if(row?.photo_url?.trim())return {source:{uri:row.photo_url.trim()},illustration:false,fallback:art};
  if(placeId===leChaMenuId && dish.key==="cheese-corn-dog" && name==="cheese corn dog")return {source:require("../../assets/editorial/le-cha-officiel-corn-dog.webp"),illustration:false};
  if(art)return {source:art,illustration:true};
  return;
}
