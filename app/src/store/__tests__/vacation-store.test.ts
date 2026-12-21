import AsyncStorage from "@react-native-async-storage/async-storage";
import { createVacationStore } from "../vacation-store";
import { newVacation, type Vacation } from "../../lib/vacation";

const mockRead = jest.fn();
const mockWrite = jest.fn();
const mockFilters = jest.fn();
let mockId = 0;
jest.mock("expo-crypto", () => ({ randomUUID: () => "d0000000-0000-4000-8000-" + String(++mockId).padStart(12, "0") }));
jest.mock("../../lib/data-source", () => ({ dataSourceMode: "supabase" }));
jest.mock("../../lib/supabase", () => ({
  supabase: { from: () => {
    let payload: { revision: string; plan: Vacation } | null = null;
    const query = {
      eq: (column: string, value: string) => { mockFilters(column, value); return query; },
      select: () => query,
      insert: (p: typeof payload) => { payload = p; return query; },
      update: (p: typeof payload) => { payload = p; return query; },
      abortSignal: () => query,
      maybeSingle: () => payload ? mockWrite(payload) : mockRead(),
    };
    return query;
  } },
}));

const revision = "10000000-0000-4000-8000-000000000001";
const plan = { ...newVacation(), budget: 15100 };
beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  mockRead.mockResolvedValue({ data: null });
  mockWrite.mockImplementation(async (payload: unknown) => ({ data: payload }));
});

it("conserve un brouillon hors ligne par compte puis envoie la version locale lors de la reprise", async () => {
  mockRead.mockRejectedValue(new Error("offline"));
  const store = createVacationStore();
  await store.open("A");
  await store.save("A", plan);
  expect(store.useStore.getState().status).toBe("local");
  await store.open("B");
  expect(store.useStore.getState().cache?.plan.budget).toBeNull();
  await store.save("A", { ...plan, budget: 12 });
  expect(store.useStore.getState().cache?.plan.budget).toBeNull();
  mockRead.mockResolvedValue({ data: null });
  const restart = createVacationStore();
  await restart.open("A");
  expect(restart.useStore.getState().cache?.plan).toEqual(plan);
  expect(mockWrite).toHaveBeenCalledWith(expect.objectContaining({ spawter_id: "A", plan }));
  expect(restart.useStore.getState().status).toBe("synced");
});

it("ne remplace pas une révision concurrente sans choix de la personne", async () => {
  mockRead.mockRejectedValue(new Error("offline"));
  const store = createVacationStore();
  await store.open("A");
  await store.save("A", plan);
  mockRead.mockResolvedValue({ data: { revision, plan: { ...plan, budget: 300 } } });
  await store.sync("A");
  expect(store.useStore.getState().status).toBe("conflict");
  expect(mockWrite).not.toHaveBeenCalled();
  await store.resolve("A", false);
  expect(mockFilters).toHaveBeenCalledWith("revision", revision);
  expect(mockWrite).toHaveBeenCalledWith(expect.objectContaining({ plan }));
  expect(store.useStore.getState().status).toBe("synced");
});

it("accepte la version distante si le compte la choisit", async () => {
  const store = createVacationStore();
  await store.open("A");
  mockRead.mockResolvedValue({ data: { revision, plan } });
  await store.save("A", { ...plan, budget: 0 });
  expect(store.useStore.getState().status).toBe("conflict");
  await store.resolve("A", true);
  expect(store.useStore.getState().cache?.plan).toEqual(plan);
  expect(mockWrite).not.toHaveBeenCalled();
});

it("reconnaît une réponse perdue et ne double pas l’envoi", async () => {
  const store = createVacationStore();
  await store.open("A");
  mockWrite.mockRejectedValueOnce(new Error("timeout"));
  await store.save("A", plan);
  const pending = store.useStore.getState().cache?.pending;
  expect(pending).toBeTruthy();
  mockRead.mockResolvedValue({ data: { revision: pending, plan } });
  await store.sync("A");
  expect(mockWrite).toHaveBeenCalledTimes(1);
  expect(store.useStore.getState().cache?.pending).toBeNull();
});

it("annonce que la copie est temporaire si le disque et le réseau sont indisponibles", async () => {
  mockRead.mockRejectedValue(new Error("offline"));
  const store = createVacationStore();
  await store.open("A");
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error("full"));
  await store.save("A", plan);
  expect(store.useStore.getState().status).toBe("session");
  expect(store.useStore.getState().cache?.plan).toEqual(plan);
  await store.sync("A");
  expect(store.useStore.getState().status).toBe("local");
  const restart = createVacationStore();
  await restart.open("A");
  expect(restart.useStore.getState().cache?.plan).toEqual(plan);
});

it("conserve la dernière modification pendant une écriture distante lente", async () => {
  const store = createVacationStore();
  await store.open("A");
  let complete!: () => void;
  let started!: () => void;
  const gate = new Promise<void>(resolve => { started = resolve; });
  mockWrite.mockImplementationOnce(payload => new Promise(resolve => {
    complete = () => { mockRead.mockResolvedValue({ data: payload }); resolve({ data: payload }); };
    started();
  }));
  const saving = store.save("A", plan);
  await gate;
  await store.save("A", { ...plan, budget: 21200 });
  expect(store.useStore.getState().cache?.plan.budget).toBe(21200);
  const synced = new Promise<void>(resolve => {
    const off = store.useStore.subscribe(value => {
      if (value.status === "synced" && !value.cache?.pending) { off(); resolve(); }
    });
  });
  complete();
  await Promise.all([saving, synced]);
  expect(mockWrite).toHaveBeenCalledTimes(2);
  expect(mockWrite).toHaveBeenLastCalledWith(expect.objectContaining({ plan: { ...plan, budget: 21200 } }));
});

it("ignore une ancienne lecture qui revient après un changement de compte", async () => {
  const store = createVacationStore();
  let release!: (v: unknown) => void;
  let started!: () => void;
  const gate = new Promise<void>(resolve => { started = resolve; });
  mockRead.mockImplementationOnce(() => new Promise(resolve => { release = resolve; started(); }));
  const opening = store.open("A");
  await gate;
  await store.open("B");
  release({ data: { revision, plan } });
  await opening;
  expect(store.useStore.getState().owner).toBe("B");
  expect(store.useStore.getState().cache?.plan.budget).toBeNull();
});
