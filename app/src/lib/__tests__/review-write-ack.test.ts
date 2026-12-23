const mockSingle = jest.fn();
const mockBuilder = { update: jest.fn(), eq: jest.fn(), select: jest.fn(), abortSignal: jest.fn(), maybeSingle: mockSingle };
for (const name of ["update", "eq", "select", "abortSignal"] as const) mockBuilder[name].mockImplementation(() => mockBuilder);
const mockFrom = jest.fn((_name: string) => mockBuilder);
jest.mock("../supabase", () => ({ supabase: { from: (name: string) => mockFrom(name) } }));
import { isReviewVisible, updateSpawtInSupabase } from "../data-source.supabase";
test("une mise à jour à zéro ligne n'est jamais acquittée", async () => {
 mockSingle.mockResolvedValueOnce({ data: null, error: null });
 expect(await updateSpawtInSupabase("missing", { note_etoiles: 4 })).toBe(false);
 mockSingle.mockResolvedValueOnce({ data: { id: "found" }, error: null });
 expect(await updateSpawtInSupabase("found", { note_etoiles: 4 })).toBe(true);
});

test("la visibilité est vérifiée sur le bon lieu et pour l’auteur dans public_reviews", async () => {
 mockBuilder.eq.mockClear();
 mockSingle.mockResolvedValueOnce({ data: null, error: null })
   .mockResolvedValueOnce({ data: { id: "visit" }, error: { message: "error" } })
   .mockResolvedValueOnce({ data: { id: "visit" }, error: null });
 expect(await isReviewVisible("visit", "place", "owner")).toBe(false);
 expect(mockFrom).toHaveBeenLastCalledWith("public_reviews");
 expect(mockBuilder.eq.mock.calls).toEqual([["id", "visit"], ["place_id", "place"], ["spawter_id", "owner"]]);
 expect(await isReviewVisible("visit", "place", "owner")).toBe(false);
 expect(await isReviewVisible("visit", "place", "owner")).toBe(true);
});
