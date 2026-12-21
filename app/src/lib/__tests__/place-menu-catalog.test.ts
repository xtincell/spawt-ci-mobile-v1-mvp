import { findCatalogDishes, inMenuId, leChaMenuId, menuPreviews, placeDishes } from "../place-menu-catalog";
import type { MenuItem } from "../outings";

const removed: MenuItem = {
  id: "retired", name: "Ancienne recette", price_xof: null, photo_url: null,
  is_published: false, place_id: leChaMenuId, place_name: "Le Chā", observed_on: "2026-12-19",
};
const tea = placeDishes(leChaMenuId, []).find(d => d.name === "Bubble Milk Tea")!;
it.each([
  { id: tea.key },
  { name: "  BUBBLE   Mîlk Tea  " },
  { aliases: ["ancienne boisson", tea.key] },
  { aliases: [tea.name] },
])("un retrait explicite vaut dans le menu, la recherche et les aperçus %j", match => {
  const rows = [{ ...removed, ...match }];
  const menu = placeDishes(leChaMenuId, rows);
  expect(menu.find(d => d.key === tea.key)).toBeUndefined();
  expect(menuPreviews(menu, leChaMenuId).find(d => d.key === tea.key)).toBeUndefined();
  expect(findCatalogDishes(rows, "bubble").find(r => r.dish.key === tea.key)).toBeUndefined();
});
it("un autre établissement et une réponse sans retrait laissent intact le relevé local", () => {
  const foreign = { ...removed, place_id: inMenuId, name: tea.name, id: tea.key };
  expect(placeDishes(leChaMenuId, [foreign])).toEqual(placeDishes(leChaMenuId, []));
  expect(placeDishes(leChaMenuId, [])).toContainEqual(tea);
});
it("retirer une référence précise ne retire pas son homonyme d’une autre section", () => {
  const dishes = placeDishes(inMenuId, []);
  const burger = dishes.filter(d => d.name === "Burger de veau");
  expect(burger).toHaveLength(2);
  const menu = placeDishes(inMenuId, [{ ...removed, place_id: inMenuId, id: burger[0]!.key, name: burger[0]!.name }]);
  expect(menu.filter(d => d.name === burger[0]!.name)).toEqual([burger[1]]);
});
it("une correction publiée reste disponible, même si un homonyme a été retiré", () => {
  const fresh = { ...removed, id: "new", name: tea.name, is_published: true, price_xof: 2900 };
  const retired = { ...removed, name: tea.name };
  const matches = placeDishes(leChaMenuId, [retired, fresh]).filter(d => d.name === tea.name);
  expect(matches).toHaveLength(1);
  expect(matches[0]).toMatchObject({ key: fresh.id, price: 2900, published: fresh });
});
it("une dépublication au brunch n’efface pas l’autre menu du même établissement", () => {
  const rows = [{ ...removed, place_id: inMenuId, name: "Burger de veau", menu_label: "Brunch" }];
  const matches = placeDishes(inMenuId, rows).filter(d => d.name === "Burger de veau");
  expect(matches.map(d => d.family)).toEqual(["À la carte"]);
});
