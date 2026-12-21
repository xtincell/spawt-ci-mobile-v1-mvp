import catalog from "../data/le-cha-menu.json";
import inCatalog from "../data/in-menu.json";
import type { MenuItem } from "./outings";

export interface CatalogDish {
  placeId?: string;
  key: string;
  name: string;
  price: number | null;
  photoUrl: string | null;
  description: string;
  choices: string[];
  variants: { label: string; price_xof: number }[];
  family: string;
  section: string;
  source: string;
  observed: string;
  /** Only a row read from public_menu_items can receive a persistent action. */
  published?: MenuItem;
}

export const leChaMenuId = catalog.place_id;
export const inMenuId = inCatalog.place_id;
export const previewPhotoCredit = catalog.preview_photo_credit;
export const localMenuPhotography = __DEV__ || process.env.EXPO_PUBLIC_DEMO_MODE === "true";
const leChaDishes: CatalogDish[] = catalog.sections.flatMap(group => group.items.map(item => ({
  placeId: leChaMenuId, key: item.id, name: item.name, price: item.price_xof,
  photoUrl: localMenuPhotography && "preview_photo_url" in item ? item.preview_photo_url ?? null : null,
  description: item.description ?? "", choices: "choices" in item ? item.choices ?? [] : [],
  variants: [], family: group.menu_label, section: group.menu_section,
  source: catalog.source_label, observed: catalog.observed_on,
})));
const inDishes: CatalogDish[] = inCatalog.sections.flatMap(group => group.items.map(item => ({
  placeId: inMenuId, key: item.id, name: item.name, price: item.price, photoUrl: null, description: item.description,
  choices: "choices" in item && Array.isArray(item.choices) ? item.choices : [],
  variants: [], family: group.family, section: group.section, source: inCatalog.source_label, observed: item.observed,
})));

export const normalizedMenuText = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/œ/g, "oe").replace(/Œ/g, "oe").toLowerCase().trim();

function publishedDish(row: MenuItem, local?: CatalogDish): CatalogDish {
  return {
    placeId: row.place_id, key: row.id, name: row.name, price: row.price_xof, photoUrl: row.photo_url || local?.photoUrl || null,
    description: row.description?.trim() || local?.description || "",
    choices: row.accompaniments?.length ? row.accompaniments : local?.choices ?? [],
    variants: row.price_options ?? [],
    family: row.menu_label?.trim() || local?.family || "",
    section: row.menu_section?.trim() || local?.section || "",
    source: row.source_label?.trim() || local?.source || "", observed: row.observed_on || local?.observed || "",
    published: row,
  };
}

export function placeDishes(placeId: string, rows: readonly MenuItem[]): CatalogDish[] {
  const local = placeId === leChaMenuId ? leChaDishes : placeId === inMenuId ? inDishes : [];
  const here = rows.filter(row => row.place_id === placeId);
  const available = here.filter(row => row.is_published);
  const byId = new Map(available.map(row => [row.id, row]));
  // Une absence dans une réponse partielle n'est pas un retrait. En revanche,
  // une dépublication explicite prime sur le relevé embarqué du même lieu.
  // Chez IN’, deux sections peuvent vendre des plats homonymes à des prix différents.
  const removed = new Set<string>();
  if (local.length) {
    const text = (value: string) => normalizedMenuText(value).replace(/[\s_-]+/g, " ");
    for (const row of here) {
      if (row.is_published !== false || byId.has(row.id)) continue;
      if (local.some(dish => dish.key === row.id)) {
        removed.add(row.id);
        continue;
      }
      const labels = new Set([row.name, ...(row.aliases ?? [])].filter(Boolean).map(text));
      for (const label of labels) {
        const exact = local.find(dish => text(dish.key) === label);
        if (exact) { removed.add(exact.key); continue; }
        const matches = local.filter(dish => text(dish.name) === label);
        // Les homonymes restent distincts. N'en retirer un par son nom que
        // si la famille ou la rubrique permet de l'identifier sans ambiguïté.
        const candidates = matches.length < 2 ? matches : matches.filter(dish =>
          (!row.menu_label || text(row.menu_label) === text(dish.family)) &&
          (!row.menu_section || text(row.menu_section) === text(dish.section)));
        if (candidates.length === 1) removed.add(candidates[0]!.key);
      }
    }
  }
  const byName = new Map<string, MenuItem|null>();
  for (const row of available) {
    const name=normalizedMenuText(row.name);
    byName.set(name, byName.has(name)?null:row);
  }
  const matched = new Set<string>();
  const dishes = local.filter(dish => !removed.has(dish.key)).map(dish => {
    const row = byId.get(dish.key) ?? (placeId === leChaMenuId ? byName.get(normalizedMenuText(dish.name)) : undefined);
    if (!row || matched.has(row.id)) return dish;
    matched.add(row.id);
    return publishedDish(row, dish);
  });
  return dishes.concat(available.filter(row => !matched.has(row.id)).sort((a, b) =>
    (a.menu_position ?? Infinity) - (b.menu_position ?? Infinity) || a.name.localeCompare(b.name, "fr")
  ).map(row => publishedDish(row)));
}

/**
 * La recherche générale complète les plats publiés avec les relevés locaux du Chā et d’IN’.
 */
export function findCatalogDishes(rows: readonly MenuItem[], query: string,
  eligible: (placeId: string) => boolean = () => true): { placeId: string; dish: CatalogDish }[] {
  const words = normalizedMenuText(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return [leChaMenuId, inMenuId].filter(eligible).flatMap(placeId => placeDishes(placeId, rows)
    .filter(dish => !dish.published && words.every(word => normalizedMenuText(
      [dish.name, dish.family, dish.section, dish.description, ...dish.choices].join(" ")).includes(word)))
    .map(dish => ({ placeId, dish })));
}

export function menuPreviews(dishes: readonly CatalogDish[], placeId: string): CatalogDish[] {
  const names = placeId === leChaMenuId ? ["Tteokbokki", "Okonomiyaki Corn Dog", "Bubble Milk Tea"]
    : placeId === inMenuId ? ["Eggs Benedict", "Burger de veau", "Tomates, mozzarella, basilic"] : [];
  const preferred = names.flatMap(name => dishes.find(dish => normalizedMenuText(dish.name) === normalizedMenuText(name)) ?? []);
  return [...new Set([...preferred, ...dishes.filter(dish => dish.photoUrl), ...dishes])].slice(0, 3);
}

