const mockQuery = { from: jest.fn(), select: jest.fn(), eq: jest.fn(), maybeSingle: jest.fn() };
jest.mock("../supabase", () => ({ supabase: { from: (table: string) => mockQuery.from(table) } }));
jest.mock("../storage-photos", () => ({
  resolveReviewPhotoUrls: async () => new Map([["milk", "https://example.test/milk"]]),
}));

import { getBandeReviewFromSupabase } from "../bande-social.supabase";

const id = "11111111-1111-4111-8111-000000000003";
const row = {
  id, places: { name: "Le Chā" }, note_globale: 3.8, note_cuisine: 4.5,
  photos: ["expirée", "milk"], texte_avis: "Belle soirée",
};
beforeEach(() => {
  jest.clearAllMocks();
  mockQuery.from.mockReturnValue(mockQuery);
  mockQuery.select.mockReturnValue(mockQuery);
  mockQuery.eq.mockReturnValue(mockQuery);
});

it("lit uniquement les produits partagés et préserve l'attribution des photos après une erreur de lien", async () => {
  mockQuery.maybeSingle.mockResolvedValueOnce({ data: {
    ...row,
    consumed_products: [{ name: "Privé" }],
    review_products: [
      { id, name: "Corn Dog", rating: 5, photo_indexes: [0], comment: "Chaud" },
      { id: null, name: "Thé", rating: 4, price_paid_xof: 2000, photo_indexes: [1] },
      { id: null, name: "Erreur", rating: 6 },
    ],
  }, error: null });
  const review = await getBandeReviewFromSupabase(id);
  expect(mockQuery.from).toHaveBeenCalledWith("public_reviews");
  expect(mockQuery.select).toHaveBeenCalledWith(expect.stringContaining("review_products"));
  expect(mockQuery.select).not.toHaveBeenCalledWith(expect.stringContaining("consumed_products"));
  expect(mockQuery.eq).toHaveBeenCalledWith("is_seed", false);
  expect(mockQuery.eq).toHaveBeenCalledWith("places.is_published", true);
  expect(review?.review_products).toEqual([
    { id, name: "Corn Dog", rating: 5, comment: "Chaud" },
    { id: null, name: "Thé", rating: 4, price_paid_xof: 2000, photo_indexes: [0] },
  ]);
  expect(review?.photos).toEqual(["https://example.test/milk"]);
  expect(JSON.stringify(review)).not.toContain("Privé");
});

it("avant 0112, réessaie sans les produits et conserve l'avis classique", async () => {
  mockQuery.maybeSingle.mockResolvedValueOnce({ error: { code: "42703" } }).mockResolvedValueOnce({ data: row, error: null });
  const review = await getBandeReviewFromSupabase(id);
  expect(mockQuery.select).toHaveBeenCalledTimes(2);
  expect(mockQuery.select.mock.calls[1]?.[0]).not.toContain("review_products");
  expect(review?.review_products).toEqual([]);
  expect(review?.texte).toBe(row.texte_avis);
});

it("une erreur d'accès ne provoque pas de tentative de lecture dégradée", async () => {
  mockQuery.maybeSingle.mockResolvedValueOnce({ error: { code: "42501" } });
  await expect(getBandeReviewFromSupabase(id)).rejects.toEqual({ code: "42501" });
  expect(mockQuery.select).toHaveBeenCalledTimes(1);
});
