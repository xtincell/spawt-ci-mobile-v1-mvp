// Le duel après l'avis (bêta 2) : seulement s'il y a un autre lieu spawté du même genre ;
// sinon le lieu noté entre dans le top sans rien demander.

import AsyncStorage from "@react-native-async-storage/async-storage";
import type { SpawtCheckin } from "../../types/spawt";

const mockPlaces: Record<string, { cuisine: string[] }> = { cha: { cuisine: ["asiatique"] }, kaja: { cuisine: ["asiatique"] }, sams: { cuisine: ["burger_pizza"] } };
jest.mock("../place-preview", () => ({ peekPlace: (id: string) => mockPlaces[id] ?? null }));
let mockSpawts: SpawtCheckin[] = [];
jest.mock("../../store/spawter-store", () => ({ useSpawterStore: { getState: () => ({ spawts: mockSpawts }) } }));
jest.mock("../palais-duels-store", () => ({ ...jest.requireActual("../palais-duels-store"), syncProgression: jest.fn() }));

import { duelPlacesFromSpawts, shouldOfferDuel, verifiedPlaceIds } from "../duel-entry";
import { loadTop } from "../palais-duels-store";

const visit = (id: string, place_id: string, at: string, notes: [number, number, number] | null, o: Partial<SpawtCheckin> = {}): SpawtCheckin => ({
  id, place_id, spawter_id: "awa", arrived_at: at, is_verified: true, is_seed: false, is_cancelled: false,
  note_etoiles: notes ? 4 : null, note_cuisine: notes?.[0] ?? null, note_cadre: notes?.[1] ?? null, note_service: notes?.[2] ?? null, ...o,
} as unknown as SpawtCheckin);

beforeEach(async () => { await AsyncStorage.clear(); });

it("chaque lieu noté, avec la catégorie de son dernier avis", () => {
  const places = duelPlacesFromSpawts([
    visit("1", "kaja", "2026-11-22T12:00:00Z", [2, 2, 2]), visit("2", "kaja", "2026-12-02T12:00:00Z", [5, 5, 4]),
    visit("3", "sams", "2026-12-03T12:00:00Z", null), visit("4", "inconnu", "2026-12-03T12:00:00Z", [4, 4, 4]),
    visit("5", "cha", "2026-12-04T12:00:00Z", [4, 4, 4], { is_cancelled: true }),
  ], (id) => (mockPlaces[id]?.cuisine as never) ?? null);
  expect(places).toEqual([{ place_id: "kaja", cuisine: ["asiatique"], category: "lourd", at: "2026-12-02T12:00:00Z" }]);
  expect([...verifiedPlaceIds([visit("1", "kaja", "x", null), visit("2", "cha", "x", null, { is_verified: false })])]).toEqual(["kaja"]);
});

it("propose le duel quand un lieu du même genre attend", async () => {
  mockSpawts = [visit("k", "kaja", "2026-11-22T12:00:00Z", [5, 4, 4]), visit("c", "cha", "2026-12-10T12:00:00Z", [4, 4, 3])];
  expect(await shouldOfferDuel("awa", "c")).toBe(true);
  expect((await loadTop("awa")).entries).toEqual([]);
});

it("sans adversaire, pas de duel : le lieu entre dans le top", async () => {
  mockSpawts = [visit("s", "sams", "2026-11-22T12:00:00Z", [5, 4, 4]), visit("c", "cha", "2026-12-10T12:00:00Z", [4, 4, 3])];
  expect(await shouldOfferDuel("awa", "c")).toBe(false);
  expect((await loadTop("awa")).entries).toEqual([{ place_id: "cha", category: "lourd" }]);
});

it("un lieu de catégorie différente n'est pas un adversaire ; un spawt inconnu ne lève rien", async () => {
  mockSpawts = [visit("k", "kaja", "2026-11-22T12:00:00Z", [1, 2, 1]), visit("c", "cha", "2026-12-10T12:00:00Z", [4, 4, 3])];
  expect(await shouldOfferDuel("awa", "c")).toBe(false);
  expect(await shouldOfferDuel("awa", "absent")).toBe(false);
});
