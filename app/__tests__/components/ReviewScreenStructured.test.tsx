// Écran d'avis de la bêta 1 : drapeaux éteints = formulaire de la 63 ; allumés = triple note
// obligatoire puis tuiles facultatives (plat, prix payé, phrase, ambiances), dépliées en place.
import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { saveReviewDraft } from "../../src/lib/review-drafts";
import { useFeatureFlagsStore } from "../../src/store/feature-flags";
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
jest.mock("../../src/lib/review-drafts", () => ({ ...jest.requireActual("../../src/lib/review-drafts"), removeDraftPhotos: jest.fn().mockResolvedValue(undefined) }));
const mockDish = { id: "a1b2c3d4-0000-4000-8000-000000000001", place_id: "place", name: "Garba royal", place_name: "Le Chā", price_xof: 1500, observed_on: "2026-11-26", photo_url: null, is_published: true };
jest.mock("../../src/lib/use-menu-items", () => ({ useMenuItems: () => ({ items: [mockDish], failed: false, loading: false, reload: jest.fn() }) }));
const mockAttach = jest.fn();
const mockState = { spawter: { id: "alex" }, spawts: [{ id: "visit", spawter_id: "alex", place_id: "place", is_seed: false, is_cancelled: false, is_verified: true, arrived_at: new Date().toISOString(), note_etoiles: null }], attachReviewToSpawt: mockAttach };
jest.mock("../../src/store/spawter-store", () => ({ useSpawterStore: (select: (s: typeof mockState) => unknown) => select(mockState) }));
import ReviewScreen from "../../app/review/[spawt_id]";

let renderer: TestRenderer.ReactTestRenderer;
const byId = (testID: string) => renderer.root.findByProps({ testID });
const has = (testID: string) => renderer.root.findAllByProps({ testID }).length > 0;
const label = (testID: string) => renderer.root.findAll(n => n.props.testID === testID && n.props.accessibilityLabel !== undefined)[0]?.props.accessibilityLabel;
const press = async (testID: string) => { await act(async () => { byId(testID).props.onPress(); }); };
const type = async (testID: string, text: string) => { await act(async () => { byId(testID).props.onChangeText(text); }); };
const setFlags = (flags: Record<string, boolean>) => useFeatureFlagsStore.setState({ flags });
async function mount() { await act(async () => { renderer = TestRenderer.create(<ReviewScreen />); }); }
async function rate() { for (const c of ["note_cuisine", "note_cadre", "note_service"]) await press(`review-${c}-4`); }

beforeEach(async () => {
 await AsyncStorage.clear(); mockAttach.mockReset(); mockAttach.mockResolvedValue({ persisted: "remote" });
 jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
});
afterEach(async () => { if (renderer) await act(async () => renderer.unmount()); jest.restoreAllMocks(); setFlags({}); });

test("drapeaux éteints : le formulaire de la 63, sans tuile ni ambiance, et l'avis sans champ de la bêta", async () => {
 setFlags({});
 await saveReviewDraft("alex", "visit", { note_cuisine: 5, note_cadre: 4, note_service: 4, tags: [], text: "Mon avis", photoUris: [] });
 await mount();
 expect(has("review-structured")).toBe(false);
 expect(has("review-tile-dish")).toBe(false);
 expect(has("review-ambiances")).toBe(false);
 expect(byId("review-text").props.maxLength).toBe(500);
 await press("review-submit");
 expect(mockAttach).toHaveBeenCalledTimes(1);
 expect("structured" in mockAttach.mock.calls[0][1]).toBe(false);
});

test("drapeaux allumés : la note reste obligatoire, puis plat, prix, ambiances partent avec l'avis", async () => {
 setFlags({ "beta-avis-structure": true, "beta-ambiances": true });
 await mount();
 expect(has("review-structured")).toBe(true);
 expect(byId("review-place-name").props.children).toBe("Avis Le Chā");
 expect(has("review-verified")).toBe(true);
 for (const tile of ["dish", "price", "phrase", "ambiance", "photos", "tags"]) expect(has(`review-tile-${tile}`)).toBe(true);
 expect(byId("review-submit").props.disabled).toBe(true);
 await rate();
 expect(byId("review-word-note_cuisine").props.children).toBe("betaAvis.words.4");
 expect(byId("review-submit").props.disabled).toBe(false);

 await press("review-tile-dish");
 expect(has("review-panel-dish")).toBe(true);
 await press(`review-dish-option-${mockDish.id}`);
 expect(has("review-dish-chosen")).toBe(true);

 // Une seule tuile ouverte : ouvrir le prix replie le plat, qui montre sa valeur.
 await press("review-tile-price");
 expect(has("review-panel-dish")).toBe(false);
 expect(label("review-tile-dish")).toBe("betaAvis.tile_filled_a11y");
 await type("review-price", "8 500");
 expect(byId("review-price").props.value).toBe("8500");

 await press("review-tile-ambiance");
 for (const code of ["maquis", "calme", "terrasse"]) await press(`review-ambiance-${code}`);
 expect(byId("review-ambiance-business").props.disabled).toBe(true);
 await press("review-ambiance-calme");
 await press("review-ambiance-business");

 await press("review-tile-phrase");
 await type("review-text", "Le garba est bien chaud");
 expect(byId("review-text").props.maxLength).toBe(140);

 await press("review-submit");
 expect(mockAttach).toHaveBeenCalledWith("visit", expect.objectContaining({
  note_cuisine: 4, note_cadre: 4, note_service: 4, texte_avis: "Le garba est bien chaud",
  structured: { dish_id: mockDish.id, dish_name: "Garba royal", price_paid_xof: 8500, ambiances: ["maquis", "terrasse", "business"] },
 }));
});

test("rien de facultatif ne bloque : un prix hors bornes est signalé et ne part pas", async () => {
 setFlags({ "beta-avis-structure": true, "beta-ambiances": true });
 await mount();
 await rate();
 await press("review-tile-price");
 await type("review-price", "50");
 expect(has("review-price-bounds")).toBe(true);
 expect(byId("review-submit").props.disabled).toBe(false);
 await press("review-submit");
 expect(mockAttach.mock.calls[0][1].structured).toEqual({ dish_id: null, dish_name: null, price_paid_xof: null, ambiances: [] });
});

test("un plat pas sur la carte se garde par son nom, et se retire", async () => {
 setFlags({ "beta-avis-structure": true });
 await mount();
 await rate();
 expect(has("review-tile-ambiance")).toBe(false);
 await press("review-tile-dish");
 await type("review-dish-search", "Mochi mangue");
 await press("review-dish-keep-typed");
 expect(has("review-dish-chosen")).toBe(true);
 await press("review-dish-remove");
 expect(has("review-dish-chosen")).toBe(false);
 await type("review-dish-search", "Mochi mangue");
 await press("review-dish-keep-typed");
 await press("review-submit");
 expect(mockAttach.mock.calls[0][1].structured).toEqual({ dish_id: null, dish_name: "Mochi mangue", price_paid_xof: null });
});

test("ambiances seules : la grille s'ajoute au formulaire de la 63", async () => {
 setFlags({ "beta-ambiances": true });
 await saveReviewDraft("alex", "visit", { note_cuisine: 5, note_cadre: 4, note_service: 4, tags: [], text: "", photoUris: [] });
 await mount();
 expect(has("review-structured")).toBe(false);
 expect(has("review-ambiances")).toBe(true);
 await press("review-ambiance-tete-a-tete");
 await press("review-submit");
 expect(mockAttach.mock.calls[0][1].structured).toEqual({ ambiances: ["tete-a-tete"] });
});

test("le brouillon garde les champs de la bêta d'une ouverture à l'autre", async () => {
 setFlags({ "beta-avis-structure": true, "beta-ambiances": true });
 await saveReviewDraft("alex", "visit", { note_cuisine: 4, note_cadre: 4, note_service: 3, tags: [], text: "", photoUris: [],
  dish: { id: null, name: "Cheese Corn Dog", price: 3000, offMenu: false }, pricePaid: "8500", ambiances: ["calme"] });
 await mount();
 expect(label("review-tile-dish")).toBe("betaAvis.tile_filled_a11y");
 expect(label("review-tile-price")).toBe("betaAvis.tile_filled_a11y");
 expect(label("review-tile-phrase")).toBe("betaAvis.tile_empty_a11y");
 await press("review-submit");
 expect(mockAttach.mock.calls[0][1].structured).toEqual({ dish_id: null, dish_name: "Cheese Corn Dog", price_paid_xof: 8500, ambiances: ["calme"] });
});
