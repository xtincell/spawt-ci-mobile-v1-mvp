import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Share } from "react-native";
import { holidayEventSchema } from "../../src/lib/holiday-season";
import { Action } from "../../src/components/fetes/Controls";
import { HolidayButton } from "../../src/components/HolidayCalendar";

const mockPush = jest.fn(), mockPerform = jest.fn();
const event = holidayEventSchema.parse({
  id: "10000000-0000-4000-8000-000000000001",
  place_id: "10000000-0000-4000-8000-000000000002",
  places: { name: "La table", city: "Babi" },
  title: "Brunch de Noël",
  starts_at: "2026-12-25T11:00:00Z",
  ends_at: "2026-12-25T14:00:00Z",
  verified_at: "2026-12-17T11:00:00Z",
  kind: "brunch", status: "confirmed", adult_xof: 14000, child_xof: 7500,
  source: "https://example.org/programme",
  image_url: "https://example.org/photo.png",
});
let mockEvent = event;
let mockDay = "2026-12-25";

jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: jest.requireActual("react-native").View }));
jest.mock("expo-router", () => ({ useLocalSearchParams: () => ({ id: mockEvent.id, day: mockDay }),
  useRouter: () => ({ push: mockPush, canGoBack: () => true }) }));
jest.mock("../../src/store/holiday-events-store", () => ({
  useHolidayEvents: () => ({ enabled: true, events: [mockEvent], status: "ready" }),
}));
jest.mock("../../src/store/outings-store", () => ({
  useOutings: () => ({ snapshot: { lists: [], items: [] }, perform: mockPerform, pending: 0 }),
}));
jest.mock("@react-native-community/datetimepicker", () => () => null);
jest.mock("../../src/components/PlaceReviews", () => ({ PlaceReviews: () => null }));
jest.mock("../../src/components/TraceAdn", () => ({ TraceAdn: () => null }), { virtual: true });
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string, params: unknown) => key + (params ? JSON.stringify(params) : "") }),
}));
import EventScreen from "../../app/fetes/[id]";
let ui: TestRenderer.ReactTestRenderer;
const present = async () => { await act(async () => { ui = TestRenderer.create(<EventScreen />); }); };

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  jest.setSystemTime(new Date("2026-12-19T12:00:00Z"));
  mockDay = "2026-12-25";
  mockEvent = event;
});
afterEach(async () => {
  await act(async () => ui?.unmount());
  jest.useRealTimers();
});

it("ouvrir le planning ou partager le programme ne touche à aucune envie", async () => {
  const share = jest.spyOn(Share, "share").mockResolvedValue({ action: Share.dismissedAction });
  await present();
  const press = (label: string) => ui.root.findByProps({ label: "vacancesPlus." + label }).props.onPress();
  await act(async () => press("plan"));
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/vacances", params: { eventId: event.id, day: mockDay } });
  await act(async () => press("invite"));
  const message = share.mock.calls[0]?.[0].message;
  expect(message).toContain("Brunch de Noël");
  expect(message).toContain("La table");
  expect(message).toContain("https://example.org/programme");
  expect(message).not.toContain("7500");
  expect(mockPerform).not.toHaveBeenCalled();
  share.mockRestore();
});

it.each(["cancelled", "sold_out"] as const)("retire l’invitation et l’ajout à une séance %s", async status => {
  mockEvent = { ...event, status };
  await present();
  expect(ui.root.findAllByType(Action)).toHaveLength(0);
});

it("demande un nouveau choix si le jour partagé a changé", async () => {
  mockDay = "2026-12-24";
  await present();
  expect(ui.root.findAllByType(Action)).toHaveLength(0);
  expect(JSON.stringify(ui.toJSON())).toContain("holidays.date_changed");
  expect(ui.root.findAllByProps({ testID: "event-bookmark" })).toHaveLength(0);
});

it("le marque-page enregistre seulement la date sélectionnée, sans planifier", async () => {
  mockEvent = { ...event, ends_at: "2026-12-27T19:00:00Z" };
  await present();
  const nextDay = ui.root.findAllByType(HolidayButton).find(b => String(b.props.children).includes("26 décembre"));
  await act(async () => nextDay!.props.onPress());
  expect(JSON.stringify(ui.toJSON())).toContain("vacancesPlus.unknownTime");
  await act(async () => ui.root.findByProps({ testID: "event-bookmark" }).props.onPress());
  expect(mockPerform).toHaveBeenCalledWith("holiday_save", expect.objectContaining({
    event_id: event.id, event_selected_on: "2026-12-26", event_place_id: event.place_id,
  }));
  expect(mockPush).not.toHaveBeenCalled();
});

it("une séance annulée ne présente pas de marque-page à ajouter", async () => {
  mockEvent = { ...event, status: "cancelled" };
  await present();
  expect(ui.root.findAllByProps({ testID: "event-bookmark" })).toHaveLength(0);
  expect(JSON.stringify(ui.toJSON())).toContain("holidays.status.cancelled");
});
