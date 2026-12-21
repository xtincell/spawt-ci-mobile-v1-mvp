import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { BackHandler } from "react-native";
import { randomUUID } from "expo-crypto";
import { Button } from "../../src/components/primitives/Button";
import { Chip } from "../../src/components/primitives/Chip";
import type { SpawtCheckin } from "../../src/types/spawt";
import { buildManualSpawt } from "../../src/lib/guet/guet-spawt-actions";
import { checkTastingReview } from "../../src/lib/tasting";
import { startManualReview } from "../../src/lib/manual-review";

const mockReport = jest.fn(), mockBack = jest.fn(), mockReplace = jest.fn();
const mockInventory = { places: [{ id: "cafe", name: "Café" }], failed: false };
const mockPersist = jest.fn();
let mockConfigured = false;
const mockState = {
  spawter: { id: "alice" }, spawts: [] as SpawtCheckin[], registerSpawt: jest.fn(), replacePrivateTasting: jest.fn(),
};
jest.mock("../../src/store/spawter-store", () => ({
  useSpawterStore: Object.assign((fn: (s: typeof mockState) => unknown) => fn(mockState), { getState: () => mockState }),
}));
jest.mock("expo-crypto", () => ({ randomUUID: jest.fn(() => "test-id") }));
jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: jest.requireActual("react-native").View }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (s: string) => s }) }));
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ placeId: "cafe", placeName: "Café" }),
  useRouter: () => ({ canGoBack: () => true, back: mockBack, replace: mockReplace }),
}));
jest.mock("../../src/lib/use-places", () => ({ usePlaces: () => mockInventory }));
jest.mock("../../src/lib/use-menu-items", () => ({ useMenuItems: () => ({ items: [] }) }));
jest.mock("../../src/lib/data-source", () => ({ get isSupabaseConfigured() { return mockConfigured; } }));
jest.mock("../../src/lib/data-source.supabase", () => ({}));
jest.mock("../../src/lib/offline-queue", () => ({
  saveSpawtToSupabaseOrEnqueue: (...args: unknown[]) => mockPersist(...args),
  hasPendingMutation: async () => true,
}));
jest.mock("../../src/lib/app-support", () => ({ appDiagnostic: () => ({}), sendAppFeedback: (...a: unknown[]) => mockReport(...a) }));
import TastingScreen from "../../app/degustation";

let renderer: TestRenderer.ReactTestRenderer;
const button = (s: string) => renderer.root.findByProps({ label: "tasting." + s });
const tap = async (s: string) => { await act(async () => { button(s).props.onPress(); }); };
const mount = async () => { await act(async () => { renderer = TestRenderer.create(<TastingScreen />); }); };
const enter = async (name: string) => {
  await act(async () => renderer.root.findByProps({ testID: "tasting-search" }).props.onChangeText(name));
  await tap("offMenu");
};
beforeEach(() => {
  jest.clearAllMocks(); mockState.spawts = [];
  mockConfigured = false;
  mockInventory.places = [{ id: "cafe", name: "Café" }];
  mockInventory.failed = false;
  mockPersist.mockResolvedValue({ persisted: "queued" });
  mockState.registerSpawt.mockImplementation(async row => { mockState.spawts = [row]; });
});
afterEach(async () => { await act(async () => renderer?.unmount()); });

test("deux produits hors carte, double toucher, confirmation privée puis avis sur le même ID", async () => {
  await mount();
  expect(button("save").props.disabled).toBe(true);
  await enter("Thé");
  await enter("Corn Dog");
  expect(mockState.registerSpawt).not.toHaveBeenCalled();
  const save = button("save").props.onPress;
  await act(async () => { save(); save(); });
  expect(mockState.registerSpawt).toHaveBeenCalledTimes(1);
  expect(mockState.spawts[0]?.consumed_products?.map(p => p.name)).toEqual(["Thé", "Corn Dog"]);
  expect(mockState.spawts[0]?.note_etoiles).toBeNull();
  expect(mockReplace).not.toHaveBeenCalled();
  await tap("review");
  expect(mockReplace).toHaveBeenCalledWith(expect.objectContaining({
    pathname: "/review/[spawt_id]", params: expect.objectContaining({ spawt_id: "test-id" }),
  }));
});
test("retirer le dernier produit avant validation empêche l’enregistrement", async () => {
  await mount(); await enter("Thé");
  await act(async () => renderer.root.findByType(Chip).props.onPress());
  expect(button("save").props.disabled).toBe(true);
  await tap("save");
  expect(mockState.registerSpawt).not.toHaveBeenCalled();
});
test("rien consommé : annuler ne transmet rien", async () => {
  await mount(); await tap("skip");
  expect(button("send").props.disabled).toBe(true);
  await act(async () => renderer.root.findAllByType(Button).find(x => x.props.label === "common.cancel")!.props.onPress());
  expect(mockBack).toHaveBeenCalledTimes(1);
  expect(mockReport).not.toHaveBeenCalled();
  expect(mockState.registerSpawt).not.toHaveBeenCalled();
});
test("un incident est envoyé séparément sans créer de visite", async () => {
  await mount(); await tap("skip"); await tap("reasons.1"); await tap("send");
  expect(mockReport).toHaveBeenCalledWith("test-id", "content", expect.stringContaining("Café · cafe"), "app", {});
  expect(mockState.registerSpawt).not.toHaveBeenCalled();
});
test("signalement en échec : précision conservée, réessai identique et accès au suivi", async () => {
  mockReport.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce("test-id");
  await mount(); await tap("skip"); await tap("reasons.0");
  const detail = () => renderer.root.findByProps({ placeholder: "tasting.detail" });
  await act(async () => detail().props.onChangeText("Fermé à midi"));
  await tap("send");
  expect(renderer.root.findAllByProps({ children: "tasting.failed" }).length).toBeGreaterThan(0);
  expect(detail().props.value).toBe("Fermé à midi");
  await tap("send");
  expect(mockReport.mock.calls[1]).toEqual(mockReport.mock.calls[0]);
  expect(mockReport.mock.calls[1]![2]).toContain("Fermé à midi");
  expect(renderer.root.findAllByProps({ children: "support.receipt" }).length).toBeGreaterThan(0);
  await act(async () => renderer.root.findByProps({ label: "support.history" }).props.onPress());
  expect(mockReplace).toHaveBeenCalledWith("/support");
  expect(mockState.registerSpawt).not.toHaveBeenCalled();
  expect(mockPersist).not.toHaveBeenCalled();
});
test("un motif modifié après un échec nécessite un nouvel identifiant", async () => {
  await mount(); await tap("skip"); await tap("reasons.2");
  mockReport.mockRejectedValueOnce(new Error("timeout"));
  await tap("send");
  jest.mocked(randomUUID).mockReturnValueOnce("new-id");
  await tap("reasons.1"); await tap("send");
  expect(mockReport.mock.calls.map(args => args[0])).toEqual(["test-id", "new-id"]);
  expect(mockState.registerSpawt).not.toHaveBeenCalled();
});
test("retour Android et flèche ramènent au choix des produits sans signalement", async () => {
  const listener = jest.spyOn(BackHandler, "addEventListener");
  try {
    await mount(); await tap("skip"); await tap("reasons.2");
    const handler = listener.mock.calls.at(-1)![1];
    await act(async () => { expect(handler()).toBe(true); });
    expect(button("save").props.disabled).toBe(true);
    await tap("skip");
    await act(async () => renderer.root.findByProps({ accessibilityLabel: "common.back" }).props.onPress());
    expect(button("save").props.disabled).toBe(true);
    expect(mockBack).not.toHaveBeenCalled();
    expect(mockReport).not.toHaveBeenCalled();
    expect(mockState.registerSpawt).not.toHaveBeenCalled();
  } finally { listener.mockRestore(); }
});
test("double appui sur envoyer : une seule requête puis confirmation", async () => {
  let resolve!: (id: string) => void;
  mockReport.mockImplementationOnce(() => new Promise<string>(done => { resolve = done; }));
  await mount(); await tap("skip"); await tap("reasons.1");
  const send = button("send").props.onPress;
  await act(async () => { send(); send(); });
  expect(mockReport).toHaveBeenCalledTimes(1);
  expect(button("send").props.disabled).toBe(true);
  expect(renderer.root.findByProps({ label: "common.cancel" }).props.disabled).toBe(true);
  await act(async () => resolve("test-id"));
  await tap("finish");
  expect(mockBack).toHaveBeenCalledTimes(1);
  expect(mockState.registerSpawt).not.toHaveBeenCalled();
});
test("reprendre et corriger la visite existante ne crée pas de doublon", async () => {
  mockState.spawts = [{ ...buildManualSpawt("alice", "cafe", 0, 0), id: "ancien",
    consumed_products: [{ id: null, name: "Thé", price: null, offMenu: true }] }];
  await mount(); await tap("continue"); await enter("Jus"); await tap("save");
  expect(mockState.registerSpawt).not.toHaveBeenCalled();
  expect(mockState.replacePrivateTasting).toHaveBeenCalledWith(expect.objectContaining({ id: "ancien" }));
});
test("lieu retiré du catalogue : un ancien nom dans le lien ne suffit pas", async () => {
  mockInventory.places = [];
  await mount();
  expect(renderer.root.findAllByProps({ label: "tasting.save" })).toHaveLength(0);
  expect(renderer.root.findAllByProps({ children: "tasting.invalid" }).length).toBeGreaterThan(0);
});
test("hors ligne, le lieu choisi reste utilisable et le même ID attend dans la file", async () => {
  mockConfigured = true;
  mockInventory.places = []; mockInventory.failed = true;
  await mount(); await enter("Thé"); await tap("save");
  expect(mockPersist).toHaveBeenCalledWith({ kind: "spawt_insert", row: mockState.spawts[0] });
  expect(renderer.root.findAllByProps({ children: "tasting.pending" }).length).toBeGreaterThan(0);
  expect(mockReplace).not.toHaveBeenCalled();
});
test("échec de la file après l'écriture locale : réessayer garde la même visite", async () => {
  mockConfigured = true;
  mockPersist.mockRejectedValueOnce(new Error("offline_queue_invalid"));
  await mount(); await enter("Thé"); await tap("save");
  expect(mockState.registerSpawt).toHaveBeenCalledTimes(1);
  await tap("save");
  expect(mockState.registerSpawt).toHaveBeenCalledTimes(1);
  expect(mockState.replacePrivateTasting).toHaveBeenCalledWith(expect.objectContaining({ id: "test-id" }));
  expect(mockPersist).toHaveBeenCalledTimes(2);
  expect(button("review")).toBeDefined();
});
test("le store refuse un avis sur un produit non consommé, un doublon, une moyenne fausse et un autre lieu", async () => {
  const row = { ...buildManualSpawt("alice", "cafe", 0, 0), consumed_products: [{ id: null, name: "Thé", price: null, offMenu: true }] };
  const item = { id: null, name: "Thé", rating: 5 as const };
  const patch = { review_products: [item], note_cuisine: 5, note_service: 4, note_cadre: 3, note_etoiles: 4, photos: [] };
  expect(() => checkTastingReview(row, patch)).not.toThrow();
  expect(() => checkTastingReview(row, { ...patch, review_products: [{ ...item, name: "Café" }] })).toThrow();
  expect(() => checkTastingReview(row, { ...patch, review_products: [item, item] })).toThrow();
  expect(() => checkTastingReview(row, { ...patch, note_cuisine: 3 })).toThrow();
  await expect(startManualReview({ spawterId: "alice", placeId: "ailleurs", resumeId: row.id, lat: null, lng: null,
    spawts: [row], products: row.consumed_products, register: mockState.registerSpawt })).rejects.toThrow("tasting_not_editable");
});
