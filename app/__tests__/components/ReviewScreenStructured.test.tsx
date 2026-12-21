import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { saveReviewDraft, loadReviewDraft } from "../../src/lib/review-drafts";
import { useFeatureFlagsStore } from "../../src/store/feature-flags";
import { pickGalleryImage } from "../../src/lib/pick-gallery-image";
import { compressPhoto, uploadReviewPhoto } from "../../src/lib/storage-photos";
import { persistDraftPhoto } from "../../src/lib/review-drafts";
jest.mock("../../src/lib/pick-gallery-image", () => ({ pickGalleryImage: jest.fn() }));
const mockT = (key: string, p?: Record<string, unknown>) => key === "review.title" ? `Avis ${p?.place_name}` : key;
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: mockT }) }));
jest.mock("expo-router", () => ({ useLocalSearchParams: () => ({ spawt_id: "visit" }), useRouter: () => ({ back: jest.fn(), canGoBack: () => true, replace: jest.fn() }) }));
jest.mock("react-native-safe-area-context", () => {
 const R = jest.requireActual("react"); const RN = jest.requireActual("react-native");
 return { SafeAreaView: ({ children }: { children: React.ReactNode }) => R.createElement(RN.View, null, children) };
});
jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("../../src/lib/data-source", () => ({ isSupabaseConfigured: true, getPlace: () => Promise.resolve({ name: "Le Chā" }) }));
jest.mock("../../src/lib/storage-photos", () => ({ uploadReviewPhoto: jest.fn(), compressPhoto: jest.fn() }));
jest.mock("../../src/lib/review-drafts", () => ({ ...jest.requireActual("../../src/lib/review-drafts"), persistDraftPhoto: jest.fn(), removeDraftPhotos: jest.fn().mockResolvedValue(undefined) }));
const mockDish = { id: "a1b2c3d4-0000-4000-8000-000000000001", place_id: "place", name: "Cheese Corn Dog", place_name: "Le Chā", price_xof: 1500, observed_on: "2026-11-26", photo_url: null, is_published: true };
jest.mock("../../src/lib/use-menu-items", () => ({ useMenuItems: () => ({ items: [mockDish], failed: false, loading: false, reload: jest.fn() }) }));
const mockAttach = jest.fn();
const corn = { id: mockDish.id, name: mockDish.name, price: 1500, offMenu: false };
const tea = { id: null, name: "Bubble Milk Tea", price: null, offMenu: true };
const mockState = { spawter: { id: "alex" }, spawts: [{ id: "visit", spawter_id: "alex", place_id: "place", is_seed: false, is_cancelled: false, is_verified: true, checked_in_at: "2026-12-17T12:00:00Z", check_in_type: "manual", consumed_products: [corn, tea], arrived_at: new Date().toISOString(), note_etoiles: null }], attachReviewToSpawt: mockAttach };
jest.mock("../../src/store/spawter-store", () => ({ useSpawterStore: (select: (s: typeof mockState) => unknown) => select(mockState) }));
import ReviewScreen from "../../app/review/[spawt_id]";

let renderer: TestRenderer.ReactTestRenderer;
const byId = (testID: string) => renderer.root.findByProps({ testID });
const has = (testID: string) => renderer.root.findAllByProps({ testID }).length > 0;
const press = async (testID: string) => { await act(async () => { byId(testID).props.onPress(); }); };
const type = async (testID: string, text: string) => { await act(async () => { byId(testID).props.onChangeText(text); }); };
const setFlags = (flags: Record<string, boolean>) => useFeatureFlagsStore.setState({ flags });
async function mount() { await act(async () => { renderer = TestRenderer.create(<ReviewScreen />); }); }
async function rate() { for (const c of ["taste-0-5", "taste-1-4", "note_cadre-4", "note_service-3"]) await press(`review-${c}`); }

beforeEach(async () => {
 mockState.spawts[0]!.consumed_products = [corn, tea];
 await AsyncStorage.clear(); mockAttach.mockReset(); mockAttach.mockResolvedValue({ persisted: "remote" });
 jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
});
afterEach(async () => { if (renderer) await act(async () => renderer.unmount()); jest.restoreAllMocks(); setFlags({}); });

test("un ancien spawt sans consommation renvoie au choix, même avec un brouillon ancien complet", async () => {
  mockState.spawts[0]!.consumed_products = [];
  await saveReviewDraft("alex", "visit", { note_cuisine: 5, note_cadre: 4, note_service: 4, tags: [], text: "", photoUris: [], dish: corn });
  await mount();
  expect(has("review-consume")).toBe(true);
  expect(has("review-check")).toBe(false);
  expect(has("review-submit")).toBe(false);
});

test("sans options, aucun contournement de la vérification et un seul vote pour deux produits", async () => {
  setFlags({});
  await mount();
  expect(byId("review-place-name").props.children).toBe("Avis Le Chā");
  expect(has("review-verified")).toBe(true);
  expect(byId("review-check").props.disabled).toBe(true);
  await press("review-taste-0-5");
  expect(byId("review-check").props.accessibilityLabel).toBe("reviewProducts.tasteMissing");
  await press("review-taste-1-4");
  expect(byId("review-cuisine").props.children).toBe("4,5 / 5");
  expect(byId("review-check").props.accessibilityLabel).toBe("reviewProducts.bothMissing");
  await press("review-note_cadre-4");
  expect(byId("review-check").props.accessibilityLabel).toBe("reviewProducts.serviceMissing");
  await press("review-check");
  expect(has("review-submit")).toBe(false);
  await press("review-note_service-3");
  await press("review-check");
  expect(mockAttach).not.toHaveBeenCalled();
  expect(byId("review-global-rating").props.children).toBe("3,8 / 5");
  expect(has("preview-product-0")).toBe(true);
  expect(has("preview-product-1")).toBe(true);
  expect(has("visit-scores")).toBe(true);
  await press("review-edit");
  expect(has("review-submit")).toBe(false);
  await press("review-check");
  await press("review-submit");
  expect(mockAttach).toHaveBeenCalledTimes(1);
  expect(mockAttach.mock.calls[0][1]).toMatchObject({
    note_cuisine: 4.5, note_cadre: 4, note_service: 3, note_etoiles: 4,
    review_products: [{ name: corn.name, id: corn.id, rating: 5 }, { name: tea.name, id: null, rating: 4 }],
  });
  expect("structured" in mockAttach.mock.calls[0][1]).toBe(false);
});

test("choisir la photo du deuxième produit ne la donne jamais au premier", async () => {
  jest.mocked(pickGalleryImage).mockResolvedValueOnce("file:///tea.jpg");
  jest.mocked(compressPhoto).mockResolvedValueOnce("file:///compressed.jpg");
  jest.mocked(persistDraftPhoto).mockResolvedValueOnce("file:///draft.jpg");
  jest.mocked(uploadReviewPhoto).mockResolvedValueOnce("owner/visit/0.jpg");
  await mount(); await rate(); await press("review-details"); await press("review-photo-product-1");
  expect(byId("review-target-0-1").props.accessibilityState.checked).toBe(true);
  await press("review-check"); await press("review-submit");
  const data = mockAttach.mock.calls[0][1];
  expect(data.photos).toEqual(["owner/visit/0.jpg"]);
  expect(data.review_products[0].photo_indexes).toBeUndefined();
  expect(data.review_products[1].photo_indexes).toEqual([0]);
});

test("annuler la galerie ne perd ni les goûts ni le cadre de la visite", async () => {
  jest.mocked(pickGalleryImage).mockResolvedValueOnce(null);
  await mount(); await rate(); await press("review-details"); await press("review-photo-product-0");
  expect(has("review-photo-0")).toBe(false);
  expect(byId("review-cuisine").props.children).toBe("4,5 / 5");
  expect(byId("review-check").props.disabled).toBe(false);
  expect(has("review-visit-context")).toBe(true);
  expect(mockAttach).not.toHaveBeenCalled();
});

test("la photo du plat rendu privé reste hors de l’aperçu et de l’envoi", async () => {
  jest.mocked(uploadReviewPhoto).mockClear();
  jest.mocked(pickGalleryImage).mockResolvedValueOnce("file:///tea.jpg");
  jest.mocked(compressPhoto).mockResolvedValueOnce("file:///compressed.jpg");
  jest.mocked(persistDraftPhoto).mockResolvedValueOnce("file:///private-draft.jpg");
  await mount(); await rate(); await press("review-details"); await press("review-photo-product-1");
  await press("review-share-1"); await press("review-check");
  expect(JSON.stringify(renderer.toJSON())).not.toContain("private-draft.jpg");
  expect(has("preview-product-1")).toBe(false);
  await press("review-submit");
  expect(mockAttach.mock.calls[0][1].photos).toEqual([]);
  expect(uploadReviewPhoto).not.toHaveBeenCalled();
});

test("le choix déclaré hors menu reste possible et retirer tout partage bloque la publication", async () => {
  setFlags({ "beta-avis-structure": true });
  await mount();
  await rate();
  await press("review-share-0");
  expect(has("review-taste-0-5")).toBe(false);
  await press("review-share-1");
  expect(byId("review-check").props.disabled).toBe(true);
  expect(byId("review-check").props.accessibilityLabel).toBe("reviewProducts.select");
  await press("review-share-1");
  await press("review-check");
  await press("review-submit");
  expect(mockAttach.mock.calls[0][1]).toMatchObject({
    note_cuisine: 4, review_products: [{ id: null, name: tea.name, rating: 4 }],
    structured: { dish_id: null, dish_name: tea.name, price_paid_xof: null },
  });
});

test("prix par produit, attente vérifiée, phrase et trois ambiances passent par le récapitulatif", async () => {
  setFlags({ "beta-avis-structure": true, "beta-ambiances": true, "beta-accueil": true });
  await mount();
  await rate();
  await press("review-details");
  await type("review-paid-0", "3 000");
  await type("review-comment-0", "Encore chaud.");
  await type("review-paid-1", "2000");
  await type("review-comment-1", "Peu de sucre.");
  await type("review-price", "8 500");
  expect(byId("review-price").props.value).toBe("8500");
  await type("review-service-wait", "181");
  expect(byId("review-check").props.disabled).toBe(true);
  await type("review-service-wait", "14");
  for (const code of ["maquis", "calme", "terrasse"]) await press(`review-ambiance-${code}`);
  expect(byId("review-ambiance-business").props.disabled).toBe(true);
  await press("review-ambiance-calme");
  await press("review-ambiance-business");
  await type("review-text", "Service rapide");
  expect(byId("review-text").props.maxLength).toBe(140);
  await press("review-check");
  await press("review-submit");
  expect(mockAttach.mock.calls[0][1]).toMatchObject({
    review_products: [{ name: corn.name, price_paid_xof: 3000, comment: "Encore chaud." }, { name: tea.name, price_paid_xof: 2000, comment: "Peu de sucre." }],
    texte_avis: "Service rapide",
    structured: { dish_id: mockDish.id, dish_name: corn.name, service_wait_minutes: 14, price_paid_xof: 8500, ambiances: ["maquis", "terrasse", "business"] },
  });
});

test("le prix par personne hors bornes est signalé puis omis", async () => {
  setFlags({ "beta-avis-structure": true });
  await mount();
  await rate();
  await press("review-details");
  await type("review-price", "50");
  expect(has("review-price-bounds")).toBe(true);
  await press("review-check");
  await press("review-submit");
  expect(mockAttach.mock.calls[0][1].structured.price_paid_xof).toBeNull();
});

test("ambiances seules, sans prix par personne", async () => {
  setFlags({ "beta-ambiances": true });
  await mount();
  await rate();
  await press("review-details");
  expect(has("review-price")).toBe(false);
  await press("review-ambiance-tete-a-tete");
  await press("review-check");
  await press("review-submit");
  expect(mockAttach.mock.calls[0][1].structured).toEqual({ ambiances: ["tete-a-tete"] });
});

test("le brouillon conserve les notes et « Garder en privé » les décoche sans les publier", async () => {
  await mount();
  await rate();
  await press("review-save");
  await act(async () => renderer.unmount());
  await mount();
  expect(byId("review-cuisine").props.children).toBe("4,5 / 5");
  expect(byId("review-check").props.disabled).toBe(false);
  await press("review-private");
  await act(async () => renderer.unmount());
  await mount();
  expect(byId("review-check").props.disabled).toBe(true);
  const saved = await loadReviewDraft("alex", "visit");
  expect(saved?.products?.map(p => [p.shared, p.rating])).toEqual([[false, 5], [false, 4]]);
  expect(mockAttach).not.toHaveBeenCalled();
});
