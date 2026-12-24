import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Linking, Text } from "react-native";
import { HolidaySpotlight } from "../../src/components/HolidaySpotlight";
import { ThemeProvider } from "../../src/theme/ThemeProvider";

const mockAgenda = jest.fn(), mockProgram = jest.fn(), mockVenue = jest.fn();
const mockRpc = jest.fn((name: string, args: unknown) => name === "holiday_program" ? mockProgram(args) : mockAgenda(args));
let mockEnabled = true;
jest.mock("../../src/lib/data-source", () => ({ dataSourceMode: "supabase", isSupabaseConfigured: true }));
jest.mock("../../src/lib/supabase", () => ({ supabase: { rpc: (name: string, args: unknown) => mockRpc(name, args) } }));
jest.mock("../../src/store/feature-flags", () => ({ useFlag: (code: string) => code === "vacances-abidjan" && mockEnabled }));
jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: require("react-native").View }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const sample = {
  id: "00000000-0000-4000-8000-000000000001", place_id: "00000000-0000-4000-8000-000000000002",
  title: "Soirée de test", starts_at: "2026-12-24T19:30:00+00:00", ends_at: "2026-12-25T01:00:00Z",
  status: "confirmed", verified_at: "2026-12-23T15:00:00Z", source: "https://example.org/programme",
  image_url: "https://example.org/illustrations/affiche.jpg", places: { name: "Lieu démo" },
};
const one = { data: [sample], error: null };
const additional = {
  ...sample, id: "00000000-0000-4000-8000-000000000004", place_id: null, title: "Du 25 au 27",
  starts_at: "2026-12-25T00:00:00Z", ends_at: "2026-12-27T23:59:59Z",
  program: true, status: "tentative", time_known: false, multiple_days: true,
  image_url: "https://example.org/fetes.jpg", source_url: "https://example.org/sortie",
  source_label: "Agenda culturel", phone: "+225 01 02 03 04 05", booking_url: "https://example.org/reservation",
};
const reply = (data: unknown[]) => ({ abortSignal: () => Promise.resolve({ data, error: null }) });
let tree: TestRenderer.ReactTestRenderer;
function screen(owner = "account", refreshKey = 0) {
  return <ThemeProvider><HolidaySpotlight owner={owner} revision={0} refreshKey={refreshKey} availableHeight={460} onVenue={mockVenue} /></ThemeProvider>;
}
async function render(owner = "account") {
  await act(async () => { tree = TestRenderer.create(screen(owner)); });
}
const el = (testID: string) => tree.root.findByProps({ testID });
const tap = (id: string) => act(() => { el(id).props.onPress(); });

beforeEach(() => {
  mockEnabled = true;
  mockAgenda.mockReset().mockReturnValue(reply(one.data));
  mockProgram.mockReset().mockReturnValue(reply([]));
  jest.useFakeTimers();
  jest.setSystemTime(new Date("2026-12-24T17:00:00Z"));
});
afterEach(() => {
  if (tree) act(() => tree.unmount());
  jest.useRealTimers();
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test("sans compte, sans drapeau ou hors saison, le premier écran est inchangé", async () => {
  await render("");
  expect(tree.toJSON()).toBeNull();
  mockEnabled = false;
  await act(async () => { tree.update(screen()); });
  expect(tree.toJSON()).toBeNull();
  mockEnabled = true;
  jest.setSystemTime(new Date("2027-01-06T10:00:00Z"));
  await act(async () => { tree.update(screen()); });
  expect(tree.toJSON()).toBeNull();
  expect(mockRpc).not.toHaveBeenCalled();
});

test("affiche entière, détails, source, calendrier et ouverture de la bonne fiche", async () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  await render();
  expect(mockRpc).toHaveBeenCalledWith("holiday_agenda", { p_year: 2026 });
  expect(mockRpc).toHaveBeenCalledWith("holiday_program", { p_year: 2026 });
  expect(el("holiday-poster").props.resizeMode).toBe("contain");
  expect(el("holiday-poster").props.source.uri).toBe(sample.image_url);
  expect(JSON.stringify(tree.toJSON())).toContain("holiday_spotlight.illustration");
  tap("holiday-open");
  expect(el("holiday-details")).toBeDefined();
  expect(el("holiday-source")).toBeDefined();
  tap("holiday-source-link");
  expect(open).toHaveBeenCalledWith(sample.source);
  tap("holiday-venue");
  expect(mockVenue).toHaveBeenCalledWith(sample.place_id);
  tap("holiday-directory");
  expect(el("holiday-calendar")).toBeDefined();
  tap("holiday-row-" + sample.id);
  expect(el("holiday-details")).toBeDefined();
  tap("holiday-venue");
  expect(mockVenue).toHaveBeenCalledTimes(2);
  expect(tree.root.findAllByProps({ testID: "holiday-calendar" })).toHaveLength(0);
});

test("les visuels perdus ne bloquent pas l’accès aux fiches depuis le calendrier", async () => {
  const next = { ...sample, id: "00000000-0000-4000-8000-000000000003", image_url: "https://example.org/next.jpg" };
  mockAgenda.mockReturnValue(reply([sample, next]));
  await render();
  tap("carousel-next");
  expect(el("holiday-poster").props.source.uri).toBe(next.image_url);
  act(() => el("holiday-poster").props.onError());
  expect(el("holiday-poster").props.source.uri).toBe(sample.image_url);
  act(() => el("holiday-poster").props.onError());
  expect(tree.root.findAllByProps({ testID: "holiday-open" })).toHaveLength(0);
  tap("holiday-directory");
  expect(el("holiday-list").props.data).toHaveLength(2);
  tap("holiday-row-" + next.id);
  expect(el("holiday-source")).toBeDefined();
});

test("les changements de compte et de révision isolent les réponses tardives", async () => {
  let resolveOld!: (value: typeof one) => void;
  mockAgenda.mockReturnValueOnce({ abortSignal: () => new Promise(resolve => { resolveOld = resolve; }) });
  mockAgenda.mockReturnValueOnce(reply([]));
  await render();
  await act(async () => { tree.update(screen("other")); });
  await act(async () => { resolveOld(one); });
  expect(tree.toJSON()).toBeNull();
  await act(async () => { tree.update(screen("other", 1)); });
  expect(el("holiday-open")).toBeDefined();
  mockAgenda.mockReturnValue({ abortSignal: () => Promise.reject(new Error("unavailable")) });
  await act(async () => { tree.update(screen("other", 2)); });
  expect(el("holiday-open")).toBeDefined();
  mockAgenda.mockReturnValue(reply([]));
  await act(async () => { tree.update(screen("other", 3)); });
  expect(tree.toJSON()).toBeNull();
});

test("filtre par jour, source cliquable, retour au jour choisi et sortie sans fiche lieu", async () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  mockProgram.mockReturnValue(reply([null, additional]));
  await render();
  tap("holiday-directory");
  expect(el("holiday-list").props.data).toHaveLength(2);
  tap("holiday-day-2026-12-26");
  expect(el("holiday-list").props.data.map((item: typeof sample) => item.id)).toEqual([additional.id]);
  tap("holiday-row-" + additional.id);
  const rendered = JSON.stringify(el("holiday-details").findAllByType(Text).map(text => text.props.children));
  expect(rendered).toContain("holiday_spotlight.tentative");
  expect(rendered).toContain(additional.source_label);
  expect(rendered).not.toMatch(/\d+ h/);
  for (const id of ["holiday-venue", "holiday-call", "holiday-book"]) {
    expect(tree.root.findAllByProps({ testID: id })).toHaveLength(0);
  }
  tap("holiday-source-link");
  expect(open).toHaveBeenCalledWith(additional.source_url);
  tap("holiday-back");
  expect(el("holiday-day-2026-12-26").props.accessibilityState.selected).toBe(true);
  tap("holiday-day-all");
  expect(el("holiday-list").props.data).toHaveLength(2);
  tap("holiday-back");
  expect(tree.root.findAllByProps({ testID: "holiday-calendar" })).toHaveLength(0);
});

test("les sept sorties restent disponibles sans attendre le programme, y compris en cas d’échec", async () => {
  const seven = Array.from({ length: 7 }, (_, i) => ({ ...sample, id: sample.id.slice(0, -1) + i }));
  mockAgenda.mockReturnValue(reply(seven));
  let reject!: (error: Error) => void;
  mockProgram.mockReturnValue({ abortSignal: () => new Promise((_, failed) => { reject = failed; }) });
  await render();
  tap("holiday-directory");
  expect(el("holiday-list").props.data).toHaveLength(7);
  await act(async () => { reject(new Error("unavailable")); });
  expect(el("holiday-list").props.data).toHaveLength(7);
});

test("programme autonome, appel et réservation seulement sur une sortie confirmée", async () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  mockAgenda.mockReturnValue({ abortSignal: () => Promise.resolve({ error: "unavailable" }) });
  mockProgram.mockReturnValue(reply([{ ...additional, status: "confirmed" }]));
  await render();
  tap("holiday-open");
  tap("holiday-call");
  tap("holiday-book");
  expect(open).toHaveBeenCalledWith("tel:+2250102030405");
  expect(open).toHaveBeenCalledWith(additional.booking_url);
});

test("l’affiche disparaît à l’expiration même si la page ne se recharge pas", async () => {
  jest.setSystemTime(new Date("2026-12-25T00:59:00Z"));
  await render();
  tap("holiday-open");
  act(() => { jest.advanceTimersByTime(60000); });
  expect(tree.toJSON()).toBeNull();
});

test("une actualisation conserve le jour et la fiche sélectionnés, un retrait les met à jour", async () => {
  mockProgram.mockReturnValue(reply([additional]));
  await render();
  tap("holiday-directory");
  tap("holiday-day-2026-12-26");
  tap("holiday-row-" + additional.id);
  mockProgram.mockReturnValue(reply([{ ...additional, title: "Titre mis à jour" }]));
  await act(async () => { tree.update(screen("account", 1)); });
  expect(el("holiday-details")).toBeDefined();
  expect(JSON.stringify(tree.toJSON())).toContain("Titre mis à jour");
  tap("holiday-back");
  expect(el("holiday-day-2026-12-26").props.accessibilityState.selected).toBe(true);
  tap("holiday-row-" + additional.id);
  mockProgram.mockReturnValue(reply([]));
  await act(async () => { tree.update(screen("account", 2)); });
  expect(el("holiday-calendar")).toBeDefined();
  expect(el("holiday-day-all").props.accessibilityState.selected).toBe(true);
  expect(el("holiday-list").props.data.map((item: typeof sample) => item.id)).toEqual([sample.id]);
});
