import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useHolidayEvents } from "../holiday-events-store";

const mockAgenda = jest.fn(), mockProgram = jest.fn();
let mockRevision = 0;
jest.mock("../../lib/data-source", () => ({ dataSourceMode: "supabase" }));
jest.mock("../../lib/content-sync", () => ({ useContentRevision: () => mockRevision }));
jest.mock("../../lib/load-program", () => ({ loadProgram: () => mockProgram() }));
jest.mock("../../lib/supabase", () => ({
  supabase: { rpc: (name: string, params: object) => ({ abortSignal: () => mockAgenda(name, params) }) },
}));
jest.mock("../spawter-store", () => ({ useSpawterStore: () => "A" }));
jest.mock("../feature-flags", () => ({ useFlag: () => true, useFeatureFlagsStore: () => true }));

const agenda = Array.from({ length: 7 }, (_, i) => ({
  id: "00000000-0000-4000-8000-00000000000" + i,
  place_id: "10000000-0000-4000-8000-000000000000", title: "Sortie " + i, places: { name: "La lagune" },
  starts_at: "2026-12-25T10:00:00Z", verified_at: "2026-12-19T10:00:00Z",
  source: "Programme", image_url: "https://example.org/noel.jpg", kind: "table", status: "confirmed",
}));
const program = { ...agenda[0]!, id: "00000000-0000-4000-8000-000000000009", place_id: null,
  program: true, time_known: false, multiple_days: false, source_label: "Agenda de Noël", status: "tentative" };
let state: ReturnType<typeof useHolidayEvents>;
function Screen() {
  state = useHolidayEvents();
  return null;
}
let view: TestRenderer.ReactTestRenderer;
async function mount() {
  await act(async () => { view = TestRenderer.create(<Screen />); });
}
beforeEach(async () => {
  jest.useFakeTimers({ now: new Date("2026-12-24T10:00:00Z") });
  jest.clearAllMocks();
  mockRevision++;
  await AsyncStorage.clear();
  mockAgenda.mockResolvedValue({ data: agenda });
  mockProgram.mockResolvedValue([program, { ...program, id: agenda[0]!.id }, { invalid: true }]);
});
afterEach(async () => {
  await act(async () => view.unmount());
  jest.useRealTimers();
});

it("lit les sept séances et le programme, puis restitue le calendrier complet hors ligne", async () => {
  await mount();
  expect(mockAgenda).toHaveBeenCalledWith("holiday_agenda", { p_year: 2026 });
  expect(mockProgram).toHaveBeenCalledTimes(1);
  expect(state.status).toBe("ready");
  expect(state.events).toEqual([...agenda, program]);
  mockAgenda.mockRejectedValue(new Error("offline"));
  mockProgram.mockRejectedValue(new Error("offline"));
  await act(async () => state.retry());
  expect(state.status).toBe("offline");
  expect(state.events).toEqual([...agenda, program]);
});

it("conserve les sept sorties si la nouvelle lecture échoue", async () => {
  mockProgram.mockRejectedValue(new Error("offline"));
  await mount();
  expect(state.status).toBe("ready");
  expect(state.events).toEqual(agenda);
});

it("permet aussi la consultation du programme si l’ancien agenda ne répond plus", async () => {
  mockAgenda.mockResolvedValue({ error: "offline" });
  mockProgram.mockResolvedValue([program]);
  await mount();
  expect(state.status).toBe("ready");
  expect(state.events).toEqual([program]);
});
