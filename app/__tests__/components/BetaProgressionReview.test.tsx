// Bêta 2, progression : le formulaire d'avis ne change qu'au point d'entrée du duel, après publication.
// Drapeau éteint : « OK » ferme comme dans la 63. Allumé : « OK » ouvre le duel s'il y a un adversaire.

import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Alert, type AlertButton } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { saveReviewDraft } from "../../src/lib/review-drafts";

const mockT = (key: string) => key;
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: mockT }) }));
const mockBack = jest.fn();
const mockReplace = jest.fn();
jest.mock("expo-router", () => ({ useLocalSearchParams: () => ({ spawt_id: "visit" }), useRouter: () => ({ back: mockBack, canGoBack: () => true, replace: mockReplace }) }));
jest.mock("react-native-safe-area-context", () => {
  const R = jest.requireActual("react"); const RN = jest.requireActual("react-native");
  return { SafeAreaView: ({ children }: { children: React.ReactNode }) => R.createElement(RN.View, null, children) };
});
jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("../../src/lib/storage-photos", () => ({ uploadReviewPhoto: jest.fn(), compressPhoto: jest.fn() }));
jest.setTimeout(30_000);
jest.mock("../../src/lib/data-source", () => ({ isSupabaseConfigured: false, getPlace: () => Promise.resolve({ name: "Le Chā" }) }));
jest.mock("../../src/lib/review-drafts", () => ({ ...jest.requireActual("../../src/lib/review-drafts"), removeDraftPhotos: jest.fn().mockResolvedValue(undefined) }));
let mockFlags: Record<string, boolean> = {};
jest.mock("../../src/store/feature-flags", () => ({ useFlag: (code: string) => mockFlags[code] ?? false }));
const mockOffer = jest.fn();
jest.mock("../../src/lib/duel-entry", () => ({ shouldOfferDuel: (...a: unknown[]) => mockOffer(...a) }));
const mockAttach = jest.fn();
jest.mock("../../src/lib/use-menu-items", () => ({ useMenuItems: () => ({ items: [] }) }));
const consumed = { id: null, name: "Garba", price: null, offMenu: true };
const products = [{ key: JSON.stringify([null, "Garba"]), dish: consumed, shared: true, rating: 4 as const, comment: "", pricePaid: "" }];
const mockState = { spawter: { id: "alex" }, spawts: [{ id: "visit", spawter_id: "alex", place_id: "cha", is_seed: false, is_cancelled: false, note_etoiles: null, checked_in_at: "2026-12-17T12:00:00Z", check_in_type: "manual", consumed_products: [consumed] }], attachReviewToSpawt: mockAttach };
jest.mock("../../src/store/spawter-store", () => ({ useSpawterStore: (select: (s: typeof mockState) => unknown) => select(mockState) }));

import ReviewScreen from "../../app/review/[spawt_id]";

let renderer: TestRenderer.ReactTestRenderer;
beforeEach(async () => {
  await AsyncStorage.clear();
  [mockBack, mockReplace, mockAttach, mockOffer].forEach((m) => m.mockReset());
  mockAttach.mockResolvedValue({ persisted: "remote" });
  jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
});
afterEach(async () => { if (renderer) await act(async () => renderer.unmount()); jest.restoreAllMocks(); mockFlags = {}; });

async function publish(): Promise<AlertButton> {
  await saveReviewDraft("alex", "visit", { products, note_cuisine: null, note_cadre: 4, note_service: 3, tags: [], text: "", photoUris: [] });
  await act(async () => { renderer = TestRenderer.create(<ReviewScreen />); });
  await act(async () => { renderer.root.findByProps({ testID: "review-check" }).props.onPress(); });
  await act(async () => { renderer.root.findByProps({ testID: "review-submit" }).props.onPress(); });
  const call = (Alert.alert as jest.Mock).mock.calls.find((c) => c[0] === "review.published_title" || c[0] === "review.queued_title")!;
  return (call[2] as AlertButton[])[0]!;
}

test("drapeau éteint : aucun duel, « OK » ferme comme dans la 63", async () => {
  const ok = await publish();
  expect(mockOffer).not.toHaveBeenCalled();
  act(() => ok.onPress!());
  expect(mockBack).toHaveBeenCalled();
  expect(mockReplace).not.toHaveBeenCalled();
});

test("beta-progression : « OK » ouvre le duel quand un lieu du même genre attend", async () => {
  mockFlags = { "beta-progression": true };
  mockOffer.mockResolvedValue(true);
  const ok = await publish();
  expect(mockOffer).toHaveBeenCalledWith("alex", "visit");
  act(() => ok.onPress!());
  expect(mockReplace).toHaveBeenCalledWith({ pathname: "/duel/[spawt_id]", params: { spawt_id: "visit" } });
  expect(mockBack).not.toHaveBeenCalled();
});

test("beta-progression sans adversaire : « OK » ferme, sans duel", async () => {
  mockFlags = { "beta-progression": true };
  mockOffer.mockResolvedValue(false);
  const ok = await publish();
  act(() => ok.onPress!());
  expect(mockBack).toHaveBeenCalled();
  expect(mockReplace).not.toHaveBeenCalled();
});

test.each(["local", "queued"])("aucun duel sans confirmation distante (%s)", async persisted => {
  mockFlags = { "beta-progression": true };
  mockAttach.mockResolvedValue({ persisted });
  const ok = await publish();
  expect(mockOffer).not.toHaveBeenCalled();
  act(() => ok.onPress!());
  expect(mockBack).toHaveBeenCalled();
});
