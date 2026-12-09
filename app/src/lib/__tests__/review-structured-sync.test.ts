// L'avis structuré face à un serveur sans la migration 0101 : l'avis part quand même,
// sans erreur pour le Spawter, et ses champs attendent sur le téléphone jusqu'à ce que
// le serveur les accepte.
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { SpawtCheckin } from "../../types/spawt";

type Resp = { data?: unknown; error: { code?: string; message?: string } | null };
const mockUpsert = jest.fn<Promise<Resp>, [Record<string, unknown>]>();
const mockUpdate = jest.fn<Promise<Resp>, [Record<string, unknown>, [string, unknown][]]>();
jest.mock("../supabase", () => ({
  supabase: {
    from: () => ({
      upsert: (body: Record<string, unknown>) => mockUpsert(body),
      update: (body: Record<string, unknown>) => {
        const filters: [string, unknown][] = [];
        const builder = {
          eq: (key: string, value: unknown) => { filters.push([key, value]); return builder; },
          select: () => builder,
          maybeSingle: () => mockUpdate(body, filters),
        };
        return builder;
      },
    }),
  },
}));
import { _resetStructuredColumnsForTest, resendPendingStructured, updateSpawtInSupabase, upsertSpawtToSupabase } from "../data-source.supabase";
import { keepPendingStructured, loadPendingStructured } from "../review-drafts";

const UUID = "a1b2c3d4-0000-4000-8000-000000000001";
const missing = { code: "PGRST204", message: "Could not find the 'ambiances' column of 'spawt_checkin' in the schema cache" };
const legacy = { id: "visit-1", spawter_id: "alex", place_id: "place", note_etoiles: 4, texte_avis: "Bien", tags: [], photos: [] } as unknown as SpawtCheckin;
const structured = { ...legacy, dish_id: UUID, dish_name: "Cheese Corn Dog", price_paid_xof: 8500, ambiances: ["calme"] } as SpawtCheckin;
const STRUCTURED_KEYS = ["dish_id", "dish_name", "price_paid_xof", "ambiances"];

beforeEach(async () => {
  await AsyncStorage.clear();
  _resetStructuredColumnsForTest();
  mockUpsert.mockReset();
  mockUpdate.mockReset();
});

test("une ligne de la 63 part telle quelle, en un seul envoi, sans rien garder", async () => {
  mockUpsert.mockResolvedValue({ error: null });
  expect(await upsertSpawtToSupabase(legacy)).toBe(true);
  expect(mockUpsert).toHaveBeenCalledTimes(1);
  expect(mockUpsert.mock.calls[0]![0]).toEqual(legacy);
  expect(await AsyncStorage.getAllKeys()).toEqual([]);
});

test("serveur sans 0101 : l'avis part sans ses champs, acquitté, et les champs attendent", async () => {
  mockUpsert.mockResolvedValueOnce({ error: missing }).mockResolvedValue({ error: null });
  expect(await upsertSpawtToSupabase(structured)).toBe(true);
  expect(mockUpsert).toHaveBeenCalledTimes(2);
  expect(mockUpsert.mock.calls[0]![0]).toEqual(structured);
  for (const key of STRUCTURED_KEYS) expect(key in mockUpsert.mock.calls[1]![0]).toBe(false);
  expect((await loadPendingStructured("alex"))["visit-1"]?.fields).toEqual({ dish_id: UUID, dish_name: "Cheese Corn Dog", price_paid_xof: 8500, ambiances: ["calme"] });
  // Le refus est mémorisé : l'avis suivant ne retente pas les colonnes absentes.
  mockUpsert.mockClear();
  expect(await upsertSpawtToSupabase({ ...structured, id: "visit-2" })).toBe(true);
  expect(mockUpsert).toHaveBeenCalledTimes(1);
  expect("dish_id" in mockUpsert.mock.calls[0]![0]).toBe(false);
  expect(Object.keys(await loadPendingStructured("alex")).sort()).toEqual(["visit-1", "visit-2"]);
});

test("un avis republié avec ses champs vidés retire l'ancienne attente", async () => {
  mockUpsert.mockResolvedValueOnce({ error: missing }).mockResolvedValue({ error: null });
  await upsertSpawtToSupabase(structured);
  expect(Object.keys(await loadPendingStructured("alex"))).toEqual(["visit-1"]);
  await upsertSpawtToSupabase({ ...structured, dish_id: null, dish_name: null, price_paid_xof: null, ambiances: [] });
  expect(await loadPendingStructured("alex")).toEqual({});
  expect(await AsyncStorage.getItem("spawt:review-structured-pending:alex")).toBeNull();
});

test("une autre erreur n'est jamais maquillée : l'avis reste dans la file", async () => {
  mockUpsert.mockResolvedValue({ error: { code: "23514", message: "violates check constraint" } });
  expect(await upsertSpawtToSupabase(structured)).toBe(false);
  expect(mockUpsert).toHaveBeenCalledTimes(1);
  expect(await loadPendingStructured("alex")).toEqual({});
});

test("serveur avec 0101 : l'avis part entier et les champs restés en attente repartent", async () => {
  await keepPendingStructured("alex", "old-visit", { price_paid_xof: 3000, ambiances: ["maquis"] });
  await keepPendingStructured("alex", "visit-1", { price_paid_xof: 1000 });
  mockUpsert.mockResolvedValue({ error: null });
  mockUpdate.mockResolvedValue({ data: { id: "old-visit" }, error: null });
  expect(await upsertSpawtToSupabase(structured)).toBe(true);
  expect(mockUpsert.mock.calls[0]![0]).toEqual(structured);
  await resendPendingStructured("alex");
  expect(mockUpdate).toHaveBeenCalledWith({ price_paid_xof: 3000, ambiances: ["maquis"] }, [["id", "old-visit"], ["spawter_id", "alex"]]);
  expect(await loadPendingStructured("alex")).toEqual({});
});

test("le renvoi s'arrête sans bruit si les colonnes manquent, et garde ce qui n'a pas trouvé sa ligne", async () => {
  await keepPendingStructured("alex", "a", { ambiances: ["calme"] });
  await keepPendingStructured("alex", "b", { ambiances: ["maquis"] });
  mockUpdate.mockResolvedValueOnce({ error: missing });
  expect(await resendPendingStructured("alex")).toBe(0);
  expect(mockUpdate).toHaveBeenCalledTimes(1);
  expect(Object.keys(await loadPendingStructured("alex")).sort()).toEqual(["a", "b"]);
  mockUpdate.mockReset();
  mockUpdate.mockResolvedValueOnce({ data: null, error: null }).mockResolvedValueOnce({ data: { id: "b" }, error: null });
  expect(await resendPendingStructured("alex")).toBe(1);
  expect(Object.keys(await loadPendingStructured("alex"))).toEqual(["a"]);
});

test("une mise à jour partielle porteuse des champs suit la même règle", async () => {
  mockUpdate.mockResolvedValueOnce({ error: missing }).mockResolvedValueOnce({ data: { id: "visit-1" }, error: null });
  expect(await updateSpawtInSupabase("visit-1", { spawter_id: "alex", price_paid_xof: 8500 })).toBe(true);
  expect(mockUpdate.mock.calls[1]![0]).toEqual({ spawter_id: "alex" });
  expect((await loadPendingStructured("alex"))["visit-1"]?.fields).toEqual({ price_paid_xof: 8500 });
});
