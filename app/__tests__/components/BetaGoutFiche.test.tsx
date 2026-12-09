// Bêta 1, bloc « goût visible » : la fiche, drapeau `beta-gout` éteint (fiche de la 63) puis allumé.
// Le lieu est celui de la base du 09/12/2026 qui pose problème : trois avis de démonstration, aucun
// avis réel (comme Sam's : 4,7 en base, `total_reviews = 0`, `sample_size = 3`).

import { type ReactNode } from "react";
// @ts-ignore — react-test-renderer ships JS only
import TestRenderer from "react-test-renderer";
import type { PlaceWithAdn, PlaceReview } from "../../src/lib/data-source";

jest.mock("react-native-safe-area-context", () => {
  const ReactMock = jest.requireActual("react") as typeof import("react");
  const RNMock = jest.requireActual("react-native") as typeof import("react-native");
  const Pass = ({ children }: { children: ReactNode }) => ReactMock.createElement(RNMock.View, null, children);
  return { SafeAreaView: Pass, SafeAreaProvider: Pass, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string, params?: Record<string, unknown>) => params && Object.keys(params).length ? `${key}|${JSON.stringify(params)}` : key }),
}));
let mockParams: { id: string; tab?: string } = { id: "11111111-1111-4111-8111-111111111111" };
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), replace: jest.fn(), canGoBack: () => true, navigate: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("../../src/lib/use-spawter-position", () => ({ useSpawterPosition: () => ({ lat: 5.35, lng: -4.0, source: "gps" }) }));

const seedReview: PlaceReview = {
  id: "seed-1", spawter_id: "x", spawter_display_name: "Alexandre", spawter_avatar_url: null, note_etoiles: 5,
  texte_avis: "Avis de démonstration", photos: [], created_at: "2026-07-28T00:00:00Z", is_seed: true,
} as PlaceReview;
let mockPlace: PlaceWithAdn | null = null;
jest.mock("../../src/lib/data-source", () => ({
  isSupabaseConfigured: false,
  dataSourceMode: "fallback",
  getPlace: jest.fn(() => Promise.resolve(mockPlace)),
  listPlacePhotosFromSpawts: jest.fn(() => Promise.resolve([] as string[])),
  listEditorialReviews: jest.fn(() => Promise.resolve([])),
  listReviewsForPlace: jest.fn(() => Promise.resolve([seedReview])),
  listFeaturedReviewsForPlace: jest.fn(() => Promise.resolve([seedReview])),
  countReviewsForPlace: jest.fn(() => Promise.resolve(3)),
  giveCoupDeCoeur: jest.fn(() => Promise.resolve(null)),
  countCoupsDeCoeurThisMonth: jest.fn(() => Promise.resolve(0)),
  listPlaceEvents: jest.fn(() => Promise.resolve([])),
  listPlacePromotions: jest.fn(() => Promise.resolve([])),
}));

const mockStoreState = {
  spawter: null,
  palais: {
    spawter_id: "s", axe_racines_horizons: 0.6, axe_taniere_nomade: 0.2, axe_exigeant_enthousiaste: 0,
    axe_foule_secret: 0, axe_maquis_table: 0, confidence_score: 0.4, dominant_axes: null, archetype_id: null,
    stade: "explorateur", total_spawts: 12, updated_at: "2026-12-01T00:00:00Z",
  },
  spawts: [] as unknown[],
  savedPlaceIds: new Set<string>(),
  registerSpawt: jest.fn(),
  toggleSaved: jest.fn(() => Promise.resolve(true)),
};
jest.mock("../../src/store/spawter-store", () => ({
  useSpawterStore: (selector: (s: typeof mockStoreState) => unknown) => selector(mockStoreState),
}));
let mockFlags: Record<string, boolean> = {};
jest.mock("../../src/store/feature-flags", () => {
  const ReactMock = jest.requireActual("react") as typeof import("react");
  return {
    useFlag: (code: string) => { const [v] = ReactMock.useState(mockFlags[code] ?? false); return v; },
    useFeatureFlagsStore: { getState: () => ({ hydrate: jest.fn(), flags: mockFlags }) },
  };
});
jest.mock("../../src/lib/guet", () => ({ buildManualSpawt: jest.fn(() => ({ id: "spawt-1" })) }));

import PlaceDetailScreen from "../../app/place/[id]/index";

function seedOnlyPlace(): PlaceWithAdn {
  return {
    id: "11111111-1111-4111-8111-111111111111", name: "Chez Démo", cuisine: ["asiatique"],
    location: { lat: 5.352, lng: -4.0, descriptive_address: "Rue 12", neighborhood: "Zone 4", city: "Abidjan" },
    price: { tier: 1, avg_ticket_xof: null }, hours: {}, phone: null, whatsapp: null, cover_photo_url: null,
    gallery_urls: [], menu_urls: [], signals: [], is_published: true,
    created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
    adn: {
      place_id: "11111111-1111-4111-8111-111111111111", axe_local_international: 0.6, axe_informel_etabli: 0,
      axe_budget_premium: 0, axe_populaire_prive: 0, axe_decontracte_habille: 0.12, confidence_score: 0.13,
      total_reviews: 0, sample_size: 3, adn_revealed: true, weighted_rating: 4.7, updated_at: "2026-12-01T00:00:00Z",
      base_axe_local_international: 0, base_axe_informel_etabli: 0, base_axe_budget_premium: 0,
      base_axe_populaire_prive: 0, base_axe_decontracte_habille: 0,
    },
    rating_display: 4.7, total_spawts: 0,
  } as unknown as PlaceWithAdn;
}

type Node = { type: unknown; props: Record<string, unknown> };
type R = ReturnType<typeof TestRenderer.create>;
const host = (r: R, id: string) => r.root.findAll((n: Node) => typeof n.type === "string" && n.props.testID === id);
const pressable = (r: R, id: string) => r.root.findAll((n: Node) => n.props.testID === id && typeof n.props.onPress === "function")[0];

async function render(): Promise<R> {
  let r!: R;
  await TestRenderer.act(async () => { r = TestRenderer.create(<PlaceDetailScreen />); });
  await TestRenderer.act(async () => { await Promise.resolve(); });
  await TestRenderer.act(async () => { await Promise.resolve(); });
  return r;
}

beforeEach(() => {
  mockPlace = seedOnlyPlace();
  mockParams = { id: "11111111-1111-4111-8111-111111111111" };
  mockStoreState.palais.confidence_score = 0.4;
});
afterEach(() => { mockFlags = {}; });

describe("drapeau éteint : la fiche de la 63", () => {
  it("compte les avis de démonstration dans la note, et garde la pastille %", async () => {
    const r = await render();
    const json = JSON.stringify(r.toJSON());
    // Constat : la 63 montre « ★ 4,7 · 3 avis », faits d'avis de démonstration.
    expect(host(r, "place-note-block").length).toBe(1);
    expect(json).toContain("4,7");
    expect(host(r, "match-score-pour-toi")).toHaveLength(0);
    expect(r.root.findAll((n: Node) => typeof n.props.accessibilityLabel === "string" && (n.props.accessibilityLabel as string).startsWith("a11y.matchScore")).length).toBeGreaterThan(0);
    expect(json).not.toContain("betaGout.");
    TestRenderer.act(() => r.unmount());
  });
  it("garde l'ADN de la 63 dans les infos", async () => {
    mockParams = { ...mockParams, tab: "infos" };
    const r = await render();
    expect(host(r, "adn-postures")).toHaveLength(0);
    TestRenderer.act(() => r.unmount());
  });
});

describe("drapeau allumé : la note d'abord, le % ensuite", () => {
  beforeEach(() => { mockFlags = { "beta-gout": true, "matching-v2": true }; });

  it("sans avis réel, pas de note : « Donne le 1er avis » ; le % petit, sous la note, ouvre « Pourquoi ? »", async () => {
    const r = await render();
    const json = JSON.stringify(r.toJSON());
    expect(host(r, "place-note-invite").length).toBe(1);
    expect(host(r, "place-note-block")).toHaveLength(0);
    expect(json).not.toContain("4,7");
    expect(r.root.findAll((n: Node) => typeof n.props.accessibilityLabel === "string" && (n.props.accessibilityLabel as string).startsWith("a11y.matchScore"))).toHaveLength(0);
    const pill = pressable(r, "match-score-pour-toi");
    expect(pill).toBeDefined();
    await TestRenderer.act(async () => { (pill!.props.onPress as () => void)(); });
    expect(host(r, "match-why-sheet").length).toBe(1);
    for (const row of ["note", "trajet", "gout", "nouveaute", "fraicheur"]) expect(host(r, `match-why-row-${row}`).length).toBe(1);
    const sheet = JSON.stringify(r.toJSON());
    expect(sheet).toContain("betaGout.why.row.note_none");
    expect(sheet).toContain("betaGout.why.row.gout_ailleurs");
    expect(sheet).toContain("betaGout.why.sheet_private");
    // La phrase : le goût (Horizons) et le trajet, jamais la note des avis de démonstration.
    expect(host(r, "match-why-phrase").length).toBe(1);
    expect(sheet).toContain("betaGout.why.trait.horizons");
    TestRenderer.act(() => r.unmount());
  });

  it("sous 0,3 de confiance : aucun %, la note suffit", async () => {
    mockStoreState.palais.confidence_score = 0.2;
    const r = await render();
    expect(pressable(r, "match-score-pour-toi")).toBeUndefined();
    TestRenderer.act(() => r.unmount());
  });

  it("l'ADN en clair dans les infos : chaque posture connue avec sa source, les autres à dire", async () => {
    mockParams = { ...mockParams, tab: "infos" };
    const r = await render();
    expect(host(r, "adn-postures")).toHaveLength(1);
    expect(host(r, "adn-posture-local_international")).toHaveLength(1);
    const json = JSON.stringify(r.toJSON());
    expect(json).toContain("betaGout.adn.source_cuisine");
    // Effleuré par des étiquettes d'avis de démonstration, sans saisie de l'équipe : encore à dire.
    expect(host(r, "adn-inconnu-decontracte_habille")).toHaveLength(1);
    expect(json).toContain('betaGout.adn.confirm|{\\"count\\":0}');
    TestRenderer.act(() => r.unmount());
  });
});
