// La file hors ligne transporte les champs de l'avis structuré (bêta, 0101), sur le
// disque comme au moment de l'envoi, y compris fusionnés dans une visite en attente.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { enqueue, flush, inspect, setSyncBackend, _resetForTest } from "../offline-queue";
import { buildManualSpawt } from "../guet/guet-spawt-actions";
import type { SpawtCheckin } from "../../types/spawt";

const fields = { dish_id: "a1b2c3d4-0000-4000-8000-000000000001", dish_name: "Cheese Corn Dog", price_paid_xof: 8500, ambiances: ["calme", "tete-a-tete"] };
let row: SpawtCheckin;
beforeEach(async () => {
  await AsyncStorage.clear();
  await _resetForTest();
  row = { ...buildManualSpawt("alex", "place", 5.3, -4.0), id: "visit" };
});

test("une visite en attente garde les champs de son avis, puis les envoie", async () => {
  await enqueue({ kind: "spawt_insert", row: { ...row, note_etoiles: 4, ...fields } });
  const stored = JSON.parse((await AsyncStorage.getItem("spawt:offline:queue"))!) as { row: Record<string, unknown> }[];
  expect(stored[0]!.row).toMatchObject(fields);
  const upsertSpawt = jest.fn(async () => true);
  setSyncBackend({ upsertSpawt, updateSpawt: jest.fn(async () => true), upsertSpawter: jest.fn(async () => true), currentOwner: async () => "alex" });
  await flush();
  expect(upsertSpawt).toHaveBeenCalledWith(expect.objectContaining({ id: "visit", note_etoiles: 4, ...fields }));
  expect(await inspect()).toEqual([]);
});

test("un avis ajouté à une visite encore en file y fusionne ses champs", async () => {
  await enqueue({ kind: "spawt_insert", row });
  await enqueue({ kind: "spawt_update", row_id: "visit", patch: { note_etoiles: 5, ...fields } });
  const pending = await inspect();
  expect(pending).toHaveLength(1);
  expect(pending[0]!.kind === "spawt_insert" && pending[0]!.row).toMatchObject({ note_etoiles: 5, ...fields });
});
