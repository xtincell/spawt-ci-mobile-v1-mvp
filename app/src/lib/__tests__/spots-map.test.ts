import type { PlaceWithAdn } from "../data-source";
import type { MenuItem } from "../outings";
import { emptyOutings } from "../outings";
import { leChaMenuId, placeDishes } from "../place-menu-catalog";
import { EMPTY_FILTERS } from "../search";
import {
  NO_CRITERIA, abidjanClock, filterAddresses, findAddresses, fitAddresses, inMapZone,
  readMapScope, readSearchFilters, savedAddresses,
} from "../spots-map";

const ctx = { spawter_lat: 5.3364, spawter_lng: -4.0267 };
const leCha = {
  id: leChaMenuId, name: "Le Chā", is_published: true, cuisine: ["asiatique"], signals: ["institution"],
  price: { avg_ticket_xof: 10400 }, location: { lat: 5.288, lng: -3.98, neighborhood: "Zone 4" },
  hours: { fri: [{ open: "19:00", close: "02:00" }] },
} as PlaceWithAdn;
const other = { ...leCha, id: "other", name: "Autre lieu", location: { ...leCha.location, neighborhood: "Riviera", lat: 5.39 } };
const dish: MenuItem = { id: "b1", place_id: leCha.id, name: "Bao au bœuf", place_name: leCha.name,
  price_xof: 5800, observed_on: "2026-12-12", is_published: true, photo_url: null };
const local = placeDishes(leCha.id, []).find(row => row.name === "Tteokbokki")!;
const inventory = [leCha, other];
const active = new Set([leCha.id]);

it("applique les mêmes critères aux relevés locaux, aux menus publiés et aux noms des lieux", () => {
  const rows = [dish, { ...dish, id: "b2" }, { ...dish, id: "b3", place_id: "other", is_published: false }];
  const result = findAddresses(inventory, rows, "bao", EMPTY_FILTERS, ctx);
  expect(result.addresses).toEqual([leCha]);
  expect(result.dishes.map(d => d.id)).toEqual(["b1", "b2"]);
  expect(result.products.get(leCha.id)?.[0]?.key).toBe("b1");
  expect(findAddresses(inventory, [], "tteok", EMPTY_FILTERS, ctx).products.get(leCha.id)?.[0]?.key).toBe(local.key);
  for (const q of ["bao", "tteok", "cha"]) {
    expect(findAddresses(inventory, rows, q, { ...EMPTY_FILTERS, budgetTiers: [1] }, ctx).addresses).toEqual([]);
    expect(findAddresses(inventory, rows, q, { ...EMPTY_FILTERS, cuisines: ["ivoirienne"] }, ctx).addresses).toEqual([]);
    expect(findAddresses(inventory, rows, q, { ...EMPTY_FILTERS, minRating: 4 }, ctx, null,
      new Map([[leCha.id, null]])).addresses).toEqual([]);
    expect(findAddresses(inventory, rows, q, { ...EMPTY_FILTERS, minRating: 4 }, ctx, null,
      new Map([[leCha.id, 4.1]])).addresses).toEqual([leCha]);
  }
});

it("ne réassocie jamais les versions d’une spécialité par leur position dans l’URL", () => {
  const scope = readMapScope({ places: [other.id, leCha.id].join(","), dishIds: [local.key, "autre", "retire"].join(","), specialty: "Bao" });
  const result = findAddresses([...inventory, { ...leCha, id: "exclu" }],
    [dish, { ...dish, id: "autre", place_id: other.id }, { ...dish, id: "retire", is_published: false }], "", EMPTY_FILTERS, ctx, scope);
  expect(result.addresses).toHaveLength(2);
  expect(result.products.get(other.id)?.map(d => d.key)).toEqual(["autre"]);
  expect(result.products.get(leCha.id)?.map(d => d.key)).toEqual([local.key]);
  expect(findAddresses(inventory, [], "", EMPTY_FILTERS, ctx, readMapScope({ specialty: "Absent", places: "" })).addresses).toHaveLength(0);
});

it("combine commune, carnet, distinction, envies, visites et horaires d’Abidjan, y compris après minuit", () => {
  const criteria = { ...NO_CRITERIA, visits: "mine" as const, open: true, saved: true, signal: "institution" as const,
    collection: { name: "Carnet", ids: active } };
  const zone = { kind: "commune" as const, name: "Marcory" };
  const clock = abidjanClock(new Date("2026-12-19T01:15:00Z"));
  expect(filterAddresses(inventory, criteria, zone, active, active, clock)).toEqual([leCha]);
  expect(filterAddresses(inventory, criteria, zone, active, new Set(), clock)).toEqual([]);
  expect(filterAddresses(inventory, criteria, zone, new Set(), active, clock)).toEqual([]);
  const later = abidjanClock(new Date("2026-12-19T04:00:00Z"));
  expect(filterAddresses(inventory, criteria, zone, active, active, later)).toEqual([]);
  expect(filterAddresses(inventory, { ...criteria, open: false }, zone, active, active, later)).toEqual([leCha]);
});

it("distingue un événement futur, un lieu enregistré et un produit gardé", () => {
  const saved = savedAddresses(new Set(["pending"]), {
    ...emptyOutings(), dishes: [dish], items: [
      { list_id: "i", id: "dish", place_id: "event", event_id: "party", menu_item_id: null },
      { list_id: "i", id: "place", place_id: "wanted", menu_item_id: null },
    ],
  }, { pending: false });
  expect(saved).toEqual(new Set([leCha.id, "wanted"]));
});

it("traite les bornes comme [ouest, sud, est, nord], sans inventer de point de repli", () => {
  const missing = { ...leCha, location: { ...leCha.location, lat: 0, lng: 0 } };
  expect(inMapZone(leCha, { kind: "view", bounds: [-4.1, 5.28, -3.9, 5.32] })).toBe(true);
  expect(inMapZone(other, { kind: "view", bounds: [-4.1, 5.28, -3.9, 5.32] })).toBe(false);
  expect(inMapZone(missing, { kind: "view", bounds: [-180, -90, 180, 90] })).toBe(false);
  expect(inMapZone(missing, { kind: "commune", name: "Marcory" })).toBe(true);
  expect(fitAddresses([missing], 320, 420)).toBeNull();
  expect(fitAddresses([missing, leCha], 320, 420)).toEqual({ center: [-3.98, 5.288], zoom: 15 });
  expect(readSearchFilters("{")).toEqual(EMPTY_FILTERS);
  expect(readSearchFilters(JSON.stringify({ ...EMPTY_FILTERS, minRating: 7, budgetTiers: [9, 1] }))).toEqual({ ...EMPTY_FILTERS, budgetTiers: [1] });
});
