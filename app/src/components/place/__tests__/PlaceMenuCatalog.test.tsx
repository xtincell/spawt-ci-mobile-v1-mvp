import TestRenderer, { act } from "react-test-renderer";
import { Image, Text } from "react-native";
import { ThemeProvider } from "../../../theme/ThemeProvider";
import { inMenuId, leChaMenuId, menuPreviews, placeDishes } from "../../../lib/place-menu-catalog";
import type { MenuItem } from "../../../lib/outings";
import { PlaceMenuCatalog } from "../PlaceMenuCatalog";
import { PlaceMenuTab } from "../PlaceMenuTab";
import { resolveMenuUrls } from "../../../lib/place-contributions";
import { OutingActions } from "../../OutingActions";

const mockRows: MenuItem[] = [];
jest.mock("expo-router", () => ({ useLocalSearchParams: () => ({}), useRouter: () => ({}) }));
jest.mock("../../../lib/use-menu-items", () => ({ useMenuItems: () => ({ items: mockRows, failed: false, loading: false }) }));
jest.mock("../../OutingActions", () => ({ OutingActions: () => null }));
jest.mock("../../../lib/place-contributions", () => ({ resolveMenuUrls: jest.fn() }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string, values?: Record<string, string>) =>
  values ? Object.values(values).join(" ") : key }) }));

const live: MenuItem = { id: "published", place_id: leChaMenuId, name: "Tteokbokki", place_name: "Le Cha",
  price_xof: 5900, observed_on: "2026-11-27", photo_url: "https://site.test/plat.jpg", is_published: true,
  description: "La recette du jour.", menu_section: "Plats", source_label: "Carte de la maison" };
let tree: TestRenderer.ReactTestRenderer;
afterEach(() => { mockRows.length = 0; if (tree) act(() => tree.unmount()); });

it("ouvre depuis l’aperçu un menu uniquement photographié, sans afficher l’état vide", async () => {
  const placeId = "cafe";
  const urls = ["https://site.test/menu.jpg"];
  const open = jest.fn();
  await act(async () => {
    tree = TestRenderer.create(<ThemeProvider><PlaceMenuTab placeId={placeId} urls={urls} onOpenMenu={open} /></ThemeProvider>);
  });
  const images = () => tree.root.findAllByType(Image).map(node => node.props.source.uri);
  const empty = () => tree.root.findAllByType(Text).some(node => node.props.children === "place.menu_empty_title");
  expect(empty()).toBe(false);
  expect(images()).not.toContain(urls[0]);
  act(() => tree.root.findByProps({ testID: "open-photo-menu" }).props.onPress());
  expect(open).toHaveBeenCalledTimes(1);
  await act(async () => {
    tree.update(<ThemeProvider><PlaceMenuTab placeId={placeId} urls={urls} /></ThemeProvider>);
  });
  expect(images()).toContain(urls[0]);
  expect(empty()).toBe(false);
  await act(async () => {
    tree.update(<ThemeProvider><PlaceMenuTab placeId={placeId} urls={["", "storage://invalid"]} /></ThemeProvider>);
  });
  expect(empty()).toBe(true);
});

it("conserve les plats et charge aussi les photos privées dans l’onglet Menu", async () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const urls = [`storage://place-contributions/${id}/${id}/0.jpg`];
  mockRows.push({ ...live, place_id: id });
  jest.mocked(resolveMenuUrls).mockResolvedValueOnce(["https://site.test/signed.jpg"]);
  await act(async () => {
    tree = TestRenderer.create(<ThemeProvider><PlaceMenuTab placeId={id} urls={urls} /></ThemeProvider>);
  });
  expect(resolveMenuUrls).toHaveBeenCalledWith(urls);
  expect(tree.root.findByProps({ testID: "menu-dish-published" })).toBeTruthy();
  expect(tree.root.findAllByType(Image).some(node => node.props.source.uri === "https://site.test/signed.jpg")).toBe(true);
});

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
  const title = preview.indexOf(live.name);
  const price = preview.indexOf((5900).toLocaleString("fr-FR"));
  expect(price).toBeGreaterThan(title);
  expect(preview.indexOf(live.description!)).toBeGreaterThan(price);
  expect(preview.join(" ")).not.toContain("27/11/2026");
  act(() => button("menu-information").props.onPress());
  expect(copy().join(" ")).toContain("27/11/2026");
  act(() => tree.root.findAll(node => typeof node.props.onPress === "function" && node.findAllByType(Text).some(text => text.props.children === "common.close"))[0]!.props.onPress());
  act(() => button("open-full-menu").props.onPress());
  expect(onOpenMenu).toHaveBeenCalledTimes(1);
  act(() => button("menu-dish-published").props.onPress());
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

it("shows drinks through their family tab, without a menu search field, and offers direct favorites on published items only", async () => {
  const croissant = placeDishes(inMenuId, []).find(dish => dish.name === "Croissant")!;
  mockRows.push({ ...live, place_id: inMenuId, id: croissant.key, name: croissant.name, menu_section: "" });
  const back = jest.fn();
  await act(async () => { tree = TestRenderer.create(<ThemeProvider><PlaceMenuCatalog placeId={inMenuId} placeName="IN’" onBackToPlace={back} /></ThemeProvider>); });
  expect(tree.root.findAll(node => node.props.testID === "menu-favorite-" + croissant.key).length).toBeGreaterThan(0);
  expect(new Set(tree.root.findAll(node => String(node.props.testID).startsWith("menu-favorite-")).map(node => node.props.testID)).size).toBe(1);
  // Une seule recherche, dans le bandeau de la fiche (02/12/2026) : le menu n'a plus son propre champ.
  expect(tree.root.findAll(node => typeof node.props.onChangeText === "function")).toHaveLength(0);
  const drinks = tree.root.findAll(node => node.props.accessibilityRole === "tab" && typeof node.props.onPress === "function"
    && node.findAllByType(Text).some(text => text.props.children === "Boissons"))[0]!;
  act(() => drinks.props.onPress());
  expect(tree.root.findAllByType(Text).some(node => node.props.children === "Eau minérale naturelle")).toBe(true);
  expect(tree.root.findAll(node => node.props.testID === "menu-favorite-" + croissant.key)).toHaveLength(0);
});
