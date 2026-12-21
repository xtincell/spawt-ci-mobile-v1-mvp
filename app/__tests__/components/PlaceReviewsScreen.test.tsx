import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Image, Text } from "react-native";
import type { MenuItem } from "../../src/lib/outings";
import type { PlaceReview } from "../../src/lib/data-source";
import PlaceReviewsScreen from "../../app/place/[id]/reviews";
const RN = require("react-native");

const mockBack = jest.fn(), mockReplace = jest.fn(), mockPush = jest.fn();
let mockHistory = true;
let mockSocial = true;
const mockReview: PlaceReview = {
  id: "visit", spawter_id: "alice", spawter_display_name: "Alice", spawter_avatar_url: null,
  note_etoiles: 4, note_globale: 3.8, note_cuisine: 4.5, note_cadre: 4, note_service: 3,
  review_products: [{ id: null, name: "Corn Dog", rating: 5, comment: "Croustillant" }, { id: null, name: "Thé", rating: 4 }],
  texte_avis: "Un avis complet. ".repeat(12), photos: [], created_at: "2026-12-19", is_seed: false,
};
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: mockBack, replace: mockReplace, push: mockPush, canGoBack: () => mockHistory }),
  useLocalSearchParams: () => ({ id: "place" }),
}));
jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: jest.requireActual("react-native").View }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (k: string, p?: { cuisine: string; price: string }) => p?.cuisine ?? (p?.price ? k + "-" + p.price : k) }) }));
let mockMenu: MenuItem[] = [];
let mockReviews = [mockReview];
jest.mock("../../src/lib/use-menu-items", () => ({ useMenuItems: () => ({ items: mockMenu }) }));
jest.mock("../../src/store/spawter-store", () => ({ useSpawterStore: (fn: (s: unknown) => unknown) => fn({ spawter: null }) }));
jest.mock("../../src/store/feature-flags", () => ({ useFlag: () => mockSocial }));
jest.mock("../../src/lib/data-source", () => ({
  isSupabaseConfigured: false, listReviewsForPlace: async () => mockReviews,
}));
let tree: ReactTestRenderer;
const renderedText = () => tree.root.findAllByType(Text).flatMap(n => n.props.children).join("");
beforeEach(() => { jest.clearAllMocks(); mockHistory = true; mockSocial = true; mockMenu = []; mockReviews = [mockReview]; });
afterEach(() => { act(() => tree.unmount()); jest.restoreAllMocks(); });
async function mount() { await act(async () => { tree = create(<PlaceReviewsScreen />); }); }
it("montre les deux goûts et ouvre le témoignage de la même visite, puis revient à la fiche", async () => {
  await mount();
  const output = renderedText();
  for (const value of ["Corn Dog", "Thé", "Croustillant", "4,5", "2026", "5/5", "4/5"]) expect(output).toContain(value);
  act(() => tree.root.findByProps({ testID: "open-review-visit" }).props.onPress());
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/bande/avis/[id]", params: { id: "visit" } });
  act(() => tree.root.findByProps({ accessibilityLabel: "place.back" }).props.onPress());
  expect(mockBack).toHaveBeenCalledTimes(1);
});
it("sans historique ni Bande, garde la lecture locale et le retour au bon lieu", async () => {
  mockHistory = false; mockSocial = false;
  await mount();
  expect(tree.root.findAllByProps({ testID: "open-review-visit" })).toHaveLength(0);
  expect(renderedText()).toContain("meute.read_more");
  act(() => tree.root.findByProps({ accessibilityLabel: "place.back" }).props.onPress());
  expect(mockReplace).toHaveBeenCalledWith({ pathname: "/place/[id]", params: { id: "place" } });
});
const menuItem: MenuItem = { id: "a", place_id: "place", name: "Corn Dog", is_published: true, place_name: "A", photo_url: "menu.jpg", price_xof: 3500, observed_on: "2026-10-05" };
it("présente le duo, les prix, les notes, la bonne photo de chaque produit et la note de visite unique", async () => {
  jest.spyOn(RN, "useWindowDimensions").mockReturnValue({width: 320, height: 700, fontScale: 1, scale: 1});
  mockMenu = [menuItem, { ...menuItem, id: "b", name: "Thé", price_xof: 500 }];
  mockReviews = [{...mockReview, photos: ["tea.jpg","visit.jpg","corn.jpg"], review_products: [
    { id:"a", name:"Corn Dog", rating:5, price_paid_xof:750, photo_indexes:[2], comment:"Croustillant" },
    { id:"b", name:"Thé", rating:4, photo_indexes:[0] },
  ]}];
  await mount();
  expect(tree.root.findByProps({testID:"review-duo"})).toBeTruthy();
  const products = [0,1].map(i => tree.root.findByProps({testID:"product-opinion-"+i}));
  expect(products.map(item => item.findAllByType(Image).map(i => i.props.source.uri))).toEqual([["corn.jpg"],["tea.jpg"]]);
  expect(tree.root.findAllByType(Image).filter(i => i.props.source.uri === "visit.jpg")).toHaveLength(1);
  expect(products.map(item => item.findAllByType(Text).flatMap(n => n.props.children).join(""))).toEqual([
    expect.stringContaining("outings.price-750"), expect.stringContaining("betaAvis.dish_menu_price-500"),
  ]);
  expect(renderedText().match(/4,5/g)).toHaveLength(1);
  act(() => tree.root.findByProps({testID:"opinion-dish-1"}).props.onPress());
  expect(mockPush).toHaveBeenCalledWith({pathname:"/place/[id]",params:{id:"place",tab:"menu",dish:"b"}});
});
it("passe en lignes pour un commentaire long et ignore tous les produits de menu sans identité exacte", async () => {
  jest.spyOn(RN, "useWindowDimensions").mockReturnValue({width: 393, height: 840, fontScale: 1, scale: 1});
  const comment = "Une belle découverte. ".repeat(12).trim();
  mockMenu = [{...menuItem,place_id:"another"}, {...menuItem,is_published:false}, {...menuItem,name:"Ancien nom"}];
  mockReviews = [{...mockReview, review_products: [
    { id:"a", name:"Corn Dog", rating:5, comment }, { id:null, name:"Thé", rating:4 },
  ]}];
  await mount();
  expect(tree.root.findByProps({testID:"review-lines"})).toBeTruthy();
  expect(renderedText()).toContain(comment);
  expect(renderedText()).not.toContain("dish_menu_price");
  expect(tree.root.findAllByProps({testID:"opinion-dish-0"})).toHaveLength(0);
  expect(tree.root.findAllByType(Image).filter(n => n.props.source.uri)).toHaveLength(0);
});

it("une photo expirée laisse la place au visuel de la carte, puis à une illustration identifiée", async () => {
  mockMenu = [{ ...menuItem, name: "Cheeseburger" }];
  mockReviews = [{ ...mockReview, photos: ["visitor.jpg"], review_products: [
    { id: "a", name: "Cheeseburger", rating: 4, photo_indexes: [0] },
  ] }];
  await mount();
  const picture = () => tree.root.findByProps({ testID: "product-opinion-0" }).findByType(Image);
  expect(picture().props.source.uri).toBe("visitor.jpg");
  act(() => picture().props.onError());
  expect(picture().props.source.uri).toBe("menu.jpg");
  expect(renderedText()).not.toContain("dico.illustration");
  act(() => picture().props.onError());
  expect(renderedText()).toContain("dico.illustration");
  expect(renderedText()).toContain("Cheeseburger");
});
it("une image liée à plusieurs plats reste à la visite et la note absente n’est jamais inventée", async () => {
  mockMenu = [];
  mockReviews = [{ ...mockReview, photos: ["shared.jpg"], note_service: null, review_products: [
    { id: null, name: "Frites", rating: 4, photo_indexes: [0] },
    { id: null, name: "Poulet", rating: 3, photo_indexes: [0] },
  ] }];
  await mount();
  for (const i of [0, 1]) {
    expect(tree.root.findByProps({ testID: "product-opinion-" + i }).findAllByType(Image)).toHaveLength(0);
  }
  expect(tree.root.findAllByType(Image).filter(p => p.props.source.uri === "shared.jpg")).toHaveLength(1);
  expect(renderedText()).not.toContain("betaSocial.service");
  expect(renderedText()).toContain("betaSocial.cadre");
});
