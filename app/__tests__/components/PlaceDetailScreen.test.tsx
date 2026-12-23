// R22 (build 8) — régression : TOUTES les fiches lieu crashaient à l'ouverture.
// Cause racine : `useFlag("place-avg-price")` (ajouté build 7, Q4) était appelé
// APRÈS les early returns loading/not-found → premier render (loading) sans le
// hook, second render (place chargée) avec → violation rules-of-hooks
// (« Rendered more hooks than during the previous render ») → crash React.
//
// Ce test rend l'écran à travers la transition loading → loaded (le chemin qui
// déclenchait le crash) avec une place SANS DONNÉES (inventaire quasi vide) et
// vérifie qu'il ne throw pas et rend un contenu.

import { type ReactNode } from "react";
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore — react-test-renderer ships JS only
import TestRenderer from "react-test-renderer";

import type { PlaceWithAdn } from "../../src/lib/data-source";
import type { MenuItem } from "../../src/lib/outings";

const mockInsets = { top: 0, bottom: 0, left: 0, right: 0 };
jest.mock("react-native-safe-area-context", () => {
  const ReactMock = jest.requireActual("react") as typeof import("react");
  const RNMock = jest.requireActual("react-native") as typeof import("react-native");
  return {
    SafeAreaView: ({ children }: { children: ReactNode }) =>
      ReactMock.createElement(RNMock.View, null, children),
    SafeAreaProvider: ({ children }: { children: ReactNode }) =>
      ReactMock.createElement(RNMock.View, null, children),
    useSafeAreaInsets: () => mockInsets,
  };
});

const mockTranslate = jest.fn((key: string) => key);
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: mockTranslate }),
}));

const mockBack = jest.fn();
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn(() => true);
let mockDishId: string | undefined;
let mockMenu: MenuItem[] = [];
jest.mock("../../src/lib/use-menu-items", () => ({
  useMenuItems: () => ({ items: mockMenu, loading: false, failed: false, reload: jest.fn() }),
}));
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: mockBack, push: mockPush, replace: mockReplace, canGoBack: mockCanGoBack }),
  useLocalSearchParams: () => ({ id: "11111111-1111-4111-8111-111111111111", dishId: mockDishId }),
}));

jest.mock("../../src/lib/analytics", () => ({
  track: jest.fn(),
}));

jest.mock("../../src/lib/use-spawter-position", () => ({
  useSpawterPosition: () => ({ lat: 5.35, lng: -4.0, source: "fallback" }),
}));

// getPlace résout APRÈS le premier render → on traverse la transition
// loading → loaded, exactement le chemin du crash R22.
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
  // Événements & promos (0049/0050) — le useFlag mocké ci-dessous renvoie
  // true, la section « En ce moment » fetch donc : vide = fiche inchangée.
  listPlaceEvents: jest.fn(() => Promise.resolve([])),
  listPlacePromotions: jest.fn(() => Promise.resolve([])),
}));

// Store spawter minimal — pas de spawter (pré-onboarding OK sur une fiche
// deep-linkée), aucun spawt, aucun favori.
const mockStoreState = {
  spawter: null,
  palais: null,
  spawts: [] as unknown[],
  savedPlaceIds: new Set<string>(),
  registerSpawt: jest.fn(),
  toggleSaved: jest.fn(() => Promise.resolve(true)),
};
jest.mock("../../src/store/spawter-store", () => ({
  useSpawterStore: (selector: (s: typeof mockStoreState) => unknown) =>
    selector(mockStoreState),
}));

// IMPORTANT — `useFlag` reste un VRAI hook (useState) : si l'écran le rappelle
// conditionnellement (le bug R22), React throw « Rendered more hooks… » et ce
// test échoue. Ne pas le remplacer par une fonction plate.
jest.mock("../../src/store/feature-flags", () => {
  const ReactMock = jest.requireActual("react") as typeof import("react");
  return {
    useFlag: (_code: string) => {
      const [v] = ReactMock.useState(true);
      return v;
    },
    useFeatureFlagsStore: { getState: () => ({ hydrate: jest.fn() }) },
  };
});

// guet importe AsyncStorage + expo-location (bridges natifs absents en Jest).
jest.mock("../../src/lib/guet", () => ({
  buildManualSpawt: jest.fn(() => ({ id: "spawt-1" })),
}));

import PlaceDetailScreen from "../../app/place/[id]/index";

/** Place « inventaire vide » : aucune photo, aucun menu, aucun avis, ADN neutre. */
function emptyDataPlace(): PlaceWithAdn {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Chez Test",
    cuisine: [],
    location: {
      lat: 5.36,
      lng: -3.99,
      descriptive_address: "",
      neighborhood: "",
      city: "Abidjan",
    },
    price: { tier: 1, avg_ticket_xof: null },
    hours: {},
    phone: null,
    whatsapp: null,
    cover_photo_url: null,
    gallery_urls: [],
    menu_urls: [],
    signals: [],
    is_published: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    adn: {
      place_id: "11111111-1111-4111-8111-111111111111",
      axe_local_international: 0,
      axe_informel_etabli: 0,
      axe_budget_premium: 0,
      axe_populaire_prive: 0,
      axe_decontracte_habille: 0,
      confidence_score: 0,
      total_reviews: 0,
      weighted_rating: 0,
      updated_at: "2026-01-01T00:00:00Z",
    },
    rating_display: 0,
    total_spawts: 0,
  } as unknown as PlaceWithAdn;
}

async function flushMicrotasks(): Promise<void> {
  await TestRenderer.act(async () => {
    await Promise.resolve();
  });
}

describe("PlaceDetailScreen — R22 (fiche lieu sans données ne crash pas)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCanGoBack.mockReturnValue(true);
  });

  it("rend la fiche à travers loading → loaded sans throw (place vide)", async () => {
    mockPlace = emptyDataPlace();
    let renderer!: ReturnType<typeof TestRenderer.create>;
    await TestRenderer.act(async () => {
      renderer = TestRenderer.create(<PlaceDetailScreen />);
    });
    await flushMicrotasks();

    // Le nom du lieu est rendu → la fiche est montée post-fetch, pas crashée.
    const rendered = JSON.stringify(renderer.toJSON());
    expect(rendered).toContain("Chez Test");
    expect(rendered).not.toContain("NaN");
    const tabs = renderer.root.findAllByProps({accessibilityRole:"tab"}).map(node => node.props.testID)
      // La fiche porte aussi la barre de navigation de l'app : on ne compte ici que ses propres onglets.
      .filter((id): id is string => typeof id === "string" && id.startsWith("place-tab-"));
    expect(new Set(tabs)).toEqual(new Set(["place-tab-overview","place-tab-avis","place-tab-menu","place-tab-media","place-tab-infos"]));

    TestRenderer.act(() => renderer.unmount());
  });

  it("rend l'état « introuvable » si getPlace résout null", async () => {
    mockPlace = null;
    let renderer!: ReturnType<typeof TestRenderer.create>;
    await TestRenderer.act(async () => {
      renderer = TestRenderer.create(<PlaceDetailScreen />);
    });
    await flushMicrotasks();

    const texts = renderer.root
      .findAllByType(
        (jest.requireActual("react-native") as typeof import("react-native")).Text,
      )
      .map((n: { props: { children?: unknown } }) => n.props.children);
    expect(JSON.stringify(texts)).toContain("place.not_found");

    TestRenderer.act(() => renderer.unmount());
  });
});

it("signale l'échec d'enregistrement du favori sans annoncer un succès", async () => {
  const { Alert } = jest.requireActual("react-native") as typeof import("react-native");
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  const analytics = jest.requireMock("../../src/lib/analytics").track as jest.Mock;
  analytics.mockClear();
  mockPlace = emptyDataPlace();
  mockStoreState.toggleSaved.mockRejectedValueOnce(new Error("quota"));
  let renderer!: ReturnType<typeof TestRenderer.create>;
  await TestRenderer.act(async () => { renderer = TestRenderer.create(<PlaceDetailScreen />); });
  await flushMicrotasks();
  const button = renderer.root.findAllByProps({ accessibilityLabel: "place.heart_hint" }).find((n: { props: { onPress?: unknown } }) => typeof n.props.onPress === "function");
  expect(button).toBeDefined();
  await TestRenderer.act(async () => { button!.props.onPress(); await Promise.resolve(); });
  expect(alert).toHaveBeenCalledWith("saved.save_failed");
  expect(analytics).not.toHaveBeenCalledWith(expect.objectContaining({ name: "place_saved" }));
  TestRenderer.act(() => renderer.unmount());
  alert.mockRestore();
});

it("360 × 640 : réserve la place des repères et des onglets avant les textes longs", async () => {
  const { Dimensions } = jest.requireActual("react-native") as typeof import("react-native");
  const size = jest.spyOn(Dimensions, "get").mockReturnValue({width:360,height:640,scale:2,fontScale:1});
  mockInsets.top = 24;
  mockInsets.bottom = 48;
  mockPlace = { ...emptyDataPlace(), cover_photo_url: "https://site.test/cover.jpg",
    menu_urls: ["https://site.test/menu.jpg"],
    editorial_profile: {identity:"Description du restaurant. ".repeat(20), verified_on:"2026-11-12", sections:[]} };
  let renderer!: ReturnType<typeof TestRenderer.create>;
  try {
    await TestRenderer.act(async () => { renderer = TestRenderer.create(<PlaceDetailScreen />); });
    const byId = (testID:string) => renderer.root.findByProps({testID});
    const summary = byId("place-summary");
    expect(summary.findByProps({testID:"place-essentials"})).toBeTruthy();
    expect(summary.findByProps({testID:"place-macaron"})).toBeTruthy();
    expect(summary.findAllByProps({testID:"place-description"})).toHaveLength(0);
    expect(byId("place-sections").findByProps({testID:"place-tab-menu"})).toBeTruthy();
    const content = JSON.stringify(renderer.toJSON());
    expect(content.indexOf("place-description")).toBeGreaterThan(content.indexOf("place-sections"));
    for (const measured of [210, 254]) {
      TestRenderer.act(() => summary.props.onLayout({nativeEvent:{layout:{height:measured}}}));
      const photo = byId("place-header-photo").props.style.minHeight;
      expect(photo).toBeGreaterThanOrEqual(96);
      expect(mockInsets.top + 52 + photo + measured + 60 + 96 + mockInsets.bottom).toBeLessThanOrEqual(640);
    }
    TestRenderer.act(() => byId("repere-trip").props.onPress());
    expect(mockPush).toHaveBeenCalledWith({pathname:"/(tabs)/carte",params:{lieu:mockPlace.id}});
    TestRenderer.act(() => byId("place-tab-menu").props.onPress());
    expect(byId("place-native-menu")).toBeTruthy();
    expect(byId("place-action-bar")).toBeTruthy();
  } finally {
    TestRenderer.act(() => renderer?.unmount());
    size.mockRestore();
    mockInsets.top = mockInsets.bottom = 0;
  }
});

it("porte la tête de la maquette et la barre de l'app, sa patte devenue « Spawt le ! » (03/12/2026)", async () => {
  mockPlace = emptyDataPlace();
  let renderer!: ReturnType<typeof TestRenderer.create>;
  await TestRenderer.act(async () => { renderer = TestRenderer.create(<PlaceDetailScreen />); });
  await flushMicrotasks();
  const has = (testID: string) => renderer.root.findAllByProps({ testID }).length > 0;
  // Macaron rond à cheval sur la photo et bloc « L'essentiel » ; la pastille « Mon Coup de Cœur » a disparu.
  expect(has("place-macaron")).toBe(true);
  expect(has("place-essentials")).toBe(true);
  expect(has("cdc-button")).toBe(false);
  // Un lieu sans données : chaque zone garde sa place et invite à spawter.
  const rendered = JSON.stringify(renderer.toJSON());
  expect(rendered).toContain("place.band_invite");
  expect(rendered).toContain("place.budget_soon_note");
  expect(renderer.root.findAllByProps({ testID: "budget-bills-inconnu" }).length).toBeGreaterThan(0);
  // « Donne ton avis » faisait doublon avec « Spawt le ! » : il a disparu de la tête de fiche.
  expect(rendered).not.toContain("home.card_first_review");
  expect(renderer.root.findAllByProps({ testID: "place-first-review" })).toHaveLength(0);
  // La fiche s'inscrit dans la navigation : en bas, la barre de l'app, dont le seul bouton (la patte) est « Spawt le ! ».
  const bar = renderer.root.findAll((n: { type: unknown; props: { testID?: string } }) => typeof n.type === "string" && n.props.testID === "place-action-bar")[0]!;
  const actions = bar.findAll((n: { type: unknown; props: { accessibilityRole?: string } }) => typeof n.type === "string" && n.props.accessibilityRole === "button")
    .map((n: { props: { accessibilityLabel?: string } }) => n.props.accessibilityLabel);
  expect(actions).toEqual(["place.spawt_cta"]);
  expect(bar.findAllByProps({ testID: "tabbar-spawt" }).length).toBeGreaterThan(0);
  expect(bar.findAll((n: { type: unknown; props: { accessibilityRole?: string } }) => typeof n.type === "string" && n.props.accessibilityRole === "tab")).toHaveLength(4);
  // Le favori et le partage sont sur la photo, en face du retour ; plus de liens nus en bas de l'Aperçu.
  for (const label of ["place.heart_hint", "share.button_label"]) {
    expect(renderer.root.findAll((n: { type: unknown; props: { accessibilityLabel?: string } }) => typeof n.type === "string" && n.props.accessibilityLabel === label).length).toBeGreaterThan(0);
  }
  expect(rendered).not.toContain("outings.classify");
  expect(rendered).not.toContain("Aperçu SPAWT");
  TestRenderer.act(() => renderer.unmount());
});

describe("Fiche depuis le produit du fil", () => {
  const dish: MenuItem = { id: "tea", name: "Bubble Tea", is_published: true, place_id: emptyDataPlace().id, place_name: "Chez Test",
    price_xof: 2000, observed_on: "2026-11-26", photo_url: "https://example.test/bubble-tea.jpg", menu_label: "Boissons" };
  let renderer: ReturnType<typeof TestRenderer.create>;
  beforeEach(() => {
    jest.clearAllMocks();
    mockPlace = emptyDataPlace();
    mockMenu = [{...dish, id:"food", name:"Attiéké", menu_label:"Plats", menu_position:1}, dish];
    mockDishId = dish.id;
  });
  afterEach(() => {
    mockMenu = [];
    mockDishId = undefined;
    if (renderer) TestRenderer.act(() => renderer.unmount());
  });
  const renderPlace = async () => { await TestRenderer.act(async () => { renderer = TestRenderer.create(<PlaceDetailScreen />); }); };
  const has = (testID: string) => renderer.root.findAllByProps({testID}).length > 0;
  const press = (testID: string) => TestRenderer.act(() => {
    renderer.root.findAllByProps({testID}).find(n => typeof n.props.onPress === "function")!.props.onPress();
  });
  it("conserve le produit et sa rubrique, mais le marque-page du lieu reste indépendant", async () => {
    await renderPlace();
    expect(has("place-linked-dish")).toBe(true);
    expect(JSON.stringify(renderer.toJSON())).toContain(dish.photo_url);
    press("place-linked-photo");
    expect(has("save-intent-tea")).toBe(true);
    press("menu-dismiss");
    expect(has("save-intent-tea")).toBe(false);
    press("place-tab-menu");
    expect(has("menu-dish-tea")).toBe(true);
    expect(has("menu-dish-food")).toBe(false);
    press("place-tab-overview");
    expect(has("place-linked-photo")).toBe(true);
    await TestRenderer.act(async () => {
      renderer.root.findAllByProps({accessibilityLabel:"place.heart_hint"}).find(n => typeof n.props.onPress === "function")!.props.onPress();
    });
    expect(mockStoreState.toggleSaved).toHaveBeenCalledWith(dish.place_id);
    expect(mockStoreState.registerSpawt).not.toHaveBeenCalled();
  });
  it("ne présélectionne rien lors d'une ouverture directe", async () => {
    mockDishId = undefined;
    await renderPlace();
    expect(has("place-linked-dish")).toBe(false);
    expect(has("place-linked-dish-retired")).toBe(false);
  });
  it.each([{...dish,is_published:false}, {...dish,place_id:"ailleurs"}])("propose le menu actuel si le produit est retiré ou étranger", async row => {
    mockMenu = [row];
    await renderPlace();
    expect(has("place-linked-dish")).toBe(false);
    expect(has("menu-favorite-tea")).toBe(false);
    press("place-linked-dish-retired");
    expect(has("place-native-menu")).toBe(true);
    expect(has("place-linked-dish-retired")).toBe(false);
  });
});

describe("PlaceDetailScreen — retour après ouverture directe ou rechargement", () => {
  beforeEach(() => { jest.clearAllMocks(); });

  it.each([false, true])("utilise une destination sûre quand canGoBack=%s", async (canGoBack) => {
    mockCanGoBack.mockReturnValue(canGoBack);
    mockPlace = emptyDataPlace();
    let renderer!: ReturnType<typeof TestRenderer.create>;
    await TestRenderer.act(async () => { renderer = TestRenderer.create(<PlaceDetailScreen />); });
    await flushMicrotasks();
    const button = renderer.root.findAllByProps({ accessibilityLabel: "place.back" }).find((n: { props: { onPress?: unknown } }) => typeof n.props.onPress === "function");
    expect(button).toBeDefined();
    TestRenderer.act(() => { button!.props.onPress(); });
    if (canGoBack) {
      expect(mockBack).toHaveBeenCalledTimes(1);
      expect(mockReplace).not.toHaveBeenCalled();
    } else {
      expect(mockBack).not.toHaveBeenCalled();
      expect(mockReplace).toHaveBeenCalledWith("/");
    }
    TestRenderer.act(() => renderer.unmount());
  });
});
