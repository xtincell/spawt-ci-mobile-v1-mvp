import families from "../data/saveurs.json";
import type { PlaceWithAdn } from "./data-source";
import type { MenuItem } from "./outings";
import { normalizedMenuText, placeDishes, type CatalogDish } from "./place-menu-catalog";

export interface GuideRow {
  illustration_key?: string | null;
  slug: string; title: string; definition: string; category: string;
  place_id: string | null; item_id: string | null; item_name: string | null;
}
export interface Version { place: PlaceWithAdn; dish: CatalogDish }
export interface Family {
  slug: string; name: string; description: string; group: string; art: string | null; versions: Version[];
}
export function buildGuide(places: readonly PlaceWithAdn[], menu: readonly MenuItem[], rows: GuideRow[] | null): Family[] {
  const byPlace = new Map(places.map(p => [p.id, p]));
  const dishes = new Map<string, CatalogDish[]>();
  // A successful empty response is authoritative, including deliberate withdrawals.
  const entries = rows === null ? families : [...new Map(rows.map(r => [r.slug, r])).values()].map(r => {
    const local = families.find(f => f.slug === r.slug);
    return { slug: r.slug, name: r.title, description: r.definition, group: r.category,
      art: r.illustration_key === undefined ? local?.art ?? null : r.illustration_key, links: [
        ...rows.filter(s => s.slug === r.slug && s.place_id && s.item_id && s.item_name)
          .map(s => ({ place: s.place_id!, key: s.item_id!, label: s.item_name!, server: true })),
        ...(local?.links ?? []).map(l => ({ ...l, server: false })),
      ] };
  });
  return entries.map(entry => {
    const versions: Version[] = [];
    const seen = new Set<string>();
    for (const link of entry.links) {
      const place = byPlace.get(link.place);
      if (!place) continue;
      if (!dishes.has(place.id)) dishes.set(place.id, placeDishes(place.id, menu));
      const catalog = dishes.get(place.id)!;
      const dish = catalog.find(d => (d.key === link.key || d.published?.id === link.key) && d.name === link.label);
      if (!dish || ("server" in link && link.server !== Boolean(dish.published))) continue;
      const signature = JSON.stringify([place.id,dish.key]);
      if (seen.has(signature)) continue;
      seen.add(signature);
      versions.push({ place, dish });
    }
    return { slug: entry.slug, name: entry.name, description: entry.description, art: entry.art, group: entry.group,
      versions: versions.sort((a,b) => (a.dish.price ?? Infinity) - (b.dish.price ?? Infinity)) };
  });
}
export function filterGuide(guide: Family[], term: string, group: string) {
  const words = normalizedMenuText(term).split(/\s+/).filter(Boolean);
  return guide.filter(f => {
    if (group && f.group !== group) return false;
    const text = normalizedMenuText([f.name, f.description, ...f.versions.flatMap(v => [v.dish.name, v.place.name, v.place.location.neighborhood])].join(" "));
    return words.every(w => text.includes(w));
  });
}
export async function readGuide(): Promise<GuideRow[] | null> {
  const { isSupabaseConfigured } = await import("./data-source");
  if (!isSupabaseConfigured) return null;
  const { supabase } = await import("./supabase");
  const { withReadTimeout } = await import("./data-read-error");
  const result: GuideRow[] = [];
  for (let offset=0;;offset+=500) {
    const { data,error } = await withReadTimeout("saveurs", signal => supabase.from("public_food_guide")
      .select("*").order("slug").order("item_id").range(offset,offset+499).abortSignal(signal));
    if(error) throw error;
    result.push(...data as GuideRow[]);
    if(data.length<500) return result;
  }
}
