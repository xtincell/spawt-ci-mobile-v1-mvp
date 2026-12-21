// L'avis structuré passe par le même chemin durable que l'avis de la 63 ; sans champs
// structurés, la ligne envoyée reste exactement celle de la 63.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { EMPTY_PALAIS, SAMPLE_SPAWTER } from "../../data/seed/sample-spawter";
import { buildManualSpawt } from "../../lib/guet/guet-spawt-actions";
import { saveReviewPlaceSignals } from "../../lib/review-drafts";
import { inspect, setSyncBackend, _resetForTest } from "../../lib/offline-queue";
import type { SpawtCheckin } from "../../types/spawt";

jest.mock("../../lib/data-source", () => ({
  ...jest.requireActual("../../lib/data-source"), isSupabaseConfigured: true,
  getPlace: async () => ({ signals: [] }),
  saveSpawter: jest.fn(async () => undefined), savePalais: jest.fn(async () => undefined),
  fetchGoldEntitlement: async () => null, fetchSpawterInternal: async () => false, fetchSpawterArchetype: async () => null,
}));
jest.mock("../../lib/account-recovery", () => ({
  ...jest.requireActual("../../lib/account-recovery"),
  requireAccountSession: async () => jest.requireActual("../../data/seed/sample-spawter").SAMPLE_SPAWTER.id,
}));
jest.mock("../../lib/cached-session", () => ({ canPublishCachedAccount: async () => true }));
jest.mock("../../lib/place-adn-update", () => ({ recomputeAndPersistPlaceAdn: jest.fn(async () => undefined) }));
jest.mock("../../lib/archetype-mue", () => ({
  ...jest.requireActual("../../lib/archetype-mue"), evaluateArchetypeTransition: () => ({ type: "none", streak: null }),
}));
jest.mock("../../lib/analytics", () => ({ track: jest.fn() }));
import { useSpawterStore } from "../spawter-store";

const owner = SAMPLE_SPAWTER.id;
const patch = { review_products: [{ id: null, name: "Cheese Corn Dog", rating: 4 as const }], note_etoiles: 4 as const, note_cuisine: 4 as const, note_cadre: 4 as const, note_service: 3 as const, tags: [], texte_avis: "Le corn dog file", photos: [] };
let row: SpawtCheckin;
let sent: SpawtCheckin[];

beforeEach(async () => {
  useSpawterStore.getState().reset(); await useSpawterStore.getState().hydrate();
  await AsyncStorage.clear(); await _resetForTest();
  row = { ...buildManualSpawt(owner, "place-a", 5.3, -4.0), id: "review-a", consumed_products: [{ id: null, name: "Cheese Corn Dog", price: null, offMenu: true }] };
  sent = [];
  useSpawterStore.setState({ spawter: { ...SAMPLE_SPAWTER }, palais: { ...EMPTY_PALAIS, spawter_id: owner }, spawts: [row], hydrating: false });
  await saveReviewPlaceSignals(owner, row.id, []);
  setSyncBackend({
    currentOwner: async () => owner,
    upsertSpawt: async received => { sent.push(received); return true; },
    upsertPalais: async () => true, upsertSpawter: async () => true, updateSpawt: async () => true,
  });
});

it("les champs structurés voyagent avec l'avis, en local comme vers le serveur", async () => {
  const structured = { dish_id: null, dish_name: "Cheese Corn Dog", price_paid_xof: 8500, ambiances: ["tete-a-tete" as const] };
  await expect(useSpawterStore.getState().attachReviewToSpawt(row.id, { ...patch, structured })).resolves.toEqual({ persisted: "remote" });
  expect(sent[0]).toMatchObject({ id: row.id, note_etoiles: 4, ...structured });
  expect(useSpawterStore.getState().spawts[0]).toMatchObject(structured);
  expect(await inspect()).toEqual([]);
});

it("sans champs structurés, la ligne ne porte aucune colonne de 0101", async () => {
  await useSpawterStore.getState().attachReviewToSpawt(row.id, patch);
  for (const key of ["dish_id", "dish_name", "price_paid_xof", "ambiances"]) expect(key in sent[0]!).toBe(false);
});

it("retirer le dernier produit annule la visite privée, sans avis et sous le même identifiant", async () => {
  await useSpawterStore.getState().cancelPrivateTasting(row.id);
  const after = useSpawterStore.getState();
  expect(after.spawts[0]).toMatchObject({ id: row.id, is_cancelled: true, note_etoiles: null });
  expect(after.spawter?.total_spawts).toBe(0);
  await expect(after.attachReviewToSpawt(row.id, patch)).rejects.toThrow("review_not_editable");
});

it("une dégustation publiée ne peut être supprimée par la correction d’un brouillon", async () => {
  await useSpawterStore.getState().attachReviewToSpawt(row.id, patch);
  await expect(useSpawterStore.getState().cancelPrivateTasting(row.id)).rejects.toThrow("tasting_not_editable");
});
