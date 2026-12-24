import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { HolidayButton, HolidayEventCard } from "../../src/components/HolidayCalendar";
import { Action } from "../../src/components/fetes/Controls";
import { holidayEventSchema } from "../../src/lib/holiday-season";
import HolidayAgendaScreen from "../../app/fetes";

const mockPush = jest.fn();
const mockDay = "2026-12-25";
let mockView: string | undefined;
let mockBeta = true;
const mockEvent = holidayEventSchema.parse({
  id: "10000000-0000-4000-8000-000000000001", place_id: "10000000-0000-4000-8000-000000000002",
  title: "Marché de Noël", places: { name: "La lagune" },
  starts_at: "2026-12-24T10:00:00Z", ends_at: "2026-12-26T18:00:00Z",
  verified_at: "2026-12-19T10:00:00Z", source: "Programme fictif", image_url: "https://example.org/noel.jpg",
  kind: "table", status: "tentative", adult_xof: 0,
});
let mockEvents = [mockEvent];
jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: jest.requireActual("react-native").View }));
jest.mock("expo-router", () => ({ useLocalSearchParams: () => ({ day: mockDay, view: mockView }), useRouter: () => ({ push: mockPush }) }));
jest.mock("../../src/store/holiday-events-store", () => ({
  useHolidayEvents: () => ({ enabled: true, events: mockEvents, status: "ready" }),
}));
jest.mock("../../src/store/feature-flags", () => ({ useFlag: () => mockBeta }));
jest.mock("@react-native-community/datetimepicker", () => () => null);
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string, props?: { title?: string }) => props?.title || key }),
}));

let ui: TestRenderer.ReactTestRenderer;
beforeEach(() => { mockPush.mockClear(); mockBeta = true; mockView = undefined; mockEvents = [mockEvent]; });
afterEach(async () => { await act(async () => ui?.unmount()); });
const render = async () => { await act(async () => { ui = TestRenderer.create(<HolidayAgendaScreen />); }); };
const targetOfCard = () => {
  const targets = ui.root.findByType(HolidayEventCard).findAll((node: TestRenderer.ReactTestInstance) =>
    typeof node.props.onPress === "function" && node.props.accessibilityRole === "button");
  expect(targets).toHaveLength(1);
  return targets[0]!;
};

it.each([true, false])("la photo et le nom ouvrent la séance choisie en une seule action, bêta %s", async beta => {
  mockBeta = beta;
  await render();
  const target = targetOfCard();
  for (const label of [mockEvent.title, "25 décembre", mockEvent.places.name, "holidays.free", "holidays.status.tentative"])
    expect(target.props.accessibilityLabel).toContain(label);
  expect(target.findAll((node: TestRenderer.ReactTestInstance) => node.props.source?.uri === mockEvent.image_url).length).toBeGreaterThan(0);
  const labels = target.findAll((node: TestRenderer.ReactTestInstance) => typeof node.props.children === "string")
    .map((node: TestRenderer.ReactTestInstance) => node.props.children);
  expect(labels).toContain(mockEvent.title);
  expect(labels.includes("betaHome.event_open")).toBe(beta);
  await act(async () => target.props.onPress());
  expect(mockPush.mock.calls).toEqual([[{ pathname: "/fetes/[id]", params: { id: mockEvent.id, day: mockDay } }]]);
});

it("la liste ouvre le programme sans imposer le jour du calendrier, le planning et les défis restent indépendants", async () => {
  await render();
  const list = ui.root.findAllByType(HolidayButton).find((b: TestRenderer.ReactTestInstance) => b.props.children === "holidays.list");
  await act(async () => list!.props.onPress());
  expect(mockPush).not.toHaveBeenCalled();
  await act(async () => targetOfCard().props.onPress());
  for (const button of ui.root.findAllByType(Action)) await act(async () => button.props.onPress());
  expect(mockPush.mock.calls).toEqual([
    [{ pathname: "/fetes/[id]", params: { id: mockEvent.id } }],
    [{ pathname: "/vacances", params: { day: mockDay } }],
    [{ pathname: "/vacances", params: { tab: "badges" } }],
  ]);
});

it("distingue le programme de la date choisie et n’invente pas l’heure des jours suivants", async () => {
  await render();
  const row = targetOfCard();
  expect(row.findAllByProps({ testID: "holiday-calendar-line" }).length).toBeGreaterThan(0);
  expect(row.props.accessibilityLabel).toContain("vacancesPlus.unknownTime");
  const list = ui.root.findAllByType(HolidayButton).find(b => b.props.children === "holidays.list");
  await act(async () => list!.props.onPress());
  const poster = targetOfCard();
  expect(poster.findAllByProps({ testID: "holiday-poster" }).length).toBeGreaterThan(0);
  expect(poster.props.accessibilityLabel).not.toContain("vacancesPlus.unknownTime");
  expect(poster.findAllByProps({ testID: "holiday-hour" }).length).toBeGreaterThan(0);
});

it("reste utilisable si l’affiche distante ne répond plus", async () => {
  await render();
  const photo = targetOfCard().findAll(n => n.props.source?.uri === mockEvent.image_url && !!n.props.onError)[0]!;
  await act(async () => photo.props.onError());
  expect(targetOfCard().findAllByProps({ testID: "holiday-no-photo" }).length).toBeGreaterThan(0);
  await act(async () => targetOfCard().props.onPress());
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/fetes/[id]", params: { id: mockEvent.id, day: mockDay } });
});

it("ouvre toute la liste depuis la Une, puis revient au jour choisi", async () => {
  mockView = "list";
  await render();
  expect(ui.root.findAllByProps({ children: "holidays.event_count" }).length).toBeGreaterThan(0);
  expect(targetOfCard().findByProps({ testID: "holiday-artwork" }).props.resizeMode).toBe("contain");
  await act(async () => targetOfCard().props.onPress());
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/fetes/[id]", params: { id: mockEvent.id } });
  const calendar = ui.root.findAllByType(HolidayButton).find(button => button.props.children === "holidays.calendar");
  await act(async () => calendar!.props.onPress());
  expect(targetOfCard().findByProps({ testID: "holiday-artwork" }).props.resizeMode).toBe("contain");
  await act(async () => targetOfCard().props.onPress());
  expect(mockPush).toHaveBeenLastCalledWith({ pathname: "/fetes/[id]", params: { id: mockEvent.id, day: mockDay } });
});

it("affiche toutes les séances du jour sans prolonger le réveillon au lendemain", async () => {
  const program = { ...mockEvent, place_id: null, program: true, time_known: false, multiple_days: true };
  mockEvents = [mockEvent,
    { ...program, id: "long", starts_at: "2026-12-24T22:00:00Z", ends_at: "2026-12-25T05:00:00Z" },
    { ...program, id: "nuit", starts_at: "2026-12-24T22:00:00Z", ends_at: "2026-12-25T05:00:00Z", multiple_days: false },
    { ...program, id: "seance", starts_at: "2026-12-25T00:00:00Z", ends_at: null, multiple_days: false },
  ];
  await render();
  const cards = ui.root.findAllByType(HolidayEventCard);
  expect(cards.map(card => card.props.event.id)).toEqual([mockEvent.id, "long", "seance"]);
  for (const card of cards) {
    expect(card.props.day).toBe(mockDay);
    expect(card.findByProps({ accessibilityRole: "button" }).props.accessibilityLabel).toContain("vacancesPlus.unknownTime");
  }
  await act(async () => cards[1]!.props.onOpen());
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/fetes/[id]", params: { id: "long", day: mockDay } });
});
