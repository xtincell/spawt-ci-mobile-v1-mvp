// Bêta 1, fiche fraîche : la fiche avec le drapeau `beta-fiche-fraiche` allumé, puis éteint.
// Éteint (app du Play Store, scope prod), « Le lieu » et « Horaires » restent ceux de la 63.

import type { ReactNode } from "react";
import TestRenderer from "react-test-renderer";
import type { PlaceWithAdn } from "../../src/lib/data-source";

jest.mock("react-native-safe-area-context", () => {
  const ReactMock = jest.requireActual("react") as typeof import("react");
  const RNMock = jest.requireActual("react-native") as typeof import("react-native");
  return {
    SafeAreaView: ({ children }: { children: ReactNode }) => ReactMock.createElement(RNMock.View, null, children),
    SafeAreaProvider: ({ children }: { children: ReactNode }) => ReactMock.createElement(RNMock.View, null, children),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), push: mockPush, replace: jest.fn(), canGoBack: () => true, navigate: jest.fn() }),
  useLocalSearchParams: () => ({ id: "11111111-1111-4111-8111-111111111111" }),
}));
jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("../../src/lib/use-spawter-position", () => ({ useSpawterPosition: () => ({ lat: 5.35, lng: -4.0, source: "fallback" }) }));
let mockPlace: PlaceWithAdn | null = null;
jest.mock("../../src/lib/data-source", () => ({
  isSupabaseConfigured: false,
  dataSourceMode: "fallback",
  getPlace: jest.fn(() => Promise.resolve(mockPlace)),
  listPlacePhotosFromSpawts: jest.fn(() => Promise.resolve([] as string[])),
  listEditorialReviews: jest.fn(() => Promise.resolve([])),
  listReviewsForPlace: jest.fn(() => Promise.resolve([])),
  listFeaturedReviewsForPlace: jest.fn(() => Promise.resolve([])),
  countReviewsForPlace: jest.fn(() => Promise.resolve(0)),
  giveCoupDeCoeur: jest.fn(() => Promise.resolve(null)),
  countCoupsDeCoeurThisMonth: jest.fn(() => Promise.resolve(0)),
  listPlaceEvents: jest.fn(() => Promise.resolve([])),
  listPlacePromotions: jest.fn(() => Promise.resolve([])),
}));
const mockStoreState = { spawter: null, palais: null, spawts: [] as unknown[], savedPlaceIds: new Set<string>(), registerSpawt: jest.fn(), toggleSaved: jest.fn(() => Promise.resolve(true)) };
jest.mock("../../src/store/spawter-store", () => ({
  useSpawterStore: (selector: (s: typeof mockStoreState) => unknown) => selector(mockStoreState),
}));
let mockFiche = true;
jest.mock("../../src/store/feature-flags", () => {
  const ReactMock = jest.requireActual("react") as typeof import("react");
  return {
    // Un vrai hook, comme dans PlaceDetailScreen.test : un appel conditionnel ferait échouer le rendu.
    useFlag: (code: string) => ReactMock.useState(code === "beta-fiche-fraiche" ? mockFiche : false)[0],
    useFeatureFlagsStore: { getState: () => ({ hydrate: jest.fn() }) },
  };
});
jest.mock("../../src/lib/guet", () => ({ buildManualSpawt: jest.fn(() => ({ id: "spawt-1" })) }));

import PlaceDetailScreen from "../../app/place/[id]/index";

function placeWithPhone(): PlaceWithAdn {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Chez Test",
    cuisine: [],
    location: { lat: 5.36, lng: -3.99, descriptive_address: "Rue des Jardins", neighborhood: "Cocody", city: "Abidjan" },
    price: { tier: 1, avg_ticket_xof: null },
    hours: { mon: [], tue: [{ open: "12:00", close: "22:00" }], wed: [{ open: "12:00", close: "22:00" }], thu: [{ open: "12:00", close: "22:00" }],
      fri: [{ open: "12:00", close: "23:00" }], sat: [{ open: "12:00", close: "23:00" }], sun: [{ open: "12:00", close: "22:00" }] },
    phone: "+225 27 22 00 00 00",
    whatsapp: null,
    cover_photo_url: null,
    gallery_urls: [],
    menu_urls: [],
    signals: [],
    is_published: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    adn: { place_id: "11111111-1111-4111-8111-111111111111", axe_local_international: 0, axe_informel_etabli: 0, axe_budget_premium: 0,
      axe_populaire_prive: 0, axe_decontracte_habille: 0, confidence_score: 0, total_reviews: 0, sample_size: 0, adn_revealed: false,
      weighted_rating: 0, updated_at: "2026-01-01T00:00:00Z" },
    rating_display: 0,
    total_spawts: 0,
  } as unknown as PlaceWithAdn;
}

let renderer: TestRenderer.ReactTestRenderer;
async function open() {
  mockPlace = placeWithPhone();
  await TestRenderer.act(async () => { renderer = TestRenderer.create(<PlaceDetailScreen />); });
  await TestRenderer.act(async () => { await Promise.resolve(); });
}
const has = (testID: string) => renderer.root.findAll((n) => typeof n.type === "string" && n.props.testID === testID).length > 0;
const tap = (testID: string) => TestRenderer.act(async () => {
  renderer.root.findAll((n) => n.props.testID === testID && typeof n.props.onPress === "function")[0]!.props.onPress();
  await Promise.resolve();
});

beforeEach(() => { jest.clearAllMocks(); });
afterEach(() => TestRenderer.act(() => renderer.unmount()));

it("drapeau éteint : « Le lieu » et « Horaires » de la 63, rien de la bêta", async () => {
  mockFiche = false;
  await open();
  for (const id of ["place-lieu-card", "place-directions", "place-all-practical", "place-hours-card"]) expect(has(id)).toBe(true);
  for (const id of ["fiche-lieu", "fiche-itineraire", "fiche-horaires", "fiche-appeler"]) expect(has(id)).toBe(false);
  await tap("place-tab-infos");
  expect(renderer.root.findAll((n) => typeof n.type === "string" && n.props.testID === "place-week-toggle")[0]!.props.accessibilityState).toEqual({ expanded: false });
});

it("drapeau allumé : « Le lieu » de la fiche fraîche, et la semaine dépliée dans Infos", async () => {
  mockFiche = true;
  await open();
  for (const id of ["fiche-lieu", "fiche-lieu-card", "fiche-itineraire", "fiche-appeler", "fiche-horaires"]) expect(has(id)).toBe(true);
  for (const id of ["place-lieu-card", "place-directions", "place-all-practical", "place-hours-card", "fiche-whatsapp"]) expect(has(id)).toBe(false);
  // Le macaron et son cœur ne bougent pas : ce sont ceux de la 63.
  expect(has("place-macaron")).toBe(true);
  await tap("fiche-itineraire");
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/(tabs)/carte", params: { lieu: "11111111-1111-4111-8111-111111111111", mode: "itineraire" } });
  await tap("fiche-horaires");
  expect(renderer.root.findAll((n) => typeof n.type === "string" && n.props.testID === "place-week-toggle")[0]!.props.accessibilityState).toEqual({ expanded: true });
});
