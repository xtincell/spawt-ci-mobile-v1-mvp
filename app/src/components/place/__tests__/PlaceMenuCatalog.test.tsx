import TestRenderer, { act } from "react-test-renderer";
import { Text } from "react-native";
import { ThemeProvider } from "../../../theme/ThemeProvider";
import { inMenuId, leChaMenuId, menuPreviews, placeDishes } from "../../../lib/place-menu-catalog";
import type { MenuItem } from "../../../lib/outings";
import { PlaceMenuCatalog } from "../PlaceMenuCatalog";
import { OutingActions } from "../../OutingActions";

const mockRows: MenuItem[] = [];
jest.mock("expo-router", () => ({ useLocalSearchParams: () => ({}), useRouter: () => ({}) }));
jest.mock("../../../lib/use-menu-items", () => ({ useMenuItems: () => ({ items: mockRows, failed: false, loading: false }) }));
jest.mock("../../OutingActions", () => ({ OutingActions: () => null }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string, values?: Record<string, string>) =>
  values ? Object.values(values).join(" ") : key }) }));

const live: MenuItem = { id: "published", place_id: leChaMenuId, name: "Tteokbokki", place_name: "Le Cha",
  price_xof: 5900, observed_on: "2026-11-27", photo_url: "https://site.test/plat.jpg", is_published: true,
  description: "La recette du jour.", menu_section: "Plats", source_label: "Carte de la maison" };
let tree: TestRenderer.ReactTestRenderer;
afterEach(() => { mockRows.length = 0; if (tree) act(() => tree.unmount()); });

it("formats the 71 recorded dishes, their families and choices, leaving local references read only", () => {
  const dishes = placeDishes(leChaMenuId, []);
  expect(dishes).toHaveLength(71);
  expect(new Set(dishes.map(d => d.family)).size).toBeGreaterThan(1);
  expect(dishes.some(d => d.choices.length)).toBe(true);
  expect(dishes.every(d => !d.published && d.observed === "2026-11-26")).toBe(true);
  expect(menuPreviews(dishes, leChaMenuId).map(d => d.name)).toEqual(["Tteokbokki", "Okonomiyaki Corn Dog", "Bubble Milk Tea"]);
  expect(placeDishes("another-place", [])).toHaveLength(0);
});

it("selects the published price, opens dish actions with the real ID, and keeps dates in menu information", async () => {
  mockRows.push(live);
  const onOpenMenu = jest.fn();
  await act(async () => { tree = TestRenderer.create(<ThemeProvider><PlaceMenuCatalog placeId={leChaMenuId} onOpenMenu={onOpenMenu} /></ThemeProvider>); });
  const button = (id: string) => tree.root.findAll(node => node.props.testID === id && typeof node.props.onPress === "function")[0]!;
  const copy = () => tree.root.findAllByType(Text).flatMap(node => typeof node.props.children === "string" ? [node.props.children] : []);
  const preview = copy();
  expect(tree.root.findAllByProps({ testID: "menu-search" })).toHaveLength(0);
  const title = preview.indexOf(live.name);
  const price = preview.findIndex(text => text.replace(/\s/g, "") === "5900");
  expect(title).toBeGreaterThanOrEqual(0);
  expect(price).toBeGreaterThan(title);
  // Sur le ticket, chaque ligne se limite à la photo, au nom et au prix.
  expect(preview).not.toContain(live.description!);
  expect(preview.join(" ")).not.toContain("27/11/2026");
  act(() => button("menu-information").props.onPress());
  expect(copy().join(" ")).toContain("27/11/2026");
  act(() => tree.root.findAll(node => typeof node.props.onPress === "function" && node.findAllByType(Text).some(text => text.props.children === "common.close"))[0]!.props.onPress());
  act(() => button("open-full-menu").props.onPress());
  expect(onOpenMenu).toHaveBeenCalledTimes(1);
  act(() => button("menu-dish-published").props.onPress());
  expect(copy()).toContain(live.description!);
  expect(tree.root.findByType(OutingActions).props.dish).toEqual(live);
});


it("keeps every documented IN’ section and attaches actions only to its public rows", () => {
  const base = placeDishes(inMenuId, []);
  expect(base).toHaveLength(162);
  expect([...new Set(base.map(dish => dish.family))]).toEqual(["Brunch", "À la carte", "Boissons"]);
  const benedict = base.find(dish => dish.name === "Eggs Benedict")!;
  const published = { ...live, id: benedict.key, place_id: inMenuId, name: benedict.name,
    menu_section: "", price_xof: 7500, observed_on: "2026-11-27" };
  const merged = placeDishes(inMenuId, [published, { ...published, id: "hidden", name: "Hidden", is_published: false }, live]);
  expect(merged).toHaveLength(base.length);
  expect(merged.filter(d => !!d.published)).toHaveLength(1);
  expect(merged.find(d => d.key === benedict.key)).toMatchObject({ section: "Œufs", family: "Brunch", price: 7500, published });
});

it("searches across families, preserves the previous tab and offers favorites on published items only", async () => {
  const croissant = placeDishes(inMenuId, []).find(dish => dish.name === "Croissant")!;
  mockRows.push({ ...live, place_id: inMenuId, id: croissant.key, name: croissant.name, menu_section: "" });
  const back = jest.fn();
  await act(async () => { tree = TestRenderer.create(<ThemeProvider><PlaceMenuCatalog placeId={inMenuId} placeName="IN’" onBackToPlace={back} /></ThemeProvider>); });
  expect(tree.root.findAll(node => node.props.testID === "menu-favorite-" + croissant.key).length).toBeGreaterThan(0);
  expect(new Set(tree.root.findAll(node => String(node.props.testID).startsWith("menu-favorite-")).map(node => node.props.testID)).size).toBe(1);
  const byId = (testID: string) => tree.root.findByProps({ testID });
  const drinks = tree.root.findAll(node => node.props.accessibilityRole === "tab" && typeof node.props.onPress === "function"
    && node.findAllByType(Text).some(text => text.props.children === "Boissons"))[0]!;
  act(() => drinks.props.onPress());
  expect(tree.root.findAllByType(Text).some(node => node.props.children === "Eau minérale naturelle")).toBe(true);
  expect(tree.root.findAll(node => node.props.testID === "menu-favorite-" + croissant.key)).toHaveLength(0);
  act(() => byId("menu-search").props.onChangeText("CROISSANT"));
  expect(byId("menu-favorite-" + croissant.key)).toBeTruthy();
  act(() => byId("menu-dish-" + croissant.key).props.onPress());
  expect(tree.root.findByType(OutingActions).props.dish.id).toEqual(croissant.key);
  act(() => byId("menu-dismiss").props.onPress());
  expect(byId("menu-search").props.value).toBe("CROISSANT");
  act(() => byId("menu-search-clear").props.onPress());
  expect(tree.root.findAllByType(Text).some(node => node.props.children === "Eau minérale naturelle")).toBe(true);
  expect(tree.root.findAllByProps({ testID: "menu-favorite-" + croissant.key })).toHaveLength(0);
  act(() => tree.root.findAll(node => typeof node.props.onPress === "function"
    && node.findAllByType(Text).some(text => text.props.children === "menu_detail.back_to_place"))[0]!.props.onPress());
  expect(back).toHaveBeenCalledTimes(1);
});

it("finds a local drink without accents, keeps local items read-only, and restores the menu after an empty result", async () => {
  const drink = placeDishes(inMenuId, []).find(d => d.name === "Eau minérale naturelle")!;
  await act(async () => { tree = TestRenderer.create(<ThemeProvider><PlaceMenuCatalog placeId={inMenuId} /></ThemeProvider>); });
  const byId = (testID: string) => tree.root.findByProps({ testID });
  act(() => byId("menu-search").props.onChangeText("minerale   EAU"));
  act(() => byId("menu-dish-" + drink.key).props.onPress());
  expect(tree.root.findAllByType(OutingActions)).toHaveLength(0);
  act(() => byId("menu-dismiss").props.onPress());
  act(() => byId("menu-search").props.onChangeText("plat jamais référencé"));
  expect(tree.root.findAllByType(Text).some(node => node.props.children === "menu_detail.no_results")).toBe(true);
  expect(tree.root.findAllByProps({ testID: "menu-dish-" + drink.key })).toHaveLength(0);
  act(() => byId("menu-search-clear").props.onPress());
  expect(tree.root.findAllByType(Text).some(node => node.props.children === "Eggs Benedict")).toBe(true);
});

it("matches variants from this place only and retains source information while filtering", async () => {
  mockRows.push({ ...live, place_id: "cafe", price_options: [{ label: "Épicé", price_xof: 6300 }] },
    { ...live, id: "other", name: "Épicé" }, { ...live, place_id: "cafe", name: "Épicé", id: "hidden", is_published: false });
  await act(async () => { tree = TestRenderer.create(<ThemeProvider><PlaceMenuCatalog placeId="cafe" /></ThemeProvider>); });
  const byId = (testID: string) => tree.root.findByProps({ testID });
  act(() => byId("menu-search").props.onChangeText("epice"));
  expect(byId("menu-dish-published")).toBeTruthy();
  expect(tree.root.findAllByProps({ testID: "menu-dish-other" })).toHaveLength(0);
  expect(tree.root.findAllByProps({ testID: "menu-dish-hidden" })).toHaveLength(0);
  act(() => byId("menu-information").props.onPress());
  expect(tree.root.findAllByType(Text).some(node => String(node.props.children).includes("27/11/2026"))).toBe(true);
});
