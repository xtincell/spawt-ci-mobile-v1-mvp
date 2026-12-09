// Bêta 1, bloc « goût visible » : l'onglet Palais, drapeaux éteints (Palais de la 63) puis allumés
// (`beta-gout` : les cinq axes en clair et leur feuille ; `beta-jauge` : la jauge de netteté).

import type { ReactNode } from "react";
// @ts-ignore — react-test-renderer ships JS only
import TestRenderer from "react-test-renderer";
import type { SpawtCheckin } from "../../src/types/spawt";
import type { PlaceWithAdn } from "../../src/lib/data-source";

jest.mock("react-native-safe-area-context", () => {
  const RN = jest.requireActual("react-native");
  return { SafeAreaView: ({ children }: { children: ReactNode }) => jest.requireActual("react").createElement(RN.View, null, children) };
});
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string, params?: Record<string, unknown>) => params ? `${key}|${JSON.stringify(params)}` : key }),
}));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("../../src/lib/storage", () => ({ resetAll: jest.fn() }));
jest.mock("../../src/lib/offline-queue", () => ({ inspect: async () => [] }));
jest.mock("../../src/lib/storage-avatars", () => ({ compressAvatar: jest.fn(), uploadAvatar: jest.fn() }));
jest.mock("../../src/lib/data-source", () => ({ isSupabaseConfigured: false, listMyCoupsDeCoeur: async () => [] }));
let mockFlags: Record<string, boolean> = {};
jest.mock("../../src/store/feature-flags", () => ({ useFlag: (code: string) => mockFlags[code] ?? false }));
jest.mock("../../src/store/progression-store", () => ({
  useProgressionStore: (selector: (state: object) => unknown) => selector({ badges: null, hydrate: jest.fn() }),
}));
jest.mock("../../src/components/primitives/BuildBadge", () => ({ BuildBadge: () => null }));
jest.mock("../../src/components/ChatBubble", () => ({ ChatBubble: () => null }));
jest.mock("../../src/components/OfflineQueueInspector", () => ({ OfflineQueueInspector: () => null }));
jest.mock("../../src/components/profile/PalaisSections", () => {
  const stub = () => null;
  return { PalaisHero: stub, PalaisStade: stub, PalaisArchetype: stub, PalaisEnvies: stub, PalaisCoeur: stub, PalaisTitres: stub };
});
jest.mock("../../src/components/Masthead", () => ({ Masthead: () => null }));

const adn = (place_id: string, o: Partial<PlaceWithAdn["adn"]> = {}): PlaceWithAdn["adn"] => ({
  place_id, axe_local_international: 0, axe_informel_etabli: 0, axe_budget_premium: 0, axe_populaire_prive: 0,
  axe_decontracte_habille: 0, confidence_score: 0, total_reviews: 0, sample_size: 0, adn_revealed: false,
  weighted_rating: 0, updated_at: "2026-12-01T00:00:00Z", ...o,
});
const mockPlaces = [
  { id: "cha", name: "Le Chā", cuisine: ["asiatique"], signals: [], adn: adn("cha", { axe_local_international: 0.6 }), total_spawts: 3 },
  { id: "sams", name: "Sam's", cuisine: ["burger_pizza"], signals: [], adn: adn("sams"), total_spawts: 2 },
];
jest.mock("../../src/lib/use-places", () => ({ usePlaces: () => ({ places: mockPlaces }) }));

const now = Date.now();
const day = (n: number) => new Date(now - n * 86_400_000).toISOString();
const visit = (id: string, place_id: string, at: string): SpawtCheckin => ({
  id, place_id, spawter_id: "spawter-1", checked_in_at: at, check_in_type: "manual", is_verified: true,
  is_seed: false, is_cancelled: false, note_etoiles: null, tags: [], created_at: at, updated_at: at,
} as unknown as SpawtCheckin);
const mockState = {
  spawter: { id: "spawter-1", display_name: "Awa", stade: "touriste", neighborhood: "Marcory", total_spawts: 3, unique_spots: 4, quiz_archetype: null },
  palais: {
    spawter_id: "spawter-1", axe_racines_horizons: 0.45, axe_taniere_nomade: 0.3, axe_exigeant_enthousiaste: -0.6,
    axe_foule_secret: 0.05, axe_maquis_table: 0.35, confidence_score: 0.17, dominant_axes: null,
  },
  spawts: [visit("1", "cha", day(20)), visit("2", "cha", day(9)), visit("3", "sams", day(2))],
  savedPlaceIds: new Set<string>(), collectionTitres: [], pendingMue: null,
  setDisplayedTitle: jest.fn(), clearDisplayedTitle: jest.fn(), updateAvatar: jest.fn(), reset: jest.fn(), consumePendingMue: jest.fn(),
};
jest.mock("../../src/store/spawter-store", () => ({
  useSpawterStore: (selector: (state: object) => unknown) => selector(mockState),
}));

import PalaisScreen from "../../app/(tabs)/profile";

type Node = { type: unknown; props: Record<string, unknown>; children?: unknown };
interface Renderer { root: { findAll: (p: (n: Node) => boolean) => Node[]; findAllByProps: (p: object) => Node[] }; toJSON: () => unknown; unmount: () => void }

const text = (r: Renderer) => JSON.stringify(r.toJSON());
/** Les nœuds natifs seulement : un composant et son hôte portent le même testID. */
const byTestId = (r: Renderer, id: string) => r.root.findAll((n) => n.props.testID === id && typeof n.type === "string");

async function render(): Promise<Renderer> {
  let r!: Renderer;
  await TestRenderer.act(async () => { r = TestRenderer.create(<PalaisScreen />) as unknown as Renderer; });
  return r;
}

// Le Palais relit la file hors ligne toutes les 5 s : horloge simulée, comme AccountProfileScreen.
beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { mockFlags = {}; jest.useRealTimers(); });

it("drapeaux éteints : le Palais de la 63, sans axes ni jauge", async () => {
  const r = await render();
  expect(byTestId(r, "palais-gout")).toHaveLength(0);
  expect(byTestId(r, "palais-jauge")).toHaveLength(0);
  expect(text(r)).not.toContain("betaGout.");
  TestRenderer.act(() => r.unmount());
});

it("beta-gout : les cinq axes en question et réponse, et la feuille de ce qui les a fait bouger", async () => {
  mockFlags = { "beta-gout": true };
  const r = await render();
  expect(byTestId(r, "palais-gout")).toHaveLength(1);
  const axes = ["racines_horizons", "taniere_nomade", "exigeant_enthousiaste", "foule_secret", "maquis_table"];
  const rows = axes.map((axis) => r.root.findAll((n) => n.props.testID === `palais-axe-${axis}` && typeof n.props.onPress === "function")[0]);
  expect(rows.every(Boolean)).toBe(true);
  // Sans la jauge, pas de « Net à » en tête.
  expect(byTestId(r, "palais-gout-nettete")).toHaveLength(0);
  const json = text(r);
  expect(json).toContain('betaGout.palais.reading_plutot|{\\"pole\\":\\"betaGout.palais.pole.horizons\\"}');
  expect(json).toContain("betaGout.palais.pole.exigeant"); // franc : -0,6
  expect(json).toContain("betaGout.palais.reading_entre"); // Foule ou Secret : 0,05

  const nomade = rows[1]!;
  await TestRenderer.act(async () => { (nomade.props.onPress as () => void)(); });
  expect(byTestId(r, "palais-axe-sheet").length).toBeGreaterThan(0);
  const traces = byTestId(r, "palais-axe-trace");
  // Trois spawts vérifiés lus avec les règles du moteur : deux premiers passages et un retour.
  expect(traces.length).toBe(3);
  const sheet = text(r);
  expect(sheet).toContain("betaGout.palais.trace_retour");
  expect(sheet).toContain("betaGout.palais.source_lu");
  expect(sheet).not.toContain("betaGout.palais.source_dit");
  TestRenderer.act(() => r.unmount());
});

it("beta-jauge : la netteté, ce qui la fait monter, un seul objectif (sous le seuil du %)", async () => {
  mockFlags = { "beta-gout": true, "beta-jauge": true };
  const r = await render();
  expect(byTestId(r, "palais-jauge")).toHaveLength(1);
  expect(byTestId(r, "palais-gout-nettete")).toHaveLength(1);
  expect(byTestId(r, "palais-jauge-objectif-score")).toHaveLength(1);
  const json = text(r);
  expect(json).toContain('betaGout.jauge.title|{\\"percent\\":17}');
  expect(json).toContain('betaGout.jauge.objective_score|{\\"count\\":5}');
  expect(json).toContain("betaGout.jauge.rises");
  TestRenderer.act(() => r.unmount());
});
