import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Alert, Text } from "react-native";
import { cost, newActivity, newVacation, type Vacation, type EventIdea } from "../../src/lib/vacation";
import { Action, Field } from "../../src/components/fetes/Controls";
import { Button } from "../../src/components/primitives/Button";

let mockOwner = "test-owner";
let mockPlan: Vacation;
let mockParams: Record<string, string>;
let mockEvents: EventIdea[];
const mockArticles = jest.fn();
const mockSave = jest.fn((plan: Vacation) => { mockPlan = plan; });
const mockSpeech = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();
const mockCanGoBack = jest.fn(() => true);
const mockReplace = jest.fn();
const mockVacation = jest.fn(() => ({ plan: mockPlan, status: "local", save: mockSave }));
const now = new Date("2026-12-19T09:00:00Z");
const event: EventIdea = { id: "one", place_id: "place", places: { name: "Le lieu" },
  title: "Brunch", starts_at: "2026-12-25T11:30:00Z", source: "holiday", status: "confirmed", adult_xof: 13000 };

jest.mock("../../assets/editorial/vacances-abidjan.png", () => 1, { virtual: true });
jest.mock("expo-crypto", () => ({ randomUUID: () => "test-trip" }));
jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: jest.requireActual("react-native").View }));
jest.mock("@react-native-community/datetimepicker", () => () => null);
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (s: string) => s }) }));
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: mockBack, canGoBack: mockCanGoBack, replace: mockReplace }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock("../../src/store/spawter-store", () => ({
  useSpawterStore: (select: (s: unknown) => unknown) => select({ spawter: mockOwner ? { id: mockOwner } : null, spawts: [], savedPlaceIds: new Set() }),
}));
jest.mock("../../src/store/vacation-store", () => ({ useVacation: () => mockVacation() }));
jest.mock("../../src/lib/vacation-events", () => ({ useVacationEvents: () => ({ events: mockEvents, seasonal: true }) }));
jest.mock("../../src/lib/announcements", () => ({ listAnnouncements: (id?: string) => mockArticles(id) }));
jest.mock("../../src/lib/content-sync", () => ({ useContentRevision: () => 0 }));
jest.mock("../../src/lib/use-places", () => ({ usePlaces: () => ({ places: [] }) }));
jest.mock("../../src/store/outings-store", () => ({ useOutings: () => ({ snapshot: { items: [] } }) }));
jest.mock("../../src/lib/moka-says", () => ({ mokaSays: (...values: unknown[]) => mockSpeech(...values) }));

import VacationScreen from "../../app/vacances";
let screen: TestRenderer.ReactTestRenderer;
async function mount() {
  await act(async () => { screen = TestRenderer.create(<VacationScreen />); });
}
const actions = (label: string) => screen.root.findAllByType(Action).filter(x => x.props.label === "vacancesPlus." + label);
const tap = async (label: string) => { await act(async () => actions(label)[0]!.props.onPress()); };
const field = async (id: string, value: string) => {
  const target = screen.root.findAllByType(Field).find(x => x.props.testID === id);
  await act(async () => target!.props.update(value));
};
const save = async () => { await act(async () => {
  const button = screen.root.findByType(Button);
  expect(button.props.disabled).toBe(false);
  button.props.onPress();
}); };

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(now);
  jest.clearAllMocks();
  mockOwner = "test-owner";
  mockPlan = newVacation(now);
  mockParams = {};
  mockArticles.mockResolvedValue([]);
  mockEvents = [event];
});
afterEach(async () => {
  await act(async () => { screen?.unmount(); });
  jest.useRealTimers();
});

it.each<[Record<string, string>, string, string]>([
  [{}, "title", "login"],
  [{ tab: "badges" }, "festive", "loginChallenges"],
  [{ articleId: "p1", idea: "Cara — Cocody" }, "planTitle", "loginPlan"],
  [{ eventId: "one", day: "2026-12-25" }, "planTitle", "loginPlan"],
])("donne le motif de connexion adapté à %j sans charger ni modifier de planning", async (params, title, reason) => {
  mockOwner = "";
  mockParams = params;
  await mount();
  const cover = screen.root.findByProps({ testID: "vacation-cover" });
  expect(cover.props.style).toMatchObject({ width: "100%", height: "100%" });
  expect(cover.parent?.props.style).toMatchObject({ aspectRatio: 2, overflow: "hidden" });
  const labels = screen.root.findAllByType(Text).map(n => n.props.children);
  expect(labels).toEqual(expect.arrayContaining(["vacancesPlus." + title, "vacancesPlus." + reason]));
  await tap("signIn");
  expect(mockPush).toHaveBeenCalledWith("/(onboarding)/bienvenue");
  const back = screen.root.findAllByType(Action).find(a => a.props.label === "holidays.back")!;
  await act(async () => back.props.onPress());
  expect(mockBack).toHaveBeenCalledTimes(1);
  expect(mockReplace).not.toHaveBeenCalled();
  expect(mockVacation).not.toHaveBeenCalled();
  expect(mockArticles).not.toHaveBeenCalled();
  expect(mockSave).not.toHaveBeenCalled();
});

it("revient à la connexion depuis un lien direct sans historique", async () => {
  mockOwner = "";
  mockCanGoBack.mockReturnValueOnce(false);
  await mount();
  const back = screen.root.findAllByType(Action).find(a => a.props.label === "holidays.back")!;
  await act(async () => back.props.onPress());
  expect(mockReplace).toHaveBeenCalledWith("/(onboarding)/bienvenue");
  expect(mockBack).not.toHaveBeenCalled();
});

it("gère une sortie privée, un budget et un passage en plan B sans dépense en double", async () => {
  await mount();
  await tap("period");
  await field("trip-limit", "20000");
  await save();
  expect(mockPlan.budget).toBe(20000);
  await tap("add");
  expect(screen.root.findByType(Button).props.disabled).toBe(true);
  await field("trip-name", "Goûter");
  await field("trip-cost", "3 500");
  await save();
  expect(mockPlan.items).toMatchObject([{ title: "Goûter", estimate: 3500, day: "2026-12-19" }]);
  expect(mockSpeech).toHaveBeenCalled();
  await tap("update");
  await tap("alternative");
  await save();
  expect(mockPlan.items).toMatchObject([{ alternative: true }]);
  await tap("update");
  const remove = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await tap("remove");
  expect(mockPlan.items).toHaveLength(1);
  await act(async () => remove.mock.calls[0]?.[2]?.[1]?.onPress?.());
  expect(mockPlan.items).toHaveLength(0);
  remove.mockRestore();
});

it("ouvre la séance précise du lien, attend la confirmation et rejoint les défis", async () => {
  mockParams = { day: "2026-12-25", eventId: "one" };
  await mount();
  expect(mockSave).not.toHaveBeenCalled();
  await save();
  expect(mockPlan.items).toMatchObject([{ day: "2026-12-25", time: "11:30", title: "Brunch", ticket: { adult: 13000 } }]);
  await tap("tab.badges");
  expect(actions("how")).toHaveLength(4);
  await tap("how");
  await tap("organize");
  expect(actions("add")).toHaveLength(1);
});

it("ne substitue pas une autre date à un lien périmé", async () => {
  mockParams = { day: "2026-12-24", eventId: "one" };
  await mount();
  expect(screen.root.findAllByType(Button)).toHaveLength(0);
  expect(mockSave).not.toHaveBeenCalled();
});

it.each([true, false])("propose une activité personnelle modifiable et sans billet, heure connue %s", async known => {
  mockParams = { day: "2026-12-25", eventId: "one" };
  mockEvents = [{ ...event, program: true, place_id: null, time_known: known, status: "tentative" }];
  await mount();
  expect(mockSave).not.toHaveBeenCalled();
  expect(JSON.stringify(screen.toJSON())).toContain("vacancesPlus.warn.tentative");
  await field("trip-name", "Mon brunch");
  await save();
  expect(mockPlan.items).toMatchObject([{ day: "2026-12-25", time: known ? "11:30" : null,
    title: "Mon brunch", place: "Le lieu", placeId: null, source: "personal", sourceId: event.id,
    ticket: null, booking: "none" }]);
  await tap("details");
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/fetes/[id]", params: { id: "one", day: "2026-12-25" } });
});

it("ne propose aucune séance complète, puis ouvre le détail et planifie une idée disponible", async () => {
  mockParams = { tab: "ideas" };
  mockEvents = [event, { ...event, id: "deux", status: "sold_out" }];
  await mount();
  expect(actions("plan")).toHaveLength(1);
  await tap("details");
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/fetes/[id]", params: { id: "one", day: "2026-12-25" } });
  await tap("plan");
  await save();
  expect(mockPlan.items).toHaveLength(1);
});

it("efface le brouillon affiché quand le compte change", async () => {
  await mount();
  await tap("add");
  await field("trip-name", "Ma surprise");
  mockOwner = "other";
  await act(async () => { screen.update(<VacationScreen />); });
  expect(screen.root.findAllByType(Field)).toHaveLength(0);
  expect(mockSave).not.toHaveBeenCalled();
});

it("célèbre la troisième journée, puis rend la main sur les défis", async () => {
  mockPlan.items = ["2026-12-20", "2026-12-21"].map(day => ({ ...newActivity(day, day), title: "Pique-nique" }));
  await mount();
  await tap("add");
  await field("trip-name", "Brunch");
  await save();
  await tap("festive");
  expect(actions("won")).toHaveLength(1);
  expect(actions("how")).toHaveLength(3);
});

it.each([7000, null])("enregistre les places du groupe et le coût réel lorsque le tarif enfant vaut %s", async child => {
  mockEvents = [{ ...event, child_xof: child, image_url: "https://example.org/agenda.jpg" }];
  mockParams = { day: "2026-12-25", eventId: event.id };
  await mount();
  const childPlus = screen.root.findAllByType(Action).find(b =>
    b.props.accessibleLabel?.startsWith("vacancesPlus.kids") && b.props.label === "+");
  await act(async () => childPlus!.props.onPress());
  await save();
  expect(mockPlan.items[0]?.children).toBe(1);
  expect(cost(mockPlan.items[0]!)).toBe(child === null ? null : 20000);
  const row = screen.root.findByProps({ testID: "trip-row-test-trip" });
  expect(row.findAll(n => n.props.source?.uri === mockEvents[0]?.image_url).length).toBeGreaterThan(0);
  await act(async () => row.props.onPress());
  expect(screen.root.findAllByProps({ testID: "trip-entry-total" }).length).toBeGreaterThan(0);
});

it("ouvre le brouillon du répertoire sans supposer de tarif, de lieu ni de réservation", async () => {
  const idea = "Casa Baobab — Marcory et la Zone 4";
  mockParams = { articleId: "p1", idea };
  mockArticles.mockResolvedValue([{ id: "p1", title: "Non confirmé · Répertoire des sorties (1/2)", body: idea + " · Non confirmé" }]);
  await mount();
  expect(mockArticles).toHaveBeenCalledWith("p1");
  expect(mockSave).not.toHaveBeenCalled();
  expect(screen.root.findAllByProps({ testID: "trip-entry" }).length).toBeGreaterThan(0);
  await save();
  expect(mockPlan.items).toMatchObject([{ title: idea, day: "2026-12-19", source: "article", sourceId: "p1",
    time: null, ticket: null, placeId: null, booking: "none", estimate: null }]);
});

it("un nom absent du répertoire ne peut pas ouvrir un brouillon", async () => {
  mockParams = { articleId: "p1", idea: "introuvable" };
  mockArticles.mockResolvedValue([{ id: "p1", title: "Non confirmé · Répertoire des sorties (1/2)", body: "Autre nom · Non confirmé" }]);
  await mount();
  expect(screen.root.findAllByProps({ testID: "trip-entry" })).toHaveLength(0);
  expect(mockSave).not.toHaveBeenCalled();
});
