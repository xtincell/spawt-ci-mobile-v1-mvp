import {
  PRICE_PAID_MAX_XOF, PRICE_PAID_MIN_XOF, buildStructuredFields, cleanDishName, dishFromMenu, dishOffMenu, formatXof,
  hasStructuredKeys, isMissingColumnError, isPricePaidValid, isStructuredEmpty, isTypedDishNew, normalizeAmbiances,
  normalizeDish, parsePricePaid, pickStructured, publicReviewFields, searchMenuDishes, toggleAmbiance, visitDay, withoutStructured,
} from "../review-structured";
import { inMenuId, placeDishes } from "../place-menu-catalog";
import type { MenuItem } from "../outings";
import { buildManualSpawt } from "../guet/guet-spawt-actions";

const UUID = "a1b2c3d4-0000-4000-8000-000000000001";

describe("prix payé", () => {
  it("lit le clavier numérique et garde les bornes de la migration 0101", () => {
    expect(parsePricePaid("")).toBeNull();
    expect(parsePricePaid("8 500")).toBe(8500);
    expect(parsePricePaid("12abc")).toBe(12);
    expect(isPricePaidValid(parsePricePaid("99"))).toBe(false);
    expect(isPricePaidValid(PRICE_PAID_MIN_XOF)).toBe(true);
    expect(isPricePaidValid(PRICE_PAID_MAX_XOF)).toBe(true);
    expect(isPricePaidValid(PRICE_PAID_MAX_XOF + 1)).toBe(false);
    expect(isPricePaidValid(null)).toBe(false);
    expect(formatXof(8500)).toBe("8 500");
    expect(formatXof(500000)).toBe("500 000");
  });
});

describe("ambiances", () => {
  it("ne garde que les votables, sans doublon, trois au plus", () => {
    expect(normalizeAmbiances(["calme", "calme", "ferme-tard", "inconnue", 3, "maquis", "terrasse", "business"]))
      .toEqual(["calme", "maquis", "terrasse"]);
    expect(normalizeAmbiances("calme")).toEqual([]);
  });
  it("une quatrième est refusée sans rien retirer ; décocher libère une place", () => {
    const three = toggleAmbiance(toggleAmbiance(toggleAmbiance([], "calme"), "maquis"), "terrasse");
    expect(toggleAmbiance(three, "business")).toEqual(["calme", "maquis", "terrasse"]);
    expect(toggleAmbiance(three, "maquis")).toEqual(["calme", "terrasse"]);
  });
});

describe("plat de l'avis", () => {
  const published: MenuItem = { id: UUID, place_id: inMenuId, name: "Plat publié", place_name: "IN’", price_xof: 6000, observed_on: "2026-11-26", photo_url: null, is_published: true };
  const dishes = placeDishes(inMenuId, [published]);

  it("un plat de la carte publié en base porte son identifiant ; un plat relevé seulement, non", () => {
    expect(dishFromMenu(dishes.find(d => d.name === "Plat publié")!)).toEqual({ id: UUID, name: "Plat publié", price: 6000, offMenu: false });
    const local = dishes.find(d => !d.published)!;
    expect(dishFromMenu(local)).toMatchObject({ id: null, name: local.name, offMenu: false });
  });

  it("cherche sans accents, tous les mots, et propose de garder un nom absent de la carte", () => {
    const benedict = searchMenuDishes(dishes, "eggs bénédict");
    expect(benedict.map(d => d.name)).toContain("Eggs Benedict");
    expect(searchMenuDishes(dishes, "").length).toBeLessThanOrEqual(6);
    expect(isTypedDishNew(dishes, "Eggs benedict")).toBe(false);
    expect(isTypedDishNew(dishes, "Mochi mangue-passion")).toBe(true);
    expect(isTypedDishNew(dishes, "   ")).toBe(false);
    expect(dishOffMenu("  Mochi   mangue ")).toEqual({ id: null, name: "Mochi mangue", price: null, offMenu: true });
    expect(dishOffMenu("   ")).toBeNull();
    expect(cleanDishName("x".repeat(120))).toHaveLength(80);
  });

  it("relit un brouillon abîmé sans planter", () => {
    expect(normalizeDish({ id: "pas-un-uuid", name: "Garba", price: -3, offMenu: true })).toEqual({ id: null, name: "Garba", price: null, offMenu: true });
    expect(normalizeDish({ id: UUID, name: "Garba", price: 1000, offMenu: true })).toEqual({ id: UUID, name: "Garba", price: 1000, offMenu: false });
    expect(normalizeDish({ name: "" })).toBeNull();
    expect(normalizeDish("Garba")).toBeNull();
  });
});

describe("champs envoyés avec l'avis", () => {
  const input = { dish: { id: UUID, name: "Cheese Corn Dog", price: 3000, offMenu: false }, pricePaid: "8500", ambiances: ["tete-a-tete", "ferme-tard"] };

  it("ne publie que le produit choisi et garde le reste du journal privé intact", () => {
    const secret = { id: null, name: "Jus", price: 500 };
    const dish = { id: UUID, name: "Cheese Corn Dog" };
    const visit = { ...buildManualSpawt("owner", "place", 0, 0), consumed_products: [secret, { ...dish, price: 3000 }] };
    const flags = { structure: false, ambiances: false };
    expect(publicReviewFields(visit, input, 5, flags)).toEqual({
      dish_id: dish.id, dish_name: dish.name, consumed_products: visit.consumed_products,
      review_products: [{ ...dish, rating: 5 }],
    });
    expect(() => publicReviewFields(visit, { ...input, dish: null }, 5, flags)).toThrow("review_dish_required");
    expect(() => publicReviewFields(visit, { ...input, dish: { ...input.dish, name: "   " } }, 5, flags)).toThrow("review_dish_required");
  });

  it("ne transforme pas une détection passive ou non confirmée en dégustation", () => {
    const visit = buildManualSpawt("owner", "place", 0, 0);
    const flags = { structure: false, ambiances: false };
    const legacy = { dish_id: UUID, dish_name: input.dish.name };
    expect(publicReviewFields({ ...visit, check_in_type: "passive" }, input, 4, flags)).toEqual(legacy);
    expect(publicReviewFields({ ...visit, checked_in_at: null }, input, 4, flags)).toEqual(legacy);
  });

  it("drapeaux éteints : rien, l'avis reste celui de la 63", () => {
    expect(buildStructuredFields(input, { structure: false, ambiances: false })).toBeUndefined();
  });
  it("chaque drapeau n'envoie que ses colonnes", () => {
    expect(buildStructuredFields(input, { structure: true, ambiances: true }))
      .toEqual({ dish_id: UUID, dish_name: "Cheese Corn Dog", price_paid_xof: 8500, ambiances: ["tete-a-tete"] });
    expect(buildStructuredFields(input, { structure: false, ambiances: true })).toEqual({ ambiances: ["tete-a-tete"] });
    expect(buildStructuredFields(input, { structure: true, ambiances: false }))
      .toEqual({ dish_id: UUID, dish_name: "Cheese Corn Dog", price_paid_xof: 8500 });
  });
  it("rien de facultatif ne bloque : vide ou prix hors bornes partent à null", () => {
    expect(buildStructuredFields({ dish: null, pricePaid: "50", ambiances: [] }, { structure: true, ambiances: true }))
      .toEqual({ dish_id: null, dish_name: null, price_paid_xof: null, ambiances: [] });
  });
  it("retire et relit les colonnes de 0101", () => {
    const row = { id: "r", note_etoiles: 4, dish_id: UUID, dish_name: " Garba ", price_paid_xof: 20, ambiances: ["calme", "calme"] };
    expect(hasStructuredKeys(row)).toBe(true);
    expect(withoutStructured(row)).toEqual({ id: "r", note_etoiles: 4 });
    expect(hasStructuredKeys(withoutStructured(row))).toBe(false);
    expect(row.dish_id).toBe(UUID);
    expect(pickStructured(row)).toEqual({ dish_id: UUID, dish_name: "Garba", price_paid_xof: null, ambiances: ["calme"] });
    expect(isStructuredEmpty({ dish_id: null, dish_name: null, price_paid_xof: null, ambiances: [] })).toBe(true);
    expect(isStructuredEmpty({ ambiances: ["calme"] })).toBe(false);
  });
});

it("reconnaît un serveur sans la migration 0101", () => {
  expect(isMissingColumnError({ code: "PGRST204", message: "Could not find the 'dish_id' column of 'spawt_checkin' in the schema cache" })).toBe(true);
  expect(isMissingColumnError({ code: "42703", message: "column \"ambiances\" does not exist" })).toBe(true);
  expect(isMissingColumnError({ message: "column spawt_checkin.price_paid_xof does not exist" })).toBe(true);
  expect(isMissingColumnError({ code: "23514", message: "violates check constraint" })).toBe(false);
  expect(isMissingColumnError(null)).toBe(false);
});

it("dit le jour de la visite", () => {
  const now = new Date(2026, 11, 9, 20, 0);
  expect(visitDay(new Date(2026, 11, 9, 0, 5).toISOString(), now)).toEqual({ kind: "today" });
  expect(visitDay(new Date(2026, 11, 8, 23, 50).toISOString(), now)).toEqual({ kind: "yesterday" });
  expect(visitDay(new Date(2026, 11, 2, 12, 0).toISOString(), now)).toMatchObject({ kind: "date" });
  expect(visitDay("pas une date", now)).toBeNull();
});
