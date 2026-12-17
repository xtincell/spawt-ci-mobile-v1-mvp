// Bêta 1 — l'accueil avec ses puces (drapeau `beta-ambiances`), puis sans (accueil de la 63).
const mockOutings = { snapshot: { dismissed: [] } };
jest.mock("../../src/store/outings-store", () => ({ useOutings: () => mockOutings }));
jest.mock("../../src/components/OutingDiscovery", () => ({ EditorialDiscovery: () => null, OutingDiscovery: () => null }));
jest.mock("../../src/components/RapideContent", () => ({ RapideContent: () => null }));
jest.mock("../../src/components/SpotsMap", () => ({ SpotsMap: () => null }));
jest.mock("../../src/components/ExploreCollections", () => ({ ExploreCollections: () => null, DuoEditorial: () => null }));
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: require("react-native").View }));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options && Object.keys(options).length ? `${key} ${JSON.stringify(options)}` : key,
  }),
}));
jest.mock("expo-router", () => ({
  useFocusEffect: (effect: () => void) => require("react").useEffect(effect, [effect]),
  useRouter: () => ({ push: jest.fn(), navigate: jest.fn() }),
  useLocalSearchParams: () => ({}),
}));
jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("../../src/components/HomeEditorial", () => ({ HomeEditorial: () => null }));
jest.mock("../../src/components/FeuilletonRow", () => ({ FeuilletonRow: () => null }));
jest.mock("../../src/components/EventsWeekRow", () => ({ EventsWeekRow: () => null }));
const mockPosition = { lat: 5.3599, lng: -4.0083, source: "fallback" };
jest.mock("../../src/lib/use-spawter-position", () => ({ useSpawterPosition: () => mockPosition }));
let mockFlagOn = false;
jest.mock("../../src/store/feature-flags", () => ({
  ...jest.requireActual("../../src/store/feature-flags"),
  useFlag: (code: string) => code === "beta-ambiances" && mockFlagOn,
}));
const mockState = {
  palais: require("../../src/data/seed/sample-spawter").EMPTY_PALAIS,
  spawter: require("../../src/data/seed/sample-spawter").SAMPLE_SPAWTER,
  spawts: [],
  savedPlaceIds: new Set<string>(),
};
jest.mock("../../src/store/spawter-store", () => ({ useSpawterStore: (select: (s: unknown) => unknown) => select(mockState) }));
let mockPlaces: unknown[] = [];
jest.mock("../../src/lib/use-places", () => ({
  usePlaces: () => ({ places: mockPlaces, loading: false, failed: false, reload: jest.fn() }),
}));
const mockNoAmbiance = {};
let mockAmbiances: Record<string, string[]> = mockNoAmbiance;
const mockAmbianceReads: boolean[] = [];
jest.mock("../../src/lib/place-ambiances", () => ({
  usePlaceAmbiances: (enabled: boolean) => {
    mockAmbianceReads.push(enabled);
    return enabled ? mockAmbiances : mockNoAmbiance;
  },
}));

import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import HomeD from "../../app/(tabs)";
import { HomeEditorial } from "../../src/components/HomeEditorial";
import { FeuilletonRow } from "../../src/components/FeuilletonRow";
import { ThemeProvider } from "../../src/theme/ThemeProvider";
import { listPlaces, type PlaceWithAdn } from "../../src/lib/data-source";
import type { DayOfWeek, OpeningSlot } from "../../src/types/place";

const DAYS: DayOfWeek[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const week = (slots: OpeningSlot[]) => Object.fromEntries(DAYS.map((d) => [d, slots])) as Record<DayOfWeek, OpeningSlot[]>;
/** Ouvert à toute heure (le second créneau passe minuit, donc « tard » aussi) : le test ne dépend pas de l'horloge. */
const ALWAYS = week([{ open: "00:00", close: "12:00" }, { open: "12:00", close: "00:00" }]);
const NEVER = week([]);

let tree: ReactTestRenderer;
let ids: string[] = [];
beforeEach(async () => {
  mockFlagOn = false;
  mockAmbiances = mockNoAmbiance;
  mockAmbianceReads.length = 0;
  // Six lieux ouverts (0 à 5), les autres fermés.
  mockPlaces = (await listPlaces()).map((p: PlaceWithAdn, i: number) => ({ ...p, hours: i < 6 ? ALWAYS : NEVER }));
  ids = (mockPlaces as PlaceWithAdn[]).map((p) => p.id);
});
afterEach(() => {
  if (tree) act(() => tree.unmount());
});

async function renderHome() {
  await act(async () => {
    tree = TestRenderer.create(<ThemeProvider><HomeD /></ThemeProvider>);
  });
}
const byTestID = (id: string) => tree.root.findAll((n) => typeof n.type === "string" && n.props.testID === id);
const press = (id: string) => {
  const target = tree.root.findAll((n) => n.props.testID === id && typeof n.props.onPress === "function")[0];
  if (!target) throw new Error(`introuvable : ${id}`);
  act(() => target.props.onPress());
};
const editorial = () => tree.root.findAllByType(HomeEditorial)[0]?.props.ranked as { place: { id: string } }[] | undefined;
const feed = () => tree.root.findAllByType(FeuilletonRow)[0]?.props.places as { place: { id: string } }[] | undefined;
const chipOrder = () =>
  tree.root
    .findAll((n) => typeof n.props.testID === "string" && /^home-chip-[a-z-]+$/.test(n.props.testID) && typeof n.props.onPress === "function")
    .map((n) => (n.props.testID as string).slice("home-chip-".length));
const selected = (chip: string) =>
  tree.root.findAll((n) => n.props.testID === `home-chip-${chip}` && typeof n.props.onPress === "function")[0]!.props.accessibilityState.selected;

it("drapeau éteint : l'accueil de la 63, sans puce ni lecture des ambiances", async () => {
  await renderHome();
  expect(byTestID("home-ambiance-chips")).toHaveLength(0);
  expect(mockAmbianceReads.every((enabled) => enabled === false)).toBe(true);
  expect(editorial()).toHaveLength(ids.length);
  expect(feed()).toBe(editorial());
  expect(tree.root.findByType(FeuilletonRow).props.offset).toBe(3);
});

it("drapeau allumé, sans la vue des ambiances : seules les puces des horaires", async () => {
  mockFlagOn = true;
  await renderHome();
  expect(chipOrder()).toEqual(["ouvert", "ferme-tard"]);
  expect(byTestID("home-chip-open-dot")).toHaveLength(1);
});

it("drapeau allumé : les puces recalculent les suggestions et les dix adresses, et le Chat parle quand rien ne répond", async () => {
  mockFlagOn = true;
  mockAmbiances = { [ids[0]!]: ["terrasse"], [ids[1]!]: ["terrasse", "tete-a-tete"], [ids[7]!]: ["maquis"] };
  await renderHome();
  const initial = feed();
  // L'ordre de la liste (rankPlaces puis ouverts d'abord) : les puces filtrent sans le refaire.
  const rankedIds = initial!.map((p) => p.place.id);
  const keep = (wanted: string[]) => rankedIds.filter((id) => wanted.includes(id));
  // L'ordre de la maquette, et seulement ce qu'un lieu porte.
  expect(chipOrder()).toEqual(["ouvert", "tete-a-tete", "maquis", "terrasse", "ferme-tard"]);

  // « Ouvert maintenant » : six lieux ouverts ; la liste des dix suit les trois suggestions.
  press("home-chip-ouvert");
  expect(selected("ouvert")).toBe(true);
  expect(byTestID("home-chip-ouvert-check").length).toBeGreaterThan(0);
  expect(byTestID("home-chip-open-dot")).toHaveLength(0);
  expect(editorial()!.map((p) => p.place.id)).toEqual(keep(ids.slice(0, 6)));
  expect(feed()!.map((p) => p.place.id)).toEqual(keep(ids.slice(0, 6)));

  // + « Terrasse » : deux lieux, tous dans les suggestions ; les dix adresses ne les répètent pas.
  press("home-chip-terrasse");
  expect(editorial()!.map((p) => p.place.id)).toEqual(keep([ids[0]!, ids[1]!]));
  expect(feed()).toBeUndefined();
  expect(byTestID("home-personalized-feed")).toHaveLength(0);

  // + « Ambiance maquis » : aucun lieu ne réunit tout ça. Le Chat le dit, sans rouge, avec des sorties.
  press("home-chip-maquis");
  expect(editorial()).toBeUndefined();
  expect(byTestID("home-ambiance-zero")).toHaveLength(1);
  const said = JSON.stringify(tree.root.findAll((n) => n.props.testID === "home-ambiance-zero-said")[0]!.props.children);
  expect(said).toContain("betaAmbiances.zero_together");
  expect(said).toContain("ambiances.terrasse");
  expect(said).toContain("ambiances.maquis");
  expect(said).not.toContain("open_now");
  expect(byTestID("home-ambiance-exit-maquis")).toHaveLength(1);
  expect(byTestID("home-ambiance-exit-all")).toHaveLength(1);
  expect(byTestID("home-ambiance-exit-terrasse")).toHaveLength(0); // le retirer ne rendrait rien

  // Retirer la puce qui bloque rend les deux lieux.
  press("home-ambiance-exit-maquis");
  expect(byTestID("home-ambiance-zero")).toHaveLength(0);
  expect(selected("maquis")).toBe(false);
  expect(editorial()).toHaveLength(2);

  // « Ambiance maquis » seule avec « Ouvert » : le lieu existe mais il est fermé ; « Ouvert » d'abord.
  press("home-chip-terrasse");
  press("home-chip-maquis");
  const closed = JSON.stringify(tree.root.findAll((n) => n.props.testID === "home-ambiance-zero-said")[0]!.props.children);
  expect(closed).toContain("betaAmbiances.zero_closed");
  const exits = tree.root
    .findAll((n) => typeof n.props.testID === "string" && n.props.testID.startsWith("home-ambiance-exit-") && typeof n.props.onPress === "function")
    .map((n) => n.props.testID);
  expect(exits).toEqual(["home-ambiance-exit-ouvert", "home-ambiance-exit-maquis", "home-ambiance-exit-all"]);

  // « Tout retirer » : la liste d'avant, la même.
  press("home-ambiance-exit-all");
  expect(byTestID("home-ambiance-zero")).toHaveLength(0);
  expect(feed()).toBe(initial);
  expect(chipOrder().every((chip) => selected(chip) === false)).toBe(true);
});
