// Bêta 2, progression (`beta-progression`) : l'onglet Palais, le duel, ton top, ton stade et tes
// titres, ta commune, ton mois, tes envies, le moment signé. Drapeau éteint puis allumé.

import type { ReactElement, ReactNode } from "react";
// @ts-ignore — react-test-renderer ships JS only
import TestRenderer from "react-test-renderer";
import { AccessibilityInfo } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { SpawtCheckin } from "../../src/types/spawt";

jest.setTimeout(30_000);
jest.mock("react-native-safe-area-context", () => {
  const RN = jest.requireActual("react-native");
  return { SafeAreaView: ({ children }: { children: ReactNode }) => jest.requireActual("react").createElement(RN.View, null, children) };
});
const mockT = (key: string, params?: Record<string, unknown>) => (params ? `${key}|${JSON.stringify(params)}` : key);
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: mockT }) }));
const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => mockParams }));
jest.mock("expo-crypto", () => { let n = 0; return { randomUUID: () => `aaaaaaaa-aaaa-4aaa-8aaa-${String(++n).padStart(12, "0")}` }; });
jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("../../src/lib/storage", () => ({ resetAll: jest.fn() }));
jest.mock("../../src/lib/offline-queue", () => ({ inspect: async () => [] }));
jest.mock("../../src/lib/storage-avatars", () => ({ compressAvatar: jest.fn(), uploadAvatar: jest.fn() }));
const mockMoka = jest.fn();
jest.mock("../../src/lib/moka-says", () => ({ mokaSays: (...a: unknown[]) => mockMoka(...a) }));
const NOW = new Date();
const thisMonth = `${NOW.getUTCFullYear()}-${String(NOW.getUTCMonth() + 1).padStart(2, "0")}`;
let mockCoeurs: object[] = [];
// Le serveur n'a pas la migration 0105 : les tables répondent « inconnue ». Tout reste sur le téléphone.
const mockMissing = { data: null, error: { code: "PGRST205", message: "Could not find the table" } };
jest.mock("../../src/lib/supabase", () => {
  const done = () => Promise.resolve(mockMissing);
  const chain: Record<string, unknown> = {};
  for (const k of ["eq", "not", "order", "select", "delete"]) chain[k] = () => Object.assign(done(), chain);
  return { supabase: { from: () => ({ upsert: done, ...chain }) } };
});
jest.mock("../../src/lib/data-source", () => ({
  isSupabaseConfigured: true,
  listMyCoupsDeCoeur: async () => mockCoeurs,
  listBadges: async () => ({ catalogue: [], unlocked: [{ badge_code: "premier_spawt", unlocked_at: "2026-11-18T12:00:00Z", is_displayed: false }] }),
  giveCoupDeCoeur: async () => null,
  removeCoupDeCoeur: async () => null,
}));
let mockFlags: Record<string, boolean> = {};
jest.mock("../../src/store/feature-flags", () => ({ useFlag: (code: string) => mockFlags[code] ?? false }));
jest.mock("../../src/store/progression-store", () => ({
  useProgressionStore: (selector: (state: object) => unknown) => selector({ badges: null, hydrate: jest.fn() }),
}));
jest.mock("../../src/components/primitives/BuildBadge", () => ({ BuildBadge: () => null }));
jest.mock("../../src/components/ChatBubble", () => ({ ChatBubble: () => null }));
jest.mock("../../src/components/OfflineQueueInspector", () => ({ OfflineQueueInspector: () => null }));
jest.mock("../../src/components/Masthead", () => ({ Masthead: () => null }));
jest.mock("../../src/components/profile/PalaisSections", () => {
  const RN = jest.requireActual("react-native");
  const R = jest.requireActual("react");
  const stub = (id: string) => () => R.createElement(RN.View, { testID: id });
  return { PalaisHero: stub("stub-hero"), PalaisStade: stub("stub-stade"), PalaisArchetype: stub("stub-arch"), PalaisEnvies: stub("stub-envies"),
    PalaisCoeur: stub("stub-coeur-63"), PalaisTitres: stub("stub-titres") };
});

const adn = (place_id: string, local = 0) => ({ place_id, axe_local_international: local, axe_informel_etabli: 0, axe_budget_premium: 0,
  axe_populaire_prive: 0, axe_decontracte_habille: 0, confidence_score: 1, total_reviews: 0, sample_size: 0 });
const place = (id: string, name: string, cuisine: string[], neighborhood: string, cover: string | null = null, reviews = 0) => ({
  id, name, cuisine, location: { neighborhood, lat: null, lng: null, descriptive_address: "", city: "Abidjan" }, cover_photo_url: cover,
  signals: [], adn: { ...adn(id, 0.8), total_reviews: reviews }, total_spawts: 1,
});
const mockPlaces = [
  place("cha", "Le Chā", ["asiatique", "cafe"], "Zone 4", "https://example.invalid/cha.jpg", 1),
  place("kaja", "Kajazoma", ["asiatique"], "II Plateaux", null),
  place("sams", "Sam's", ["burger_pizza"], "Marcory", "https://example.invalid/sams.jpg"),
  place("bouddha", "Au Petit Bouddha", ["asiatique"], "Marcory"),
  place("yop", "Maquis de Yop", ["ivoirienne"], "Yopougon"),
];
jest.mock("../../src/lib/use-places", () => ({ usePlaces: () => ({ places: mockPlaces }) }));
jest.mock("../../src/lib/place-preview", () => ({ peekPlace: (id: string) => mockPlaces.find((p) => p.id === id) ?? null, rememberPlaces: jest.fn() }));

const day = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();
const visit = (id: string, place_id: string, at: string, o: Partial<SpawtCheckin> = {}): SpawtCheckin => ({
  id, place_id, spawter_id: "awa", arrived_at: at, checked_in_at: at, check_in_type: "manual", is_verified: true, is_seed: false, is_cancelled: false,
  note_etoiles: null, note_cuisine: null, note_cadre: null, note_service: null, tags: [], photos: [], created_at: at, updated_at: at, ...o,
} as unknown as SpawtCheckin);
const mockApplyDuel = jest.fn(async () => undefined);
const mockState = {
  spawter: { id: "awa", display_name: "Awa", stade: "touriste", neighborhood: "Marcory", total_spawts: 5, unique_spots: 4, quiz_archetype: null,
    avatar_url: null, created_at: day(40) },
  palais: { spawter_id: "awa", axe_racines_horizons: 0.2, axe_taniere_nomade: 0, axe_exigeant_enthousiaste: 0, axe_foule_secret: 0, axe_maquis_table: 0,
    confidence_score: 0.2, dominant_axes: null },
  spawts: [
    visit("v-kaja", "kaja", day(20), { note_etoiles: 5, note_cuisine: 5, note_cadre: 4, note_service: 4 }),
    visit("v-sams", "sams", day(10), { note_etoiles: 4, note_cuisine: 4, note_cadre: 4, note_service: 4 }),
    visit("v-yop", "yop", day(8)),
    visit("v-avant", "bouddha", day(60)), // avant SPAWT : ne compte pas
    visit("v-cha", "cha", day(0), { note_etoiles: 4, note_cuisine: 4, note_cadre: 4, note_service: 3 }),
  ],
  savedPlaceIds: new Set<string>(["bouddha"]), collectionTitres: [], pendingMue: null,
  setDisplayedTitle: jest.fn(), clearDisplayedTitle: jest.fn(), updateAvatar: jest.fn(), reset: jest.fn(), consumePendingMue: jest.fn(),
  applyDuelSignal: mockApplyDuel,
};
jest.mock("../../src/store/spawter-store", () => {
  const useSpawterStore = (selector: (state: object) => unknown) => selector(mockState);
  useSpawterStore.getState = () => mockState;
  return { useSpawterStore };
});

import PalaisTab from "../../app/(tabs)/profile";
import DuelRoute from "../../app/duel/[spawt_id]";
import TopRoute from "../../app/palais/top";
import StadeRoute from "../../app/palais/stade";
import CommuneRoute from "../../app/palais/commune";
import MoisRoute from "../../app/palais/mois";
import EnviesRoute from "../../app/palais/envies";
import { StadeSigne } from "../../src/components/progression/StadeSigne";
import { loadDuels, loadTop, saveTop, addDuels } from "../../src/lib/palais-duels-store";

type Node = { type: unknown; props: Record<string, unknown> };
interface Renderer { root: { findAll: (p: (n: Node) => boolean) => Node[] }; toJSON: () => unknown; unmount: () => void }
const text = (r: Renderer) => JSON.stringify(r.toJSON());
const byTestId = (r: Renderer, id: string) => r.root.findAll((n) => n.props.testID === id && typeof n.type === "string");
const pressable = (r: Renderer, id: string) => r.root.findAll((n) => n.props.testID === id && typeof n.props.onPress === "function")[0] as unknown as { props: { onPress: () => void } };

async function render(el: ReactElement): Promise<Renderer> {
  let r!: Renderer;
  await TestRenderer.act(async () => { r = TestRenderer.create(el) as unknown as Renderer; });
  await TestRenderer.act(async () => { await new Promise((res) => setTimeout(res, 0)); });
  return r;
}

beforeEach(async () => {
  await AsyncStorage.clear();
  mockFlags = {}; mockParams = {}; mockCoeurs = [];
  Object.values(mockRouter).forEach((f) => typeof f === "function" && "mockReset" in f && (f as jest.Mock).mockReset());
  mockMoka.mockReset(); mockApplyDuel.mockClear();
});

describe("onglet Palais", () => {
  beforeEach(() => { jest.useFakeTimers({ doNotFake: ["setTimeout", "nextTick", "setImmediate", "queueMicrotask"] }); });
  afterEach(() => { jest.useRealTimers(); });

  it("drapeau éteint : le Palais de la bêta 1, sans tuiles de progression", async () => {
    const r = await render(<PalaisTab />);
    expect(byTestId(r, "palais-raccourcis")).toHaveLength(0);
    expect(byTestId(r, "palais-coeur-tuiles")).toHaveLength(0);
    expect(byTestId(r, "stub-coeur-63")).toHaveLength(1);
    expect(text(r)).not.toContain("betaProgression.");
    TestRenderer.act(() => r.unmount());
  });

  it("beta-progression : le coup de cœur du mois en tuiles, puis top, commune et titres", async () => {
    mockFlags = { "beta-progression": true };
    mockCoeurs = [{ place_id: "kaja", place_name: "Kajazoma", neighborhood: "II Plateaux", cover_photo_url: null, month_key: "2026-11", created_at: "2026-11-30T12:00:00Z", is_current_month: false }];
    const r = await render(<PalaisTab />);
    expect(byTestId(r, "stub-coeur-63")).toHaveLength(0);
    expect(byTestId(r, "palais-coeur-now").length).toBeGreaterThan(0);
    pressable(r, "palais-coeur-last").props.onPress();
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/palais/mois", params: { mois: "2026-11" } });
    const json = text(r);
    expect(json).toContain("betaProgression.envies.to_give");
    // Marcory : Sam's vérifié (Zone 4 et Marcory comptent ensemble) ; Le Chā aussi.
    expect(json).toContain('betaProgression.commune.big_a|{\\"commune\\":\\"Marcory\\",\\"count\\":2,\\"total\\":3}');
    expect(json).toContain("betaProgression.palais.top_empty");
    pressable(r, "palais-tuile-titres").props.onPress();
    expect(mockRouter.push).toHaveBeenCalledWith("/palais/stade");
    pressable(r, "palais-stade-lien").props.onPress();
    TestRenderer.act(() => r.unmount());
  });
});

describe("le duel", () => {
  it("drapeau éteint : la route se referme", async () => {
    mockParams = { spawt_id: "v-cha" };
    const r = await render(<DuelRoute />);
    expect(r.toJSON()).toBeNull();
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it("« Tu préfères lequel ? » : deux lieux du même genre, aucune note ; le choix range le top et pousse le Palais", async () => {
    mockFlags = { "beta-progression": true };
    mockParams = { spawt_id: "v-cha" };
    const r = await render(<DuelRoute />);
    const json = text(r);
    expect(json).toContain('betaProgression.duel.step|{\\"n\\":1,\\"total\\":1}');
    expect(json).toContain('betaProgression.duel.lead|{\\"genre\\":\\"betaProgression.genre.asiatique\\"}');
    expect(json).toContain("Kajazoma");
    expect(json).not.toContain("Sam's"); // pas du même genre
    expect(json).not.toMatch(/★|\/5|note_|rating/);
    // Kajazoma n'a pas de photo : « Ta photo ».
    expect(byTestId(r, "duel-choice-other-sans-photo")).toHaveLength(1);
    await TestRenderer.act(async () => { pressable(r, "duel-choice-new").props.onPress(); await new Promise((res) => setTimeout(res, 250)); });
    await TestRenderer.act(async () => { await new Promise((res) => setTimeout(res, 50)); });
    expect((await loadTop("awa")).entries.map((e) => e.place_id)).toEqual(["cha", "kaja"]);
    const duels = await loadDuels("awa");
    expect(duels).toHaveLength(1);
    expect(duels[0]).toMatchObject({ place_a: "cha", place_b: "kaja", winner: "cha", verified: true, weight: 0.01, category: "lourd", genre: "asiatique" });
    expect(mockApplyDuel).toHaveBeenCalledWith(expect.objectContaining({ place_id: "cha" }), true);
    expect(mockMoka).toHaveBeenCalled();
    expect(mockRouter.back).toHaveBeenCalled();
    TestRenderer.act(() => r.unmount());
  });

  it("« Trop dur à dire » conserve un classement existant sans signal ni message de victoire", async () => {
    mockFlags = { "beta-progression": true };
    mockParams = { spawt_id: "v-cha" };
    await saveTop("awa", [{ place_id: "cha", category: "lourd" }, { place_id: "kaja", category: "lourd" }]);
    const before = await loadTop("awa");
    const r = await render(<DuelRoute />);
    await TestRenderer.act(async () => { pressable(r, "duel-tie").props.onPress(); });
    expect(await loadTop("awa")).toEqual(before);
    expect(await loadDuels("awa")).toEqual([]);
    expect(mockApplyDuel).not.toHaveBeenCalled();
    expect(mockMoka).not.toHaveBeenCalled();
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    TestRenderer.act(() => r.unmount());
  });

  it("« Passer » ne range rien ni ne touche le Palais", async () => {
    mockFlags = { "beta-progression": true };
    mockParams = { spawt_id: "v-cha" };
    const r = await render(<DuelRoute />);
    await TestRenderer.act(async () => { pressable(r, "duel-pass").props.onPress(); await new Promise((res) => setTimeout(res, 20)); });
    expect((await loadTop("awa")).entries).toEqual([]);
    expect(mockApplyDuel).not.toHaveBeenCalled();
    expect(mockRouter.back).toHaveBeenCalled();
    TestRenderer.act(() => r.unmount());
  });
});

describe("les pages du Palais", () => {
  it("drapeau éteint : chaque page se referme", async () => {
    for (const Route of [TopRoute, StadeRoute, CommuneRoute, MoisRoute, EnviesRoute]) {
      mockRouter.back.mockReset();
      const r = await render(<Route />);
      expect(r.toJSON()).toBeNull();
      expect(mockRouter.back).toHaveBeenCalled();
      TestRenderer.act(() => r.unmount());
    }
  });

  it("ton top : rangé par les duels, avec la date du spawt, sans note", async () => {
    mockFlags = { "beta-progression": true };
    await saveTop("awa", [{ place_id: "cha", category: "lourd" }, { place_id: "kaja", category: "lourd" }]);
    await addDuels("awa", [{ id: "aaaaaaaa-aaaa-4aaa-8aaa-000000000099", spawt_id: "v-cha", place_a: "cha", place_b: "kaja", winner: "cha",
      category: "lourd", genre: "asiatique", verified: true, weight: 0.01, created_at: day(0) }]);
    const r = await render(<TopRoute />);
    expect(byTestId(r, "palais-top-1").length + byTestId(r, "palais-top-2").length).toBeGreaterThan(0);
    const json = text(r);
    expect(json).toContain('betaProgression.top.devant|{\\"name\\":\\"Kajazoma\\"}');
    expect(json).toContain('betaProgression.top.derriere|{\\"name\\":\\"Le Chā\\"}');
    expect(json).toContain("betaProgression.top.spawted");
    expect(json).not.toMatch(/★|\/10|\/5|note_/);
    expect(byTestId(r, "palais-top-duel")).toHaveLength(1);
    pressable(r,"top-journal").props.onPress();
    expect(mockRouter.push).toHaveBeenCalledWith("/spawts");
    pressable(r,"top-moka").props.onPress();
    expect(mockMoka).toHaveBeenCalledWith("betaProgression.topHelp","salut");
    TestRenderer.act(() => r.unmount());
  });

  it("ton top vide : une invitation", async () => {
    mockFlags = { "beta-progression": true };
    const r = await render(<TopRoute />);
    expect(byTestId(r, "palais-top-empty")).toHaveLength(1);
    TestRenderer.act(() => r.unmount());
  });

  it("ton stade et tes titres : seuils, cœurs par mois, « Encore 7 », visites d'avant SPAWT exclues", async () => {
    mockFlags = { "beta-progression": true };
    const r = await render(<StadeRoute />);
    for(const [action,target] of [["stade-mois","/palais/mois"],["stade-commune","/palais/commune"],["stade-coeurs","/palais/envies"]] as const){
      pressable(r,action).props.onPress();expect(mockRouter.push).toHaveBeenCalledWith(target);
    }
    const json = text(r);
    // Quatre lieux vérifiés depuis SPAWT (Kajazoma, Sam's, le maquis, Le Chā) ; Au Petit Bouddha est d'avant.
    expect(json).toContain('betaProgression.stade.lead|{\\"count\\":4');
    expect(byTestId(r, "palais-stade-ici")).toHaveLength(1);
    expect(json).toContain('betaProgression.stade.remaining|{\\"count\\":7}');
    expect(json).toContain('betaProgression.stade.range_top|{\\"min\\":51}');
    expect(json).toContain("betaProgression.stade.tile_depuis");
    expect(json).not.toMatch(/série|pièce|paws/i);
    // Titres : Premier spawt gagné (serveur), badges locaux présents.
    expect(byTestId(r, "palais-titre-local:maquis").length + byTestId(r, "palais-stade-portee").length).toBeGreaterThan(0);
    expect(json).toContain("badge.premier_spawt.title");
    TestRenderer.act(() => r.unmount());
  });

  it("ta commune : « Marcory · 2 sur 3 », sans rang ni gain, et le 1er avis en invitation", async () => {
    mockFlags = { "beta-progression": true };
    const r = await render(<CommuneRoute />);
    const json = text(r);
    expect(json).toContain('betaProgression.commune.big_a|{\\"commune\\":\\"Marcory\\",\\"count\\":2,\\"total\\":3}');
    expect(json).toContain("betaProgression.commune.tile_sans_rang");
    expect(json).toContain("betaProgression.commune.give_first");
    expect(byTestId(r, "palais-commune-mien")).toHaveLength(2);
    // Tes autres communes : Cocody (Kajazoma) et Yopougon (le maquis).
    expect(byTestId(r, "palais-commune-autre")).toHaveLength(2);
    TestRenderer.act(() => r.unmount());
  });

  it("ton mois : attaché au coup de cœur du mois", async () => {
    mockFlags = { "beta-progression": true };
    mockParams = { mois: "2026-11" };
    mockCoeurs = [{ place_id: "kaja", place_name: "Kajazoma", neighborhood: "II Plateaux", cover_photo_url: null, month_key: "2026-11", created_at: "2026-11-30T12:00:00Z", is_current_month: false }];
    const r = await render(<MoisRoute />);
    const json = text(r);
    expect(json).toContain('betaProgression.mois.title|{\\"month\\":\\"betaProgression.month.11\\"}');
    expect(json).toContain("Kajazoma");
    expect(byTestId(r, "palais-mois-lieux")).toHaveLength(1);
    pressable(r,"month-journal").props.onPress();
    expect(mockRouter.push).toHaveBeenCalledWith("/spawts");
    // Le coup de cœur du mois en cours se donne à un lieu spawté ce mois-ci.
    if (thisMonth !== "2026-11") expect(byTestId(r, "coeur-donner").length + byTestId(r, "coeur-donner-vide").length).toBeGreaterThan(0);
    TestRenderer.act(() => r.unmount());
  });

  it("tes envies et tes coups de cœur : à donner en pointillé, la règle par stade, les lieux enregistrés", async () => {
    mockFlags = { "beta-progression": true };
    const r = await render(<EnviesRoute />);
    expect(byTestId(r, "palais-envies-a-donner")).toHaveLength(1);
    expect(byTestId(r, "palais-envies-lieu")).toHaveLength(1);
    pressable(r,"envies-lists").props.onPress();
    expect(mockRouter.push).toHaveBeenCalledWith("/saved");
    const json = text(r);
    expect(json).toContain("betaProgression.envies.rule_djidji");
    expect(json).toContain("Au Petit Bouddha");
    TestRenderer.act(() => r.unmount());
  });
});

describe("le moment signé", () => {
  it("rien sans nouveau stade", async () => {
    const r = await render(<StadeSigne visible={false} to_stade="explorateur" onDismiss={jest.fn()} onSeePalais={jest.fn()} />);
    expect(r.toJSON()).toBeNull();
  });

  it("« Ton nouveau stade », Moka entre, le prochain stade et son seuil", async () => {
    const onDismiss = jest.fn(), onSeePalais = jest.fn();
    const r = await render(<StadeSigne visible to_stade="explorateur" unique_spots={11} onDismiss={onDismiss} onSeePalais={onSeePalais} />);
    expect(byTestId(r, "stade-signe")).toHaveLength(1);
    expect(byTestId(r, "stade-signe-moka")).toHaveLength(1);
    const json = text(r);
    expect(json).toContain("Explorateur");
    expect(json).toContain('betaProgression.signe.next_val|{\\"stade\\":\\"Détective\\",\\"count\\":21}');
    pressable(r, "stade-signe-palais").props.onPress();
    expect(onDismiss).toHaveBeenCalled();
    expect(onSeePalais).toHaveBeenCalled();
    TestRenderer.act(() => r.unmount());
  });

  it("mouvement réduit : tout est là, en fondu court, sans déplacement", async () => {
    const spy = jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    const r = await render(<StadeSigne visible to_stade="guide" unique_spots={51} onDismiss={jest.fn()} onSeePalais={jest.fn()} />);
    const json = text(r);
    expect(json).toContain("betaProgression.signe.next_top");
    expect(json).not.toContain("translateY");
    spy.mockRestore();
    TestRenderer.act(() => r.unmount());
  });
});
