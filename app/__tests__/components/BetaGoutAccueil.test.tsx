// Bêta 1, bloc « goût visible » : la carte d'accueil, drapeau `beta-gout` éteint puis allumé.
// Allumé : la note ne compte que les avis réels (sans avis réel, « Donne le 1er avis »), et la
// raison du Chat apparaît quand le Palais est net ; jamais de % sur la carte.

import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import type { PlaceReview } from "../../src/lib/data-source";
import type { PlaceWithScore } from "../../src/lib/matching";

jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }), useLocalSearchParams: () => ({}) }));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string, o?: Record<string, unknown>) => o && Object.keys(o).length ? `${key} ${JSON.stringify(o)}` : key }),
}));
const seedReview = { id: "seed-1", spawter_id: "x", spawter_display_name: "Alexandre", spawter_avatar_url: null, note_etoiles: 5,
  texte_avis: "Démonstration.", photos: [], created_at: "2026-07-28T00:00:00Z", is_seed: true } as PlaceReview;
jest.mock("../../src/lib/data-source", () => ({
  isSupabaseConfigured: false,
  listReviewsForPlace: () => Promise.resolve([seedReview]),
}));
jest.mock("../../src/components/OutingActions", () => ({ OutingActions: () => null }));
let mockFlags: Record<string, boolean> = {};
jest.mock("../../src/store/feature-flags", () => ({
  useFlag: (code: string) => mockFlags[code] ?? false,
  useFeatureFlagsStore: { getState: () => ({ flags: mockFlags }) },
}));
const mockState = {
  palais: { spawter_id: "s", axe_racines_horizons: 0.6, axe_taniere_nomade: 0, axe_exigeant_enthousiaste: 0, axe_foule_secret: 0,
    axe_maquis_table: 0, confidence_score: 0.4, dominant_axes: null, archetype_id: null, stade: "explorateur", total_spawts: 12, updated_at: "x" },
  spawts: [] as unknown[],
  savedPlaceIds: new Set<string>(),
};
jest.mock("../../src/store/spawter-store", () => ({
  useSpawterStore: (selector: (s: typeof mockState) => unknown) => selector(mockState),
}));

import { ThemeProvider } from "../../src/theme/ThemeProvider";
import { HomePlaceCard } from "../../src/components/HomePlaceCard";
import { forgetPlaceFaces } from "../../src/lib/place-faces";
import { SEED_PLACES } from "../../src/data/seed/places";

const seed = SEED_PLACES[0]!;
// Comme Sam's le 09/12/2026 : trois avis de démonstration, aucun avis réel.
const item: PlaceWithScore = {
  place: { ...seed, id: "demo", name: "Chez Démo", cuisine: ["asiatique"] },
  adn: { ...seed.adn, place_id: "demo", axe_local_international: 0.6, weighted_rating: 4.7, total_reviews: 0, sample_size: 3 },
  raw_score: 0.8, match_score: 88, distance_km: 0.5,
};

let tree: ReactTestRenderer;
const render = async (card: PlaceWithScore) => {
  await act(async () => {
    tree = TestRenderer.create(<ThemeProvider><HomePlaceCard item={card} index={0} width={340} hasGps onPress={jest.fn()}
      onOpenReviews={jest.fn()} placement="adresse" /></ThemeProvider>);
  });
  await act(async () => { await Promise.resolve(); });
  return tree;
};
const byId = (testID: string) => tree.root.findAll((n) => typeof n.type === "string" && n.props.testID === testID);
afterEach(() => { if (tree) act(() => tree.unmount()); forgetPlaceFaces(); mockFlags = {}; });

it("drapeau éteint : la carte de la 63 (visages des avis de démonstration, aucune raison)", async () => {
  await render(item);
  expect(byId("home-card-faces-demo").length).toBe(1);
  expect(byId("home-card-first-review-demo")).toHaveLength(0);
  expect(byId("home-card-reason-demo")).toHaveLength(0);
});

it("drapeau allumé : sans avis réel, « Donne le 1er avis » ; la raison du Chat, sans %", async () => {
  mockFlags = { "beta-gout": true, "matching-v2": true };
  await render(item);
  expect(byId("home-card-first-review-demo").length).toBe(1);
  expect(byId("home-card-faces-demo")).toHaveLength(0);
  expect(byId("home-card-reason-demo").length).toBe(1);
  const json = JSON.stringify(tree.toJSON());
  expect(json).toContain("betaGout.why.home_reason");
  // Ni % sur la carte, ni la note faite d'avis de démonstration.
  expect(json).not.toContain("betaGout.why.pill_label");
  expect(json).not.toContain("a11y.matchScore");
  expect(json).not.toContain("4,7");
});

it("drapeau allumé, Palais flou : pas de raison, la note suffit", async () => {
  mockFlags = { "beta-gout": true };
  mockState.palais.confidence_score = 0.1;
  await render({ ...item, adn: { ...item.adn, weighted_rating: 3.7, total_reviews: 1, sample_size: 1 } });
  expect(byId("home-card-reason-demo")).toHaveLength(0);
  expect(JSON.stringify(tree.toJSON())).toContain("3,7");
  mockState.palais.confidence_score = 0.4;
});
