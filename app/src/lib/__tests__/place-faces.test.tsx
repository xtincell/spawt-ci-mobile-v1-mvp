import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { listReviewsForPlace, type PlaceReview } from "../data-source";
import { forgetPlaceFaces, loadPlaceFaces, usePlaceFaces } from "../place-faces";
import { notifyReviewChanged } from "../review-events";

jest.mock("../data-source", () => ({ listReviewsForPlace: jest.fn() }));
const read = jest.mocked(listReviewsForPlace);
const review = (id: string): PlaceReview => ({
  id, spawter_id: "author", spawter_display_name: "Camille", spawter_avatar_url: null,
  note_etoiles: 4, texte_avis: null, photos: [], created_at: "2026-12-19", is_seed: false,
});
beforeEach(() => { read.mockReset(); forgetPlaceFaces(); });

it("une publication invalide seulement le bon lieu", async () => {
  read.mockResolvedValueOnce([review("a")])
    .mockResolvedValueOnce([review("b")]).mockResolvedValueOnce([review("fresh")]);
  expect(await loadPlaceFaces("A")).toEqual([review("a")]);
  await loadPlaceFaces("B");
  notifyReviewChanged("A");
  expect(await loadPlaceFaces("A")).toEqual([review("fresh")]);
  expect(await loadPlaceFaces("B")).toEqual([review("b")]);
  expect(read).toHaveBeenCalledTimes(3);
});

it("le résultat antérieur à la publication ne peut ni supprimer le nouveau chargement ni écraser le cache", async () => {
  let done!: (rows: PlaceReview[]) => void;
  const slow = new Promise<PlaceReview[]>(resolve => { done = resolve; });
  read.mockReturnValueOnce(slow).mockResolvedValueOnce([review("fresh")]);
  const old = loadPlaceFaces("A");
  await Promise.resolve();
  notifyReviewChanged("A");
  const next = loadPlaceFaces("A");
  expect(next).toBe(loadPlaceFaces("A"));
  await next;
  done([review("stale")]);
  await old;
  expect(await loadPlaceFaces("A")).toEqual([review("fresh")]);
  expect(read).toHaveBeenCalledTimes(2);
});

it("une carte montée rafraîchit ses auteurs et un refus efface les anciens visages", async () => {
  read.mockResolvedValueOnce([review("before")]).mockResolvedValueOnce([review("after")]).mockRejectedValueOnce(new Error("denied"));
  let current: string | undefined;
  function Card() { current = usePlaceFaces("A")?.[0]?.id; return null; }
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(<Card />); });
  try {
    expect(current).toBe("before");
    await act(async () => { notifyReviewChanged("B"); });
    expect(read).toHaveBeenCalledTimes(1);
    await act(async () => { notifyReviewChanged("A"); });
    expect(current).toBe("after");
    await act(async () => { notifyReviewChanged("A"); });
    expect(current).toBeUndefined();
  } finally { act(() => tree.unmount()); }
});
