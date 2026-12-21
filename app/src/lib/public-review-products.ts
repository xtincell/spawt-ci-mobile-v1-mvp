import type { ReviewProduct } from "../types/spawt";
import { isStarRating } from "./review-ratings";

type Row = Record<string, unknown>;
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const UUID = /^[0-9a-f-]{36}$/i;

/** Seuls les produits publiés sont fournis par la vue public_reviews. */
export function publicProducts(raw: unknown, photoPositions: Map<number, number>): ReviewProduct[] {
  if (!Array.isArray(raw)) return [];
  const products: ReviewProduct[] = [];
  for (const value of raw) {
    if (!value || typeof value !== "object") continue;
    const p = value as Row;
    const name = str(p.name)?.trim();
    if (!name || !isStarRating(p.rating)) continue;
    const item: ReviewProduct = { id: typeof p.id === "string" && UUID.test(p.id) ? p.id : null, name, rating: p.rating };
    const comment = str(p.comment)?.trim();
    const price = num(p.price_paid_xof);
    if (comment) item.comment = comment;
    if (price !== null && Number.isInteger(price) && price >= 0) item.price_paid_xof = price;
    if (Array.isArray(p.photo_indexes)) {
      const positions = p.photo_indexes.flatMap(i => photoPositions.has(i) ? [photoPositions.get(i)!] : []);
      if (positions.length) item.photo_indexes = positions;
    }
    products.push(item);
  }
  return products;
}
