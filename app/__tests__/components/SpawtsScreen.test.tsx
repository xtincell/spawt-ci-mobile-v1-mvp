import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { buildManualSpawt } from "../../src/lib/guet/guet-spawt-actions";
import type { MenuItem } from "../../src/lib/outings";
import type { SpawtCheckin } from "../../src/types/spawt";
import SpawtsScreen from "../../app/spawts";

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockPending = jest.fn();
const mockPhotos = jest.fn();
let mockMenu: MenuItem[];
let mockOwner: string | null;
let mockSocial: boolean;
let mockRows: SpawtCheckin[];

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, canGoBack: () => true, back: mockBack }),
  useFocusEffect: (fn: () => () => void) => jest.requireActual("react").useEffect(fn, [fn]),
}));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: jest.requireActual("react-native").View }));
jest.mock("../../src/lib/storage-photos", () => ({resolveReviewPhotoUrls: (...args: unknown[]) => mockPhotos(...args)}));
jest.mock("../../src/lib/use-menu-items", () => ({useMenuItems: () => ({items: mockMenu})}));
jest.mock("../../src/lib/use-places", () => ({
  usePlaces: () => ({ places: [{ id: "cha", name: "Le Chā" }], failed: false, loading: false }),
}));
jest.mock("../../src/store/spawter-store", () => ({
  useSpawterStore: (fn: (s: object) => unknown) => fn({ spawter: mockOwner ? { id: mockOwner } : null, spawts: mockRows }),
}));
jest.mock("../../src/store/feature-flags", () => ({ useFlag: () => mockSocial }));
jest.mock("../../src/lib/data-source", () => ({ isSupabaseConfigured: true }));
jest.mock("../../src/lib/offline-queue", () => ({ hasPendingMutation: (...args: unknown[]) => mockPending(...args) }));
jest.mock("../../src/components/DataLoadNotice", () => ({ DataLoadNotice: () => null }));

const row = (id: string, patch: Partial<SpawtCheckin> = {}): SpawtCheckin => ({
  ...buildManualSpawt("me", "cha", 0, 0), id,
  consumed_products: [{ id: null, name: "Thé", price: null, offMenu: true }], ...patch,
});
let screen: ReactTestRenderer;
const render = async () => { await act(async () => { screen = create(<SpawtsScreen />); }); };
const byId = (testID: string) => screen.root.findByProps({ testID });
const absent = (testID: string) => expect(screen.root.findAllByProps({ testID })).toHaveLength(0);

beforeEach(() => {
  mockSocial = true; mockOwner = "me"; mockRows = []; mockMenu = [];
  mockPhotos.mockReset().mockResolvedValue(new Map());
  mockPending.mockReset().mockResolvedValue(false);
  mockPush.mockClear();
});
afterEach(async () => {
  await act(async () => screen?.unmount());
  jest.useRealTimers();
});

it("écarte les visites d’un autre compte, passives, annulées, démo ou sans produit", async () => {
  mockRows = [
    row("a", { spawter_id: "other" }), row("b", { is_seed: true }), row("c", { is_cancelled: true }),
    row("d", { checked_in_at: null }), row("e", { check_in_type: "passive" }), row("f", { consumed_products: null }),
    row("g", { consumed_products: [] }), row("mine"),
  ];
  await render();
  for (const id of ["a", "b", "c", "d", "e", "f", "g"]) absent("spawt-row-" + id);
  expect(byId("journal-status-mine").props.children).toBe("tasting.noReview");
  expect(mockPending).toHaveBeenCalledTimes(1);
  mockOwner = null;
  await act(async () => { screen.update(<SpawtsScreen />); });
  absent("spawt-row-mine");
});

it("montre tous les produits de la dégustation privée et conserve son identifiant en reprise et en correction", async () => {
  const meal = row("meal");
  meal.consumed_products!.push({ id: null, name: "Corn dog", price: null, offMenu: true });
  mockRows = [meal]; mockPending.mockResolvedValue(true);
  await render();
  expect(JSON.stringify(screen.toJSON())).toContain("Thé · Corn dog");
  expect(byId("journal-status-meal").props.children).toBe("tasting.noReview · tasting.pending");
  byId("resume-review-meal").props.onPress();
  byId("edit-tasting-meal").props.onPress();
  byId("spawt-row-meal").props.onPress();
  expect(mockPush.mock.calls).toEqual([
    [{ pathname: "/review/[spawt_id]", params: { spawt_id: "meal", place_name: "Le Chā" } }],
    [{ pathname: "/degustation", params: { placeId: "cha", placeName: "Le Chā", resumeId: "meal" } }],
    [{ pathname: "/place/[id]", params: { id: "cha", ref: "direct" } }],
  ]);
});

it("l’avis hors ligne n’apparaît dans la Bande qu’après synchronisation", async () => {
  jest.useFakeTimers();
  mockRows = [row("review", { note_etoiles: 4 })];
  mockPending.mockResolvedValueOnce(true);
  await render();
  expect(byId("journal-status-review").props.children).toBe("review.queued_title");
  absent("read-review-review"); absent("resume-review-review"); absent("edit-tasting-review");
  await act(async () => { jest.advanceTimersByTime(5000); });
  expect(byId("journal-status-review").props.children).toBe("tasting.rated");
  byId("read-review-review").props.onPress();
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/bande/avis/[id]", params: { id: "review" } });
});

it("n’annonce pas une publication si la file est illisible", async () => {
  mockRows = [row("review", { note_etoiles: 4 })];
  mockPending.mockRejectedValue(new Error("offline_queue_invalid"));
  await render();
  expect(byId("journal-status-review").props.children).toBe("review.queued_title");
  absent("read-review-review");
});

it("une adresse retirée garde ses produits et le drapeau social éteint masque la lecture publique", async () => {
  mockRows = [row("old", { place_id: "gone" }), row("rated", { note_etoiles: 4 })];
  mockSocial = false;
  await render();
  expect(byId("spawt-row-old").props.disabled).toBe(true);
  expect(byId("journal-status-rated").props.children).toBe("tasting.rated");
  absent("read-review-rated");
});

it("propose la saisie d’une première visite et la carte sans inventer d’historique", async () => {
  await render();
  byId("catmark-carte");
  byId("journal-add").props.onPress();
  byId("journal-map").props.onPress();
  expect(mockPush.mock.calls).toEqual([["/(tabs)/spawter"],["/(tabs)/carte"]]);
  expect(mockPending).not.toHaveBeenCalled();
  expect(mockPhotos).not.toHaveBeenCalled();
});

it("affiche le produit publié du lieu avec son propre lien et conserve la sélection privée", async () => {
  const id = "1cc79c1f-b718-587c-aa8b-b564d8b77dbc";
  const tea: MenuItem = {id,name:"Thé",place_id:"cha",place_name:"Le Chā",price_xof:2500,
    photo_url:"https://example.invalid/tea.jpg",observed_on:"2026-12-18",is_published:true};
  mockRows = [row("meal", { consumed_products:[
    {id,name:tea.name,price:2500,offMenu:false},
    {id:null,name:"Café maison",price:null,offMenu:true},
  ] })];
  mockMenu = [{...tea,place_id:"ailleurs",photo_url:"https://example.invalid/foreign.jpg"},tea];
  await render();
  const html = JSON.stringify(screen.toJSON());
  expect(html).toContain(tea.photo_url);
  expect(html).not.toContain("foreign.jpg");
  expect(html).toContain("Café maison");
  byId("journal-product-meal-0").props.onPress();
  expect(mockPush).toHaveBeenCalledWith({pathname:"/place/[id]",params:{id:"cha",tab:"menu",dish:id}});
  expect(byId("journal-product-meal-1").props.disabled).toBe(true);
});

it("relie les photos de l’auteur après signature partielle sans déplacer les notes sur les autres produits", async () => {
  mockRows = [row("meal",{
    consumed_products:[{id:null,name:"Thé",price:null,offMenu:true},{id:null,name:"Café",price:null,offMenu:true}],
    review_products:[{id:null,name:"Thé",rating:4,photo_indexes:[0]},{id:null,name:"Café",rating:3,photo_indexes:[1]}],
    photos:["me/meal/0.jpg","me/meal/1.jpg","other/meal/2.jpg"],note_etoiles:4,note_service:4,note_cadre:5,
  })];
  mockPhotos.mockResolvedValue(new Map([["me/meal/1.jpg","https://example.invalid/coffee.jpg"]]));
  await render();
  expect(mockPhotos).toHaveBeenCalledWith(["me/meal/0.jpg","me/meal/1.jpg"]);
  const coffee = (n: ReturnType<typeof byId>) => n.props.source?.uri === "https://example.invalid/coffee.jpg";
  expect(byId("journal-product-meal-0").findAll(coffee)).toHaveLength(0);
  expect(byId("journal-product-meal-1").findAll(coffee).length).toBeGreaterThan(0);
  byId("visit-scores");
});
