import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { Image } from "react-native";
import type { MenuItem } from "../../src/lib/outings";
import { homeProducts } from "../../src/lib/home-products";
import { SEED_PLACES } from "../../src/data/seed/places";
import { HomePlaceCard } from "../../src/components/HomePlaceCard";
import { ThemeProvider } from "../../src/theme/ThemeProvider";

const mockPush = jest.fn();
const mockPerform = jest.fn();
const mockOutings = { owner: "me", pendingPlaces: {}, snapshot: { items: [], dishes: [] }, perform: mockPerform };
const mockSpawter = { spawter: { id: "me" }, savedPlaceIds: new Set<string>() };
jest.mock("../../src/store/spawter-store", () => ({ useSpawterStore: (select: (s: typeof mockSpawter) => unknown) => select(mockSpawter) }));
jest.mock("../../src/store/outings-store", () => ({ useOutingsStore: (select: (s: typeof mockOutings) => unknown) => select(mockOutings) }));
jest.mock("../../src/store/feature-flags", () => ({ useFlag: (key: string) => key === "beta-social" }));
jest.mock("../../src/lib/moka-says", () => ({ mokaSays: jest.fn() }));
jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("../../src/components/place/PlaceMacaron", () => ({ PlaceMacaron: () => null, MacaronHeart: () => null }));
jest.mock("../../src/lib/data-source", () => ({ isSupabaseConfigured: false, listReviewsForPlace: async () => [] }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string, opts?: { price: string }) => opts?.price ?? key }) }));

const place = SEED_PLACES[0]!;
const item = { place, adn: place.adn, raw_score: 0.7, match_score: 75, distance_km: 1 };
const dish: MenuItem = {
  id: "a", place_id: place.id, name: "Bao", place_name: place.name, photo_url: "https://test.invalid/bao",
  observed_on: "2026-11-26", is_published: true, price_xof: 2500,
};
const drink = { ...dish, id: "b", name: "Thé", photo_url: "https://test.invalid/tea", price_xof: 1800 };
const review = {
  id: "x", place_id: place.id, dish_id: "a", display_name: "Awa", avatar_url: null, texte_avis: "Super bao !", is_seed: false,
};

it("ne cite jamais un autre lieu, un autre produit, une démo ou une contribution anonyme", () => {
  const rows = homeProducts(place.id, [dish, { ...drink, is_published: false }, { ...drink, id: "c", photo_url: null }], [
    { ...review, place_id: "elsewhere" }, { ...review, dish_id: null }, { ...review, dish_id: drink.id },
    { ...review, is_seed: true }, { ...review, display_name: " " }, { ...review, texte_avis: null },
  ]);
  expect(rows).toHaveLength(1);
  expect(rows[0]?.quote).toBeUndefined();
});

it("sur téléphone court, la photo laisse place au prix, à l’enseigne et aux quatre accès avant le commentaire", async () => {
  const { Dimensions } = jest.requireActual("react-native") as typeof import("react-native");
  const size = jest.spyOn(Dimensions, "get").mockReturnValue({width:360,height:640,scale:2,fontScale:1});
  let tree!: ReactTestRenderer;
  try {
    await act(async () => {
      tree = TestRenderer.create(<ThemeProvider><HomePlaceCard edition item={item} index={0} width={316} hasGps={false}
        onPress={jest.fn()} onOpenReviews={jest.fn()} placement="photo" photoHeight={104}
        products={homeProducts(place.id,[dish,drink],[review])}/></ThemeProvider>);
    });
    const summary = tree.root.findByProps({testID:"home-card-summary-"+place.id});
    const main = tree.root.findByProps({testID:"home-place-card-"+place.id});
    const feedback = tree.root.findByProps({testID:"home-feedback-"+place.id});
    expect(main.findAllByProps({testID:"home-quote-x"})).toHaveLength(0);
    expect(feedback.findAllByProps({testID:"home-quote-x"}).length).toBeGreaterThan(0);
    expect(tree.root.findByProps({testID:"home-cover-frame-"+place.id}).props.style.height).toBe(104);
    for (const id of ["home-product-a","home-card-name","repere-reviews","repere-budget","repere-hours","repere-trip"]) {
      expect(summary.findAllByProps({testID:id}).length).toBeGreaterThan(0);
    }
    const out = JSON.stringify(tree.toJSON());
    expect(out).toContain("2 500");
    expect(out.indexOf("home-quote-x")).toBeGreaterThan(out.indexOf("repere-trip"));
  } finally {
    act(() => tree?.unmount());
    size.mockRestore();
  }
});

it("suit la photo choisie jusqu’à l’avis, au favori et à la fiche, puis écarte une photo cassée", async () => {
  const open = jest.fn();
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(<ThemeProvider><HomePlaceCard item={item} index={0} width={340} hasGps={false}
      onPress={jest.fn()} onOpenReviews={jest.fn()} placement="photo" buttonOnly
      onOpenProduct={open} products={homeProducts(place.id, [dish, drink], [review])} /></ThemeProvider>);
  });
  const press = (id: string) => tree.root.findAll(n => n.props.testID === id && typeof n.props.onPress === "function")[0]!.props.onPress();
  const out = () => JSON.stringify(tree.toJSON());
  expect(out()).toContain("Super bao");
  expect(out()).toContain("Awa");
  expect(out()).toContain("2 500");
  act(() => press("home-quote-x"));
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/bande/avis/[id]", params: { id: "x" } });
  act(() => press("home-product-next-" + place.id));
  expect(out()).not.toContain("Super bao");
  expect(out()).toContain("1 800");
  act(() => press("home-card-photo-" + place.id));
  expect(open).toHaveBeenCalledWith(drink.id);
  await act(async () => { press("save-intent-" + place.id); });
  expect(mockPerform).toHaveBeenCalledWith("save", { menu_item_id: drink.id }, drink);
  act(() => tree.root.findAllByType(Image).find(n => n.props.source.uri === drink.photo_url)!.props.onError());
  expect(out()).toContain("Super bao");
  act(() => press("home-card-open-" + place.id));
  expect(open).toHaveBeenLastCalledWith(dish.id);
  act(() => tree.unmount());
});
