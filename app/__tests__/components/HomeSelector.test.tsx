const mockOutings = { snapshot: { dismissed: [] } };
jest.mock("../../src/store/outings-store", () => ({ useOutings: () => mockOutings }));
jest.mock("../../src/components/OutingDiscovery", () => ({ EditorialDiscovery: () => null, OutingDiscovery: () => null }));
jest.mock("../../src/components/RapideContent", () => ({
  RapideContent: () => null,
}));
jest.mock("../../src/components/SpotsMap", () => ({ SpotsMap: () => null }));
jest.mock("../../src/components/ExploreCollections", () => ({
  ExploreCollections: () => null,
  DuoEditorial: () => null,
}));
import TestRenderer, { act } from "react-test-renderer";
import HomeD from "../../app/(tabs)";
import { ModeStories } from "../../src/components/ModeStories";
import { HomeEditorial } from "../../src/components/HomeEditorial";
import { HomeHolidayLead, homeHolidayPosters } from "../../src/components/HomeHolidayLead";
import type { HolidayEvent } from "../../src/lib/holiday-season";
import { CarouselNav } from "../../src/components/CarouselNav";
import { FeuilletonRow } from "../../src/components/FeuilletonRow";
import { ThemeProvider } from "../../src/theme/ThemeProvider";
import { listPlaces } from "../../src/lib/data-source";
import {
  EMPTY_PALAIS,
  SAMPLE_SPAWTER,
} from "../../src/data/seed/sample-spawter";
import { selectHomeEditorial } from "../../src/lib/home-editorial";
import type { PlaceWithAdn } from "../../src/lib/data-source";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: require("react-native").View,
}));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useFocusEffect: (effect: () => void) =>
    require("react").useEffect(effect, [effect]),
  useRouter: () => ({ push: mockPush }),
  useLocalSearchParams: () => ({}),
}));
jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("../../src/components/HomeEditorial", () => ({
  HomeEditorial: () => null,
}));
jest.mock("../../src/components/FeuilletonRow", () => ({
  FeuilletonRow: () => null,
}));
jest.mock("../../src/components/EventsWeekRow", () => ({
  EventsWeekRow: () => null,
}));
const mockPosition = { lat: 5.3599, lng: -4.0083, source: "fallback" };
jest.mock("../../src/lib/use-spawter-position", () => ({
  useSpawterPosition: () => mockPosition,
}));
let mockBeta = false;
const mockHoliday = { enabled: false, events: [] as HolidayEvent[], status: "idle", retry: jest.fn() };
jest.mock("../../src/store/holiday-events-store", () => ({ useHolidayEvents: () => mockHoliday }));
jest.mock("../../src/store/feature-flags", () => ({
  ...jest.requireActual("../../src/store/feature-flags"),
  useFlag: (key: string) => mockBeta && key === "beta-accueil",
}));
const mockState = {
  palais: EMPTY_PALAIS,
  spawter: SAMPLE_SPAWTER,
  spawts: [],
  savedPlaceIds: new Set<string>(),
};
jest.mock("../../src/store/spawter-store", () => ({
  useSpawterStore: (select: any) => select(mockState),
}));
let mockPlaces: PlaceWithAdn[] = [];
jest.mock("../../src/lib/use-places", () => ({
  usePlaces: () => ({
    places: mockPlaces,
    loading: false,
    failed: false,
    reload: jest.fn(),
  }),
}));

it("keeps Suggestions mounted and unchanged across independent usages; every feed id, rank and score survives repeated selections and navigation", async () => {
  mockPlaces = await listPlaces();
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(
      <ThemeProvider>
        <HomeD />
      </ThemeProvider>,
    );
  });
  const feed = () => tree.root.findByType(FeuilletonRow).props.places;
  const initial = feed();
  // Build 57 — l'accueil est une liste finie : la liste du bas commence après les trois
  // suggestions, rien ne se charge au défilement, et la page se termine par sa fin de liste.
  expect(tree.root.findByType(FeuilletonRow).props.offset).toBe(3);
  expect(tree.root.findByType(FeuilletonRow).props.autoLoadKey).toBeUndefined();
  expect(tree.root.findAll((n) => typeof n.type === "string" && n.props.testID === "home-scroll-suggestions")[0]!.props.onScroll).toBeUndefined();
  const marks = tree.root.findAll((n) => typeof n.type === "string" && typeof n.props.testID === "string"
    && /^home-(banner-map|banner-palais|grow-the-bande|personalized-feed|feed-end)$/.test(n.props.testID)).map((n) => n.props.testID);
  expect(marks).toEqual(["home-banner-map", "home-banner-palais", "home-grow-the-bande", "home-personalized-feed", "home-feed-end"]);
  const snapshot = initial.map((p: any) => [p.place.id, p.match_score]);
  expect(initial).toHaveLength(mockPlaces.length);
  expect(tree.root.findByType(ModeStories).props.selectedMode).toBe(
    "suggestions",
  );
  const original = selectHomeEditorial(initial, "suggestions");
  for (const mode of [
    "rapide",
    "duo",
    "spots",
    "selections",
    "selections",
    "suggestions",
  ] as const) {
    act(() => tree.root.findByType(ModeStories).props.onModePress(mode));
    expect(feed()).toBe(initial);
    expect(feed().map((p: any) => [p.place.id, p.match_score])).toEqual(
      snapshot,
    );
    expect(tree.root.findByType(HomeEditorial).props.mode).toBe("suggestions");
    expect(
      tree.root.findByProps({ testID: "home-panel-suggestions" }).props.style
        .display,
    ).toBe(mode === "suggestions" ? "flex" : "none");
  }
  expect(selectHomeEditorial(feed(), "suggestions")).toEqual(original);
  expect(selectHomeEditorial(initial, "selections")).toEqual([]);
  act(() => tree.root.findByType(HomeEditorial).props.onPlacePress(initial[0]));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: "/place/[id]",
    params: { id: initial[0].place.id, ref: "feed" },
  });
  expect(feed()).toBe(initial);
  act(() => tree.unmount());
});

const now = new Date("2026-12-23T12:00:00Z");
function event(day: number, poster: string, status: HolidayEvent["status"] = "confirmed"): HolidayEvent {
  return {
    id: String(day), title: `Sortie du ${day}`, place_id: "a",
    starts_at: `2026-12-${day}T12:00:00Z`, ends_at: `2026-12-${day}T16:00:00Z`,
    image_url: `https://example.org/${poster}.jpg`, status, source: "Organisateur",
    kind: "brunch", verified_at: "2026-12-20T00:00:00Z",
    places: { name: "Le jardin", neighborhood: "Riviera" },
  };
}

it("classe les affiches datées, dédouble les programmes récurrents et écarte les sorties indisponibles", () => {
  const events = [event(26, "weekly"), event(28, "weekly"), event(31, "newyear"),
    event(21, "expired"), event(24, "eve"), event(25, "noel"), event(27, "cancelled", "cancelled"),
    event(29, "pending", "tentative"), event(30, "full", "sold_out")];
  expect(homeHolidayPosters(events, now).map(e => e.id)).toEqual(["24", "25", "31", "26"]);
  expect(homeHolidayPosters(events, new Date("2026-12-26T11:00:00Z"))[0]?.id).toBe("26");
  expect(homeHolidayPosters(events, new Date("2026-12-31T20:00:00Z"))).toEqual([]);
  const featured = { ...event(31, "special"), holiday_featured_until: "2026-12-31T16:00:00Z" };
  expect(homeHolidayPosters([...events, featured], now)[0]).toBe(featured);
});

it("ouvre la Une sur une affiche entière puis donne accès à la bonne sortie, au programme et aux adresses", async () => {
  jest.useFakeTimers({ now });
  mockBeta = true;
  mockHoliday.enabled = true;
  mockHoliday.status = "ready";
  mockHoliday.events = [event(24, "eve"), event(25, "noel")];
  mockPush.mockClear();
  let tree: TestRenderer.ReactTestRenderer | undefined;
  try {
    mockPlaces = await listPlaces();
    const render = () => <ThemeProvider><HomeD /></ThemeProvider>;
    await act(async () => { tree = TestRenderer.create(render()); });
    const root = tree!.root;
    const lead = () => root.findByType(HomeHolidayLead);
    const ids = root.findAll(n => typeof n.type === "string" && !!n.props.testID).map(n => n.props.testID);
    expect(ids.indexOf("home-holiday-lead")).toBeGreaterThan(-1);
    expect(ids.indexOf("home-holiday-lead")).toBeLessThan(ids.indexOf("home-suggestions-area"));
    expect(ids).not.toContain("holiday-home-tile");
    const find = (id: string) => lead().findByProps({ testID: "home-holiday-" + id });
    expect(find("art").props.resizeMode).toBe("contain");
    expect(find("art").props.source.uri).toBe(mockHoliday.events[0]!.image_url);
    expect(find("places").props.onPress).toBeDefined();
    act(() => lead().findByType(CarouselNav).props.onNext());
    expect(find("art").props.source.uri).toBe(mockHoliday.events[1]!.image_url);
    expect(find("place").props.children).toBe("Le jardin · Riviera");
    expect(find("date").props.children).toContain("25");
    expect(find("date").props.children).not.toContain("12:00");
    act(() => find("open").props.onPress());
    act(() => find("agenda").props.onPress());
    expect(mockPush.mock.calls).toEqual([
      [{ pathname: "/fetes/[id]", params: { id: "25", day: "2026-12-25" } }],
      [{ pathname: "/fetes", params: { day: "2026-12-25", view: "list" } }],
    ]);
    act(() => find("art").props.onError());
    expect(find("no-image")).toBeDefined();
    expect(find("open").props.onPress).toBeDefined();
    for (const [enabled, status, events] of [
      [true, "offline", mockHoliday.events], [true, "ready", []], [false, "ready", mockHoliday.events],
    ] as const) {
      Object.assign(mockHoliday, { enabled, status, events });
      await act(async () => { tree!.update(render()); });
      expect(root.findAllByType(HomeHolidayLead)).toHaveLength(0);
      expect(root.findByType(HomeEditorial)).toBeDefined();
    }
  } finally {
    if (tree) act(() => tree!.unmount());
    mockBeta = false;
    Object.assign(mockHoliday, { enabled: false, status: "idle", events: [] });
    jest.useRealTimers();
  }
});

it("ouvre un festival déjà commencé à la date du jour depuis la Une", async () => {
  jest.useFakeTimers({ now });
  const festival = { ...event(20, "festival"), ends_at: "2026-12-23T00:00:00Z", program: true,
    time_known: false, multiple_days: true, place_id: null };
  const onOpen = jest.fn();
  const onAgenda = jest.fn();
  let tree: TestRenderer.ReactTestRenderer | undefined;
  try {
    await act(async () => {
      tree = TestRenderer.create(<ThemeProvider><HomeHolidayLead panelHeight={560}
        events={homeHolidayPosters([festival], now)} onOpen={onOpen} onAgenda={onAgenda} /></ThemeProvider>);
    });
    const lead = tree!.root.findByType(HomeHolidayLead);
    expect(lead.findByProps({ testID: "home-holiday-date" }).props.children).toContain("23");
    act(() => lead.findByProps({ testID: "home-holiday-open" }).props.onPress());
    act(() => lead.findByProps({ testID: "home-holiday-agenda" }).props.onPress());
    expect(onOpen).toHaveBeenCalledWith(festival.id, "2026-12-23");
    expect(onAgenda).toHaveBeenCalledWith("2026-12-23");
  } finally {
    if (tree) act(() => tree!.unmount());
    jest.useRealTimers();
  }
});
