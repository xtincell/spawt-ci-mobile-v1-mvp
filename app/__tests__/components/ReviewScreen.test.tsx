import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { saveReviewDraft, loadReviewDraft } from "../../src/lib/review-drafts";
const mockT = (key: string, p?: Record<string, unknown>) => key === "review.title" ? `Avis ${p?.place_name}` : key;
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: mockT }) }));
const mockBack = jest.fn();
jest.mock("expo-router", () => ({ useLocalSearchParams: () => ({ spawt_id: "visit" }), useRouter: () => ({ back: mockBack, canGoBack: () => true, replace: jest.fn() }) }));
jest.mock("react-native-safe-area-context", () => {
 const R = jest.requireActual("react"); const RN = jest.requireActual("react-native");
 return { SafeAreaView: ({ children }: { children: React.ReactNode }) => R.createElement(RN.View, null, children) };
});
jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("../../src/lib/data-source", () => ({ isSupabaseConfigured: true, getPlace: () => Promise.resolve({ name: "La Grande République" }) }));
jest.mock("../../src/lib/use-menu-items", () => ({ useMenuItems: () => ({ items: [], loading: false }) }));
const mockVisible = jest.fn();
jest.mock("../../src/lib/data-source.supabase", () => ({ isReviewVisible: (...args: string[]) => mockVisible(...args) }));
const mockUpload = jest.fn();
jest.mock("../../src/lib/storage-photos", () => ({ uploadReviewPhoto: (...a: unknown[]) => mockUpload(...a), compressPhoto: jest.fn() }));
jest.mock("../../src/lib/review-drafts", () => ({ ...jest.requireActual("../../src/lib/review-drafts"), removeDraftPhotos: jest.fn().mockResolvedValue(undefined) }));
const mockAttach = jest.fn();
const dish = { id: null, name: "Alloco", offMenu: true, price: null };
const mockState = { spawter: { id: "alex" }, spawts: [{ id: "visit", spawter_id: "alex", place_id: "place", is_seed: false, is_cancelled: false, note_etoiles: null }], attachReviewToSpawt: mockAttach };
jest.mock("../../src/store/spawter-store", () => ({ useSpawterStore: (select: (s: typeof mockState) => unknown) => select(mockState) }));
import ReviewScreen from "../../app/review/[spawt_id]";
let renderer: TestRenderer.ReactTestRenderer;
beforeEach(async () => { await AsyncStorage.clear(); mockBack.mockReset(); mockUpload.mockReset(); mockAttach.mockReset(); jest.spyOn(Alert, "alert").mockImplementation(() => undefined); });
afterEach(async () => { if (renderer) await act(async () => renderer.unmount()); jest.restoreAllMocks(); });
async function mount() { await act(async () => { renderer = TestRenderer.create(<ReviewScreen />); }); }
test("reprend un brouillon avec le nom réel, calcule 4,3 et bloque la double publication", async () => {
 await saveReviewDraft("alex", "visit", { note_cuisine: 5, note_cadre: 4, note_service: 4, tags: [], text: "Mon avis", photoUris: [] });
 let release!: (value: { persisted: "queued" }) => void;
 mockAttach.mockImplementation(() => new Promise(resolve => { release = resolve; }));
 await mount();
 expect(renderer.root.findByProps({ testID: "review-place-name" }).props.children).toBe("Avis La Grande République");
 expect(renderer.root.findByProps({ testID: "review-submit" }).props.disabled).toBe(true);
 await act(async () => { renderer.root.findByProps({ testID: "review-submit" }).props.onPress(); });
 expect(mockAttach).not.toHaveBeenCalled();
 await act(async () => { renderer.root.findByProps({ testID: "review-dish-search" }).props.onChangeText("Alloco"); });
 expect((await loadReviewDraft("alex", "visit"))?.dishQuery).toBe("Alloco");
 await act(async () => { renderer.root.findByProps({ testID: "review-dish-keep-typed" }).props.onPress(); });
 const submit = renderer.root.findByProps({ testID: "review-submit" }).props.onPress;
 await act(async () => { submit(); submit(); });
 expect(mockAttach).toHaveBeenCalledTimes(1);
 expect(mockAttach).toHaveBeenCalledWith("visit", expect.objectContaining({ note_cuisine: 5, note_cadre: 4, note_service: 4, note_etoiles: 4, texte_avis: "Mon avis" }));
 await act(async () => { release({ persisted: "queued" }); });
 expect(Alert.alert).toHaveBeenCalledWith("review.queued_title", "review.queued_body", expect.any(Array), { cancelable: false });
 expect(mockBack).not.toHaveBeenCalled();
 expect(await loadReviewDraft("alex", "visit")).toMatchObject({ text: "Mon avis", dish });
});
test("un upload refusé conserve les photos et ne publie pas un avis amputé", async () => {
 await saveReviewDraft("alex", "visit", { dish, note_cuisine: 5, note_cadre: 4, note_service: 4, tags: [], text: "À conserver", photoUris: ["file:///documents/review-drafts/image.jpg"] });
 mockUpload.mockResolvedValue(null);
 await mount();
 expect(renderer.root.findByProps({ testID: "review-photo-0" }).props.source.uri).toContain("image.jpg");
 await act(async () => { renderer.root.findByProps({ testID: "review-submit" }).props.onPress(); });
 expect(mockAttach).not.toHaveBeenCalled();
 expect(Alert.alert).toHaveBeenCalledWith("review.publish_error_title", "review.publish_failed");
 expect(renderer.root.findByProps({ testID: "review-error" }).props.children).toBe("review.publish_failed");
 expect((await loadReviewDraft("alex", "visit"))?.photoUris).toHaveLength(1);
});

test("la vue publique doit confirmer l’avis avant l’annonce et le nettoyage", async () => {
 const draft = { dish, note_cuisine: 5 as const, note_cadre: 4 as const, note_service: 4 as const,
   tags: [], text: "À conserver", photoUris: ["file:///documents/review-drafts/image.jpg"] };
 await saveReviewDraft("alex", "visit", draft);
 mockUpload.mockResolvedValue("alex/visit/0.jpg");
 mockAttach.mockResolvedValue({ persisted: "remote" });
 mockVisible.mockResolvedValueOnce(false).mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce(true);
 await mount();
 for (const _ of [1, 2]) {
   await act(async () => { renderer.root.findByProps({ testID: "review-submit" }).props.onPress(); });
   expect(mockVisible).toHaveBeenCalledWith("visit", "place", "alex");
   expect(Alert.alert).toHaveBeenLastCalledWith("review.visibility_title", "review.visibility_pending");
   expect(await loadReviewDraft("alex", "visit")).toMatchObject(draft);
 }
 await act(async () => { renderer.root.findByProps({ testID: "review-submit" }).props.onPress(); });
 expect(Alert.alert).toHaveBeenLastCalledWith("review.published_title", "review.published_body", expect.any(Array), { cancelable: false });
 expect(await loadReviewDraft("alex", "visit")).toBeNull();
});
