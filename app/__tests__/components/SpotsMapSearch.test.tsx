import TestRenderer, { act } from "react-test-renderer";
import SearchScreen from "../../app/search";
import { SearchBar } from "../../src/components/SearchBar";
import { FilterSheet } from "../../src/components/FilterSheet";
import { EMPTY_FILTERS } from "../../src/lib/search";
import { leChaMenuId, placeDishes } from "../../src/lib/place-menu-catalog";

const mockPush = jest.fn();
const mockRecent = jest.fn(async (_term: string) => undefined);
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: require("react-native").View }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("../../src/lib/storage", () => ({
  addRecentSearch: (term: string) => mockRecent(term), getRecentSearches: async () => [],
}));
jest.mock("../../src/lib/use-places", () => ({
  usePlaces: () => ({ places: [{
    id: "ef8f3289-a9ca-56f0-899c-f95f93ee9c75", name: "Le Chā", is_published: true, cuisine: ["asiatique"],
    price: { avg_ticket_xof: 11500 }, location: { neighborhood: "Zone 4", lat: 5.28, lng: -3.98 },
  }], loading: false, failed: false }),
}));
jest.mock("../../src/lib/use-spawter-position", () => ({
  useSpawterPosition: () => ({ source: "fallback", lat: 5.3364, lng: -4.0267 }),
}));
jest.mock("../../src/store/spawter-store", () => ({ useSpawterStore: () => null }));
jest.mock("../../src/store/outings-store", () => ({ useOutings: () => ({}) }));
jest.mock("../../src/store/feature-flags", () => ({ useFlag: () => false }));
jest.mock("../../src/components/DataLoadNotice", () => ({ DataLoadNotice: () => null }));
jest.mock("../../src/components/ListeCard", () => ({ ListeCard: () => null }));
jest.mock("../../src/components/MenuItemCard", () => ({ MenuItemCard: () => null }));
jest.mock("../../src/lib/use-menu-items", () => ({
  useMenuItems: () => ({ loading: false, failed: false, items: [] }), findMenuItems: () => [],
}));

it("passe de la recherche au plat local, au Wiki et à la carte avec ses critères", async () => {
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => { tree = TestRenderer.create(<SearchScreen />); });
  const press = (testID: string) => act(() => tree.root.findAll(n => n.props.testID === testID && n.props.onPress)[0]!.props.onPress());
  act(() => tree.root.findByType(SearchBar).props.onChange("tteok"));
  const dish = placeDishes(leChaMenuId, []).find(d => d.name === "Tteokbokki")!;
  const sheet = tree.root.findByType(FilterSheet);
  const filter = { ...EMPTY_FILTERS, budgetTiers: [2] };
  expect(sheet.props.resultsCount(filter)).toBe(1);
  expect(sheet.props.resultsCount({ ...filter, budgetTiers: [3] })).toBe(0);
  act(() => sheet.props.onApply(filter));
  press("catalog-dish-" + dish.key);
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/place/[id]", params: { id: leChaMenuId, tab: "menu", dish: dish.key } });
  press("search-open-wiki");
  expect(mockPush).toHaveBeenCalledWith("/saveurs");
  press("search-open-map");
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/(tabs)/carte", params: { q: "tteok", filters: JSON.stringify(filter) } });
  expect(mockRecent).toHaveBeenCalledWith("tteok");
  act(() => tree.unmount());
});
