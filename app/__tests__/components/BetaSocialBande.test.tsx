// Bêta 2, bloc social : l'onglet La Bande, drapeau `beta-social` éteint (Bande de la 63) puis allumé
// (fil nominatif sans compteur, tuiles, « Utile » et « Enregistrer », fin du fil).
// Données : celles de la base relevées pour la maquette (avis réels seulement).

import { type ReactNode } from "react";
// @ts-ignore — react-test-renderer ships JS only
import TestRenderer from "react-test-renderer";
import { Text } from "react-native";

jest.mock("react-native-safe-area-context", () => {
  const ReactMock = jest.requireActual("react") as typeof import("react");
  const RNMock = jest.requireActual("react-native") as typeof import("react-native");
  const Pass = ({ children }: { children: ReactNode }) => ReactMock.createElement(RNMock.View, null, children);
  return { SafeAreaView: Pass, SafeAreaProvider: Pass, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string, params?: Record<string, unknown>) => params && Object.keys(params).length ? `${key}|${JSON.stringify(params)}` : key }),
}));
const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useFocusEffect: (effect: () => unknown) => require("react").useEffect(effect, [effect]),
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({}),
}));
let mockFlags: Record<string, boolean> = {};
jest.mock("../../src/store/feature-flags", () => ({ useFlag: (code: string) => mockFlags[code] ?? false }));
jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("../../src/components/DataSourceBanner", () => ({ DataSourceBanner: () => null }));
jest.mock("../../src/components/crew/CrewBlock", () => ({ CrewBlock: () => null }));
const mockMoka = jest.fn();
jest.mock("../../src/lib/moka-says", () => ({ mokaSays: (...a: unknown[]) => mockMoka(...a), mokaSaysOnReturn: jest.fn() }));

const ME = "11111111-1111-4111-8111-000000000001";
const ALEXANDRE = "11111111-1111-4111-8111-000000000002";
const STEPH = "11111111-1111-4111-8111-000000000003";
const items = [
  { kind: "review", id: "r-steph-1", created_at: "2026-10-09T10:00:00Z", spawter_id: STEPH, spawter_display_name: "Steph", spawter_avatar_url: null,
    spawter_stade: "touriste", place_id: "antika", place_name: "Madame Antika", place_neighborhood: "Danga", note_etoiles: 4, note_globale: 4 },
  { kind: "review", id: "r-alex", created_at: "2026-12-01T18:00:00Z", spawter_id: ALEXANDRE, spawter_display_name: "Alexandre", spawter_avatar_url: null,
    spawter_stade: "touriste", place_id: "cha", place_name: "Le Chā", place_neighborhood: "Zone 4", note_etoiles: 4, note_globale: 3.7,
    note_cuisine: 4, note_cadre: 4, note_service: 3, texte_avis: "Je mets 4,5/5 à la cuisine.", photos: ["https://exemple.test/cha.webp"], photo_dish_id: "bao", tags: [] },
  { kind: "review", id: "r-steph-2", created_at: "2026-10-09T12:00:00Z", spawter_id: STEPH, spawter_display_name: "Steph", spawter_avatar_url: null,
    spawter_stade: "touriste", place_id: "antika", place_name: "Madame Antika", place_neighborhood: "Danga", note_etoiles: 4, note_globale: 3.7,
    note_cuisine: 4, note_cadre: 4, note_service: 3, tags: ["a_refaire"] },
  { kind: "review", id: "r-mine", created_at: "2026-11-30T12:00:00Z", spawter_id: ME, spawter_display_name: "Toi", spawter_avatar_url: null,
    spawter_stade: "touriste", place_id: "sams", place_name: "Sam's", place_neighborhood: "Zone 4", note_etoiles: 5, note_globale: 5 },
  { kind: "coup", id: "c-alex", created_at: "2026-08-27T12:00:00Z", spawter_id: ALEXANDRE, spawter_display_name: "Alexandre", spawter_avatar_url: null,
    spawter_stade: "touriste", place_id: "kajazoma", place_name: "Kajazoma", place_neighborhood: "II Plateaux", place_cover_photo_url: "https://exemple.test/kaja.jpg" },
];
const mockRead = jest.fn();
jest.mock("../../src/lib/data-source", () => ({
  isSupabaseConfigured: false,
  listCommunityPage: (q: unknown) => mockRead(q),
}));
let mockUseful = true;
const mockSetUseful = jest.fn(() => Promise.resolve(true));
jest.mock("../../src/lib/bande-social-data", () => ({
  isUsefulAvailable: () => Promise.resolve(mockUseful),
  listMyUseful: () => Promise.resolve(new Set<string>()),
  setUseful: (...a: unknown[]) => mockSetUseful(...(a as [])),
}));
const mockToggleSaved = jest.fn(() => Promise.resolve(true));
const mockSpawter = { spawter: { id: ME, display_name: "Toi" }, savedPlaceIds: new Set<string>(), toggleSaved: mockToggleSaved };
jest.mock("../../src/store/spawter-store", () => ({
  useSpawterStore: (selector: (s: typeof mockSpawter) => unknown) => selector(mockSpawter),
}));
jest.mock("../../src/store/crew-store", () => {
  const state = { persistedRef: null, hydrateFromStorage: () => Promise.resolve(null) };
  const hook = (selector: (s: typeof state) => unknown) => selector(state);
  hook.getState = () => state;
  return { useCrewStore: hook };
});

import { ThemeProvider } from "../../src/theme/ThemeProvider";
import MeuteScreen from "../../app/(tabs)/meute";

type Node = { props: Record<string, unknown>; type: unknown };
type Renderer = { root: { findAll: (p: (n: Node) => boolean) => Node[]; findAllByType: (t: unknown) => Node[] }; unmount: () => void };

async function render(): Promise<Renderer> {
  let tree: Renderer | null = null;
  await TestRenderer.act(async () => {
    tree = TestRenderer.create(<ThemeProvider><MeuteScreen /></ThemeProvider>) as unknown as Renderer;
    for (let i = 0; i < 6; i++) await Promise.resolve();
  });
  return tree!;
}
const texts = (r: Renderer): string[] => r.root.findAllByType(Text).flatMap((n) => {
  const c = n.props.children;
  return (Array.isArray(c) ? c : [c]).filter((x): x is string => typeof x === "string");
});
const byId = (r: Renderer, id: string) => r.root.findAll((n) => n.props.testID === id && typeof n.type !== "string");
/** Un élément touchable porte son testID sur plusieurs composants : on compte s'il existe. */
const has = (r: Renderer, id: string) => byId(r, id).length > 0;
const press = async (r: Renderer, id: string) => {
  await TestRenderer.act(async () => {
    (byId(r, id)[0]!.props.onPress as () => void)();
    for (let i = 0; i < 4; i++) await Promise.resolve();
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  mockFlags = {};
  mockUseful = true;
  mockRead.mockResolvedValue({ items, next: null });
});

it.each([false, true])("un produit ouvre sa propre fiche, une visite ne montre son cadre qu’une fois (beta-social %s)", async enabled => {
  mockFlags = { "beta-social": enabled };
  mockRead.mockResolvedValue({ next: null, items: [{
    ...items[1], photos: [], review_products: [
      { id: STEPH, name: "Corn Dog", rating: 5, price_paid_xof: 3000 },
      { id: null, name: "Thé froid", rating: 4, comment: "À peine sucré." },
    ],
  }] });
  const r = await render();
  const content = texts(r);
  expect(content).toEqual(expect.arrayContaining(["Corn Dog", "Thé froid", "À peine sucré."]));
  expect(content.filter(t => t === "betaSocial.cadre")).toHaveLength(1);
  expect(content.filter(t => t === "betaSocial.service")).toHaveLength(1);
  expect(has(r, "feed-dish-1")).toBe(false);
  await press(r, "feed-dish-0");
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/place/[id]", params: { id: "cha", dishId: STEPH } });
  await TestRenderer.act(async () => r.unmount());
});

describe("drapeau beta-social éteint : la Bande de la 63", () => {
  it("garde le titre, les cartes et les boutons de la 63, sans tuile ni « Utile »", async () => {
    const r = await render();
    const t = texts(r);
    expect(t).toContain("meute.title");
    expect(t).toContain("meute.see_place");
    expect(has(r, "bande-tile-decider")).toBe(false);
    expect(has(r, "bande-tile-inviter")).toBe(false);
    expect(t).not.toContain("betaSocial.useful");
    expect(r.root.findAll((n) => typeof n.props.testID === "string" && (n.props.testID as string).startsWith("community-review-"))).not.toHaveLength(0);
    await TestRenderer.act(async () => r.unmount());
  });
});

describe("drapeau beta-social allumé : la Bande de la maquette", () => {
  beforeEach(() => { mockFlags = { "beta-social": true, "mode-crew": true, "mode-explore": true }; });

  it("montre le titre, les quatre tuiles (Inviter en pointillé) et les filtres", async () => {
    const r = await render();
    expect(texts(r)).toEqual(expect.arrayContaining(["betaSocial.fil.title", "betaSocial.fil.subtitle"]));
    for (const id of ["bande-tile-decider", "bande-tile-chat", "bande-tile-commune", "bande-tile-inviter"]) expect(has(r, id)).toBe(true);
    const inviter = byId(r, "bande-tile-inviter").find((n) => typeof n.props.style === "function")!;
    const style = (inviter.props.style as (s: { pressed: boolean }) => unknown[])({ pressed: false });
    expect(JSON.stringify(style)).toContain("dashed");
    expect(byId(r, "community-filter-all")[0]!.props.accessibilityState).toEqual({ checked: true });
    await press(r, "bande-tile-decider");
    expect(mockPush).toHaveBeenCalledWith("/bande/decider");
    await TestRenderer.act(async () => r.unmount());
  });

  it("le fil est nominatif, le plus récent d'abord, un avis par auteur et par lieu, sans compteur", async () => {
    const r = await render();
    const cards = r.root.findAll((n) => typeof n.props.testID === "string" && /^bande-card-/.test(n.props.testID as string) && typeof n.type !== "string")
      .map((n) => n.props.testID);
    expect(cards).toEqual(["bande-card-review-r-alex", "bande-card-review-r-mine", "bande-card-review-r-steph-2", "bande-card-coup-c-alex"]);
    const t = texts(r).join("\n");
    expect(t).toContain("Alexandre");
    expect(t).toContain("betaSocial.fil.spawted");
    expect(t).toContain("betaSocial.fil.coup");
    expect(t).toContain('betaSocial.triple|{"cuisine":4,"cadre":4,"service":3}');
    expect(t).toContain("3,7");
    expect(t).not.toMatch(/\b\d+ (j'aime|likes?|réactions?)\b/i);
    await TestRenderer.act(async () => r.unmount());
  });

  it("sous un avis : « Utile » (jamais sur le sien) et « Enregistrer » ; sous un coup de cœur : « Enregistrer »", async () => {
    const r = await render();
    expect(has(r, "bande-useful-r-alex")).toBe(true);
    expect(has(r, "bande-useful-r-mine")).toBe(false);
    expect(has(r, "bande-useful-c-alex")).toBe(false);
    expect(has(r, "bande-save-c-alex")).toBe(true);
    await press(r, "bande-useful-r-alex");
    expect(mockSetUseful).toHaveBeenCalledWith("r-alex", true);
    expect(mockMoka).toHaveBeenCalledWith('betaSocial.useful_thanks|{"name":"Alexandre"}', "merci");
    await press(r, "bande-save-r-alex");
    expect(mockToggleSaved).toHaveBeenCalledWith("cha");
    expect(mockMoka).toHaveBeenCalledWith("betaSocial.saved_moka", "recommande");
    await TestRenderer.act(async () => r.unmount());
  });

  it("la tête mène au Spawter, la zone à l'avis complet (ou à la fiche pour un coup de cœur)", async () => {
    const r = await render();
    await press(r, "bande-who-r-alex");
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/bande/spawter/[id]", params: { id: ALEXANDRE } });
    await press(r, "bande-photo-r-alex");
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/place/[id]", params: { id: "cha", dishId: "bao" } });
    await press(r, "bande-zone-r-alex");
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/bande/avis/[id]", params: { id: "r-alex" } });
    await press(r, "bande-zone-c-alex");
    expect(mockPush).toHaveBeenCalledWith("/place/kajazoma");
    await TestRenderer.act(async () => r.unmount());
  });

  it("sans la migration 0106, « Utile » se cache et le reste du fil s'affiche", async () => {
    mockUseful = false;
    const r = await render();
    expect(has(r, "bande-useful-r-alex")).toBe(false);
    expect(has(r, "bande-save-r-alex")).toBe(true);
    await TestRenderer.act(async () => r.unmount());
  });

  it("la fin du fil : « C'est tout pour le moment », puis Inviter et Spawter", async () => {
    const r = await render();
    expect(has(r, "bande-fin")).toBe(true);
    expect(texts(r)).toContain("betaSocial.fil.end");
    await press(r, "bande-fin-spawter");
    expect(mockPush).toHaveBeenCalledWith("/(tabs)/spawter");
    await TestRenderer.act(async () => r.unmount());
  });
});
