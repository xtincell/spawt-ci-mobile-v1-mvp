import type { ReviewProduct } from "../types/spawt";
import type { ReviewDraft } from "./review-drafts";
import { isStarRating, readReviewRatings, type StarRating } from "./review-ratings";
import { parseServiceMinutes, type ReviewDish } from "./review-structured";
import { confirmedProducts } from "./tasting";

export interface ProductDraft {
  key: string;
  dish: ReviewDish;
  shared: boolean;
  rating: StarRating | null;
  comment: string;
  pricePaid: string;
}

/** Le spawt du compte fait foi. Ni le nom, ni l'identifiant, ni la sélection du
 * brouillon ne peuvent introduire un produit qui n'appartient pas à ce repas. */
export function bindProducts(consumed: readonly ReviewDish[] | null | undefined, draft: ReviewDraft): ProductDraft[] {
  const products: ProductDraft[] = [];
  for (const dish of confirmedProducts(consumed)) {
    const key = JSON.stringify([dish.id, dish.name]);
    const saved = Array.isArray(draft.products) ? draft.products.find(p => p?.key === key) : null;
    products.push({
      key, dish,
      shared: draft.products === undefined || saved?.shared === true,
      rating: isStarRating(saved?.rating) ? saved.rating : null,
      comment: typeof saved?.comment === "string" ? saved.comment.slice(0, 420) : "",
      pricePaid: typeof saved?.pricePaid === "string" ? saved.pricePaid.replace(/\D/g, "").slice(0, 7) : "",
    });
  }
  return products;
}

export function prepareReview(consumed: readonly ReviewDish[] | null | undefined, draft: ReviewDraft, allowWait: boolean) {
  const products = bindProducts(consumed, draft);
  const shared = products.filter(p => p.shared);
  const missing = shared.filter(p => !p.rating).length;
  const cuisine = shared.length && !missing ? shared.reduce((sum, p) => sum + p.rating!, 0) / shared.length : null;
  const ratings = readReviewRatings({ ...draft, note_cuisine: cuisine });
  const minutes = allowWait ? parseServiceMinutes(draft.serviceMinutes ?? "") : null;
  const badWait = allowWait && !!draft.serviceMinutes && minutes === null;
  const prompt = !shared.length ? "reviewProducts.select" : missing ? "reviewProducts.tasteMissing"
    : !draft.note_cadre && !draft.note_service ? "reviewProducts.bothMissing"
    : !draft.note_cadre ? "reviewProducts.settingMissing" : !draft.note_service ? "reviewProducts.serviceMissing"
    : badWait ? "betaHome.review.bounds" : "reviewProducts.check";
  // Les photos liées à un produit privé restent sur l'appareil. Les indices
  // transmis se rapportent aux photos effectivement envoyées, après filtrage.
  const photos = draft.photoUris.slice(0, 3).filter(uri => {
    const target = draft.photoTargets?.[uri];
    return shared.length && (target == null || shared.some(p => p.key === target));
  });
  const reviewProducts: ReviewProduct[] = [];
  if (ratings && !badWait) {
    for (const product of shared) {
      const { dish, comment, pricePaid, rating, key } = product;
      const indexes = photos.flatMap((uri, i) => draft.photoTargets?.[uri] === key ? [i] : []);
      reviewProducts.push({
        id: dish.id, name: dish.name, rating: rating!,
        ...(comment.trim() ? { comment: comment.trim() } : {}),
        ...(/^\d{1,7}$/.test(pricePaid) ? { price_paid_xof: Number(pricePaid) } : {}),
        ...(indexes.length ? { photo_indexes: indexes } : {}),
      });
    }
  }
  return { products, shared, missing, prompt, cuisine, ratings, minutes, photos, reviewProducts, complete: !!ratings && !badWait };
}

export type PreparedReview = ReturnType<typeof prepareReview>;
