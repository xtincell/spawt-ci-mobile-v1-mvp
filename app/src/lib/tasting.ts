import type { SpawtCheckin, ReviewProduct } from "../types/spawt";
import { isStarRating, legacyReviewRating, readReviewRatings } from "./review-ratings";
import { normalizeDish, type ReviewDish, type StructuredReviewFields } from "./review-structured";

export const productKey = (d: Pick<ReviewDish, "id" | "name">) => d.id ?? d.name.trim().toLocaleLowerCase("fr");

export function confirmedProducts(values: unknown): ReviewDish[] {
  const unique = new Map<string, ReviewDish>();
  if (Array.isArray(values)) for (const raw of values) {
    const item = normalizeDish(raw);
    if (item && item.id === raw.id) unique.set(productKey(item), item);
  }
  return [...unique.values()];
}

export function journalEntry(row: SpawtCheckin, owner: string | undefined): boolean {
  return !!owner && row.spawter_id === owner && !row.is_cancelled && !row.is_seed &&
    row.check_in_type !== "passive" && !!row.checked_in_at && confirmedProducts(row.consumed_products).length > 0;
}

/** À l'envoi, le journal du compte prime sur toute la sélection de l'interface. */
export function checkTastingReview(row: SpawtCheckin, patch: {
  note_cuisine?: number; note_service?: number; note_cadre?: number; note_etoiles: number;
  review_products?: ReviewProduct[]; photos: string[]; structured?: StructuredReviewFields;
}) {
  const items = patch.review_products;
  const ratings = readReviewRatings(patch);
  if (!journalEntry(row, row.spawter_id) || !items?.length || !ratings) throw Error("incomplete_tasting");
  const allowed = confirmedProducts(row.consumed_products);
  const seen = new Set<string>();
  const photos = new Set<number>();
  let sum = 0;
  for (const item of items) {
    const key = productKey(item);
    if (!allowed.some(d => d.id === item.id && d.name === item.name) || seen.has(key) || !isStarRating(item.rating))
      throw Error("invalid_tasting_product");
    for (const i of item.photo_indexes ?? []) {
      if (!Number.isInteger(i) || i < 0 || i >= patch.photos.length || photos.has(i)) throw Error("invalid_tasting_photo");
      photos.add(i);
    }
    sum += item.rating;
    seen.add(key);
  }
  const old = patch.structured;
  if ((old?.dish_id && old.dish_id !== items[0]!.id) || (old?.dish_name && old.dish_name !== items[0]!.name))
    throw Error("private_tasting_product");
  if (ratings.note_cuisine !== sum / items.length || legacyReviewRating(ratings) !== patch.note_etoiles)
    throw Error("invalid_tasting_score");
}
