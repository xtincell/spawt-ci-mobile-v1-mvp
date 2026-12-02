import type { MenuItem } from "../outings";
import { findCatalogDishes, inMenuId, leChaMenuId, placeDishes } from "../place-menu-catalog";

// Depuis le 02/12/2026, la fiche n'a plus de champ « Chercher dans le menu » : la recherche générale
// doit trouver les plats des menus relevés sur place, même quand ils ne sont pas publiés en base.
describe("recherche générale : plats des menus relevés sur place", () => {
  it("trouve un plat de Le Chā sans accent ni majuscule, et rien pour une recherche vide", () => {
    const found = findCatalogDishes([], "tteok");
    expect(found.some(({ placeId, dish }) => placeId === leChaMenuId && dish.name === "Tteokbokki")).toBe(true);
    expect(findCatalogDishes([], "  ")).toEqual([]);
    expect(findCatalogDishes([], "eau minerale").some(({ placeId }) => placeId === inMenuId)).toBe(true);
  });

  it("respecte les filtres de la recherche (lieux retenus)", () => {
    expect(findCatalogDishes([], "tteok", id => id !== leChaMenuId)).toEqual([]);
  });

  it("laisse aux lignes de la base les plats déjà publiés, pour ne pas les montrer deux fois", () => {
    const benedict = placeDishes(inMenuId, []).find(dish => dish.name === "Eggs Benedict")!;
    const published: MenuItem = {
      id: benedict.key, name: benedict.name, place_id: inMenuId, place_name: "IN’", menu_section: "",
      price_xof: 7500, is_published: true, photo_url: null, observed_on: "2026-11-27",
    };
    expect(findCatalogDishes([], "benedict").some(({ dish }) => dish.key === benedict.key)).toBe(true);
    expect(findCatalogDishes([published], "benedict").some(({ dish }) => dish.key === benedict.key)).toBe(false);
  });
});
