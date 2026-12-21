import type { PlaceWithAdn } from "./data-source";
import type { PlaceSignal } from "../types/place";
import type { MenuItem, OutingsSnapshot } from "./outings";
import { findMenuItems } from "./use-menu-items";
import { findCatalogDishes, placeDishes } from "./place-menu-catalog";
import { EMPTY_FILTERS, isFiltersEmpty, searchPlaces, type SearchContext, type SearchFilters } from "./search";
import { PLACE_BUDGET_TIERS } from "./format-price";
import { hasPlaceCoordinates } from "./place-discovery";
import { communeOf } from "./progression-palais";
import { openingStatus } from "./opening-status";

export type MapSearchParams = {
  commune?: string;
  q?: string;
  filters?: string;
  places?: string;
  dishIds?: string;
  specialty?: string;
};

export type DishPin = {
  key: string;
  name: string;
  price: number | null;
  photoUrl: string | null;
  published?: MenuItem;
};
export type MapScope = {
  places: ReadonlySet<string>;
  dishIds: ReadonlySet<string>;
  label: string;
};
export type MapBounds = [west: number, south: number, east: number, north: number];
export type MapFrame = { center: [number, number]; zoom: number };
export type MapZone = { kind: "commune"; name: string } | { kind: "view"; bounds: MapBounds } | null;
export type MapCriteria = {
  visits: "all" | "mine" | "unexplored";
  open: boolean;
  saved: boolean;
  signal: PlaceSignal | null;
  collection: { name: string; ids: ReadonlySet<string> } | null;
};
export const NO_CRITERIA: MapCriteria = { visits: "all", open: false, saved: false, signal: null, collection: null };

// Only validated search values cross the navigation boundary. Coordinates stay on this screen.
export function readSearchFilters(raw?: string): SearchFilters {
  if (!raw) return EMPTY_FILTERS;
  try {
    const value = JSON.parse(raw);
    return {
      cuisines: Array.isArray(value?.cuisines) ? value.cuisines.filter((x: unknown) => typeof x === "string") : [],
      budgetTiers: PLACE_BUDGET_TIERS.filter(tier => Array.isArray(value?.budgetTiers) && value.budgetTiers.includes(tier)),
      distanceKm: [1, 2, 5, 10, 20].includes(value?.distanceKm) ? value.distanceKm : null,
      minRating: [3, 3.5, 4, 4.5].includes(value?.minRating) ? value.minRating : null,
    };
  } catch { return EMPTY_FILTERS; }
}

export function readMapScope(params: MapSearchParams): MapScope | null {
  if (params.places === undefined && !params.specialty && !params.dishIds) return null;
  const ids = (raw?: string) => new Set((raw ?? "").split(",").map(id => id.trim()).filter(Boolean));
  return { places: ids(params.places), dishIds: ids(params.dishIds), label: params.specialty?.trim() ?? "" };
}

/** The search list and the map use the same place eligibility and the same local menu fallback. */
export function findAddresses(
  inventory: readonly PlaceWithAdn[], rows: readonly MenuItem[], text: string,
  filters: SearchFilters, context: SearchContext, scope: MapScope | null = null,
  ratings?: ReadonlyMap<string, number | null>,
) {
  const query = text.trim();
  const candidates = inventory.filter(p => p.is_published && (!scope || scope.places.has(p.id))
    && (!ratings || filters.minRating === null || (ratings.get(p.id) ?? 0) >= filters.minRating)
    && (filters.distanceKm === null || hasPlaceCoordinates(p)));
  const remaining = ratings ? { ...filters, minRating: null } : filters;
  const allowed = isFiltersEmpty(remaining) ? candidates : searchPlaces(candidates, "", remaining, context);
  const eligible = new Map(allowed.map(p => [p.id, p]));
  const names = query ? searchPlaces(allowed, query, EMPTY_FILTERS, context) : allowed;
  const dishes = findMenuItems(rows, query).filter(d => d.is_published && eligible.has(d.place_id));
  const local = findCatalogDishes(rows, query, id => eligible.has(id))
    .map(({ placeId, dish }) => ({ placeId, placeName: eligible.get(placeId)!.name, dish }));
  const products = new Map<string, DishPin[]>();
  const add = (id: string, dish: DishPin) => {
    const group = products.get(id) ?? [];
    if (!group.some(d => d.key === dish.key)) group.push(dish);
    products.set(id, group);
  };
  if (scope?.dishIds.size) {
    // A speciality can have several versions at one venue. Never pair two ID lists by index.
    const byPlace = new Map<string, MenuItem[]>();
    for (const row of rows) {
      if (!eligible.has(row.place_id)) continue;
      const group = byPlace.get(row.place_id) ?? [];
      group.push(row);
      byPlace.set(row.place_id, group);
    }
    for (const place of allowed) {
      for (const dish of placeDishes(place.id, byPlace.get(place.id) ?? [])) {
        if (scope.dishIds.has(dish.key)) add(place.id, dish);
      }
    }
  } else {
    dishes.forEach(dish => add(dish.place_id, dishPin(dish)));
    local.forEach(({ placeId, dish }) => add(placeId, dish));
  }
  const unique = new Map(names.map(p => [p.id, p]));
  for (const id of products.keys()) unique.set(id, eligible.get(id)!);
  return { names, dishes, local, products, addresses: Array.from(unique.values()) };
}

export function dishPin(item: MenuItem): DishPin {
  return { key: item.id, name: item.name, price: item.price_xof, photoUrl: item.photo_url, published: item };
}

export function savedAddresses(
  venues: ReadonlySet<string>, snapshot: OutingsSnapshot, pending: Readonly<Record<string, boolean>>,
) {
  const saved = new Set(venues);
  for (const row of snapshot.items) if (row.place_id && !row.event_id) saved.add(row.place_id);
  for (const [id, keep] of Object.entries(pending)) keep ? saved.add(id) : saved.delete(id);
  for (const dish of snapshot.dishes) if (dish.is_published) saved.add(dish.place_id);
  return saved;
}

export function commune(place: PlaceWithAdn) {
  const area = place.location?.neighborhood?.trim();
  return communeOf(area) ?? (area && area !== place.location?.city ? area : null);
}

export function inMapZone(place: PlaceWithAdn, zone: MapZone) {
  if (!zone) return true;
  if (zone.kind === "commune") return commune(place) === zone.name;
  if (!hasPlaceCoordinates(place)) return false;
  const [west, south, east, north] = zone.bounds;
  const { lat, lng } = place.location;
  return south <= lat && lat <= north && (west <= east ? west <= lng && lng <= east : west <= lng || lng <= east);
}

export function filterAddresses(
  places: readonly PlaceWithAdn[], criteria: MapCriteria, zone: MapZone,
  visited: ReadonlySet<string>, saved: ReadonlySet<string>, now: Date,
) {
  return places.filter(place => inMapZone(place, zone)
    && (criteria.visits === "all" || visited.has(place.id) === (criteria.visits === "mine"))
    && (!criteria.saved || saved.has(place.id))
    && (!criteria.open || openingStatus(place.hours, now).state === "open")
    && (!criteria.collection || criteria.collection.ids.has(place.id))
    && (!criteria.signal || place.signals?.includes(criteria.signal)));
}

/** openingStatus reads a local Date. In Abidjan service hours stay on UTC all year round. */
export function abidjanClock(date = new Date()) {
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), date.getUTCHours(), date.getUTCMinutes());
}

export function frameFor(place: PlaceWithAdn, zoom = 15): MapFrame | null {
  return hasPlaceCoordinates(place) ? { center: [place.location.lng, place.location.lat], zoom } : null;
}

/** Keep the selected pin in the free area above its preview, even on a short display. */
export function previewFrame(place: PlaceWithAdn, zoom: number, viewportHeight: number) {
  const frame = frameFor(place, zoom);
  if (!frame) return null;
  const down = Math.min(110, Math.max(0, viewportHeight * 0.2));
  const [lng, lat] = frame.center;
  const latitudePerPoint = Math.cos(lat * Math.PI / 180) * 360 / (512 * 2 ** zoom);
  frame.center = [lng, lat - down * latitudePerPoint];
  return frame;
}

// MapLibre uses a 512-point world tile. A margin keeps pins away from the edges and map controls.
export function fitAddresses(places: readonly PlaceWithAdn[], width: number, height: number): MapFrame | null {
  const valid = places.filter(hasPlaceCoordinates);
  if (!valid.length) return null;
  const latitudes = valid.map(p => p.location.lat);
  const longitudes = valid.map(p => p.location.lng);
  const west = Math.min(...longitudes), east = Math.max(...longitudes);
  const south = Math.min(...latitudes), north = Math.max(...latitudes);
  const lat = (south + north) / 2;
  const degreesPerPixel = Math.max((east - west) / Math.max(140, width - 92),
    (north - south) / Math.max(160, height - 140) / Math.cos(lat * Math.PI / 180));
  const zoom = Math.max(1, Math.min(15, Math.log2(360 / (512 * degreesPerPixel))));
  return { center: [(west + east) / 2, lat], zoom };
}
