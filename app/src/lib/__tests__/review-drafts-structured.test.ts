import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  forgetPendingStructured, keepPendingStructured, loadPendingStructured, loadReviewDraft, reviewDraftIds, saveReviewDraft, type ReviewDraft,
} from "../review-drafts";

const UUID = "a1b2c3d4-0000-4000-8000-000000000001";
const base: ReviewDraft = { note_cuisine: 4, note_cadre: 4, note_service: 3, tags: [], text: "Le corn dog file", photoUris: [] };
beforeEach(() => AsyncStorage.clear());

test("les avis en attente et la saisie libre se retrouvent pour leur compte uniquement", async () => {
  await saveReviewDraft("alex", "visit", { ...base, dishQuery: "Café" });
  await saveReviewDraft("autre", "private", base);
  expect(await reviewDraftIds("alex")).toEqual(new Set(["visit"]));
  expect((await loadReviewDraft("alex", "visit"))?.dishQuery).toEqual("Café");
});

test("le brouillon garde le plat, le prix tapé et les ambiances", async () => {
  const draft: ReviewDraft = { ...base, dish: { id: null, name: "Cheese Corn Dog", price: 3000, offMenu: false }, pricePaid: "8500", ambiances: ["tete-a-tete", "calme"] };
  await saveReviewDraft("alex", "visit", draft);
  expect(await loadReviewDraft("alex", "visit")).toEqual(draft);
});

test("un brouillon de la 63 se relit sans champ de la bêta", async () => {
  await saveReviewDraft("alex", "visit", base);
  const loaded = await loadReviewDraft("alex", "visit");
  expect(loaded).toEqual(base);
  expect(loaded && "dish" in loaded).toBe(false);
});

test("des champs de bêta abîmés sont nettoyés, jamais bloquants", async () => {
  await AsyncStorage.setItem("spawt:review-draft:alex:visit", JSON.stringify({
    ...base, dish: { name: 42 }, pricePaid: "8 5x00", ambiances: ["calme", "calme", "ferme-tard", "maquis", "terrasse", "business"],
  }));
  expect(await loadReviewDraft("alex", "visit")).toEqual({ ...base, dish: null, pricePaid: "8500", ambiances: ["calme", "maquis", "terrasse"] });
});

describe("champs en attente du serveur", () => {
  const fields = { dish_id: UUID, dish_name: "Cheese Corn Dog", price_paid_xof: 8500, ambiances: ["calme" as const] };

  test("gardés par compte et par spawt, puis retirés une fois acceptés", async () => {
    await keepPendingStructured("alex", "visit-1", fields, new Date("2026-12-09T10:00:00Z"));
    await keepPendingStructured("alex", "visit-2", { ambiances: ["maquis"] }, new Date("2026-12-09T10:00:00Z"));
    const now = new Date("2026-12-10T10:00:00Z");
    expect(Object.keys(await loadPendingStructured("alex", now))).toEqual(["visit-1", "visit-2"]);
    expect(await loadPendingStructured("autre", now)).toEqual({});
    expect((await loadPendingStructured("alex", now))["visit-1"]?.fields).toEqual(fields);
    await forgetPendingStructured("alex", "visit-1");
    expect(Object.keys(await loadPendingStructured("alex", now))).toEqual(["visit-2"]);
    await forgetPendingStructured("alex", "visit-2");
    expect(await AsyncStorage.getItem("spawt:review-structured-pending:alex")).toBeNull();
  });

  test("un envoi plus récent n'est pas effacé par l'accusé d'un ancien", async () => {
    await keepPendingStructured("alex", "visit", fields, new Date("2026-12-09T10:00:00Z"));
    const first = (await loadPendingStructured("alex", new Date("2026-12-09T11:00:00Z")))["visit"]!.saved_at;
    await keepPendingStructured("alex", "visit", { ...fields, price_paid_xof: 9000 }, new Date("2026-12-09T12:00:00Z"));
    await forgetPendingStructured("alex", "visit", first);
    expect((await loadPendingStructured("alex", new Date("2026-12-09T13:00:00Z")))["visit"]?.fields.price_paid_xof).toBe(9000);
  });

  test("rien de rempli, rien de gardé ; au-delà de 90 jours, oublié", async () => {
    await keepPendingStructured("alex", "vide", { dish_id: null, dish_name: null, price_paid_xof: null, ambiances: [] });
    expect(await loadPendingStructured("alex")).toEqual({});
    await keepPendingStructured("alex", "vieux", fields, new Date("2026-08-01T10:00:00Z"));
    expect(await loadPendingStructured("alex", new Date("2026-12-09T10:00:00Z"))).toEqual({});
  });
});
