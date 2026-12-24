import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Linking, Share } from "react-native";
import { eventSourceLink } from "../../src/components/fetes/EventSource";
import { PosterViewer } from "../../src/components/fetes/PosterViewer";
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

it("donne le site, le nom du lieu et la date de vérification dans une seule source", async () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  try {
    await present();
    const source = ui.root.findByProps({ testID: "event-source" });
    expect(source.props.accessibilityRole).toBe("link");
    for (const term of ["La table", "example.org", "17 déc.", "2026"]) {
      expect(source.props.accessibilityLabel).toContain(term);
    }
    await act(async () => source.props.onPress());
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith(event.source);
    expect(mockPerform).not.toHaveBeenCalled();
  } finally { open.mockRestore(); }
});

it.each(["https://", "https://x y.org", "https://nom@exemple.fr", "http://example.org", "tel:0123456789", "programme imprimé"])(
  "ne traite pas %s comme un lien officiel", value => expect(eventSourceLink(value)).toBeNull());

it("préserve le libellé d’une source hors ligne et signale une illustration", async () => {
  mockEvent = { ...event, source: "Brochure du lieu", image_url: "https://example.org/illustrations/reveillon.jpg" };
  await present();
  expect(ui.root.findByProps({ testID: "event-source" }).props.onPress).toBeUndefined();
  expect(JSON.stringify(ui.toJSON())).toContain("Brochure du lieu");
  expect(ui.root.findByProps({ testID: "holiday-open-image" }).props.accessibilityLabel).toContain("holidays.illustration");
});

it("affiche l’image entière et l’ouvre en grand sans enregistrer de sortie", async () => {
  await present();
  const trigger = ui.root.findByProps({ testID: "holiday-open-image" });
  expect(trigger.props.accessibilityLabel).not.toContain("holidays.illustration");
  expect(ui.root.findByProps({ testID: "holiday-artwork" }).props.resizeMode).toBe("contain");
  await act(async () => trigger.props.onPress());
  const viewer = ui.root.findByType(PosterViewer);
  expect(viewer.props.uri).toBe(event.image_url);
  const frame = viewer.findAll(n => n.props.testID === "holiday-image-frame")[0]!;
  await act(async () => frame.props.onLayout({ nativeEvent: { layout: { width: 320, height: 400 } } }));
  const image = () => viewer.findByProps({ testID: "holiday-poster-full" });
  expect(image().props.resizeMode).toBe("contain");
  expect(image().props.style.width).toBe(320);
  await act(async () => viewer.findByProps({ accessibilityLabel: "holidays.zoom_in" }).props.onPress());
  expect(image().props.style.width).toBe(640);
  await act(async () => viewer.findByProps({ accessibilityLabel: "common.close" }).props.onPress());
  expect(ui.root.findAllByType(PosterViewer)).toHaveLength(0);
  expect(mockPerform).not.toHaveBeenCalled();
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

it("planifie une sortie éditoriale sans inventer d’heure, de fiche, de billet ni de réservation", async () => {
  mockEvent = { ...event, program: true, place_id: null, status: "tentative", time_known: false,
    starts_at: "2026-12-25T00:00:00Z", ends_at: "2026-12-25T23:59:59Z", multiple_days: false,
    booking_url: "https://example.org/booking", source: "Brochure", source_label: "Programme des fêtes" };
  const share = jest.spyOn(Share, "share").mockResolvedValue({ action: Share.dismissedAction });
  try {
    await present();
    const content = JSON.stringify(ui.toJSON());
    expect(content).toContain("Programme des fêtes");
    expect(content).toContain("holidays.consulted");
    expect(content).toContain("holidays.status.tentative");
    expect(content).toContain("vacancesPlus.unknownTime");
    expect(content).not.toMatch(/00:00|23:59|holidays\.place|holidays\.book|holidays\.verified/);
    expect(ui.root.findByProps({ testID: "event-source" }).props.onPress).toBeUndefined();
    expect(ui.root.findAllByProps({ testID: "event-bookmark" })).toHaveLength(0);
    await act(async () => ui.root.findByProps({ label: "vacancesPlus.plan" }).props.onPress());
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/vacances", params: { eventId: event.id, day: mockDay } });
    await act(async () => ui.root.findByProps({ label: "vacancesPlus.invite" }).props.onPress());
    const message = share.mock.calls[0]?.[0].message;
    expect(message).toContain("vacancesPlus.unknownTime");
    expect(message).toContain("vacancesPlus.warn.tentative");
    expect(message).not.toMatch(/00:00|23:59/);
    expect(mockPerform).not.toHaveBeenCalled();
  } finally { share.mockRestore(); }
});

it("ouvre le lieu et la source d’une date liée au programme, sans la sauvegarder comme un billet", async () => {
  mockEvent = { ...event, program: true, time_known: true, multiple_days: false, source_label: "Agenda officiel",
    booking_url: "https://example.org/booking" };
  await present();
  expect(ui.root.findAllByProps({ testID: "event-bookmark" })).toHaveLength(0);
  expect(ui.root.findByProps({ testID: "event-source" }).props.accessibilityLabel).toContain("Agenda officiel");
  const buttons = ui.root.findAllByType(HolidayButton);
  expect(buttons.some(b => b.props.children === "holidays.book")).toBe(false);
  await act(async () => buttons.find(b => b.props.children === "holidays.place")!.props.onPress());
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/place/[id]", params: { id: event.place_id } });
  expect(mockPerform).not.toHaveBeenCalled();
});
