// Les trois derniers avis d'un lieu, pour la note à visages de la carte d'accueil.
// Chargés à la demande, carte par carte, et gardés le temps de la session : revenir sur
// l'accueil ne les redemande pas. Seuls les avis publics de la base sont lus — aucun avis
// d'exemple, aucun avis d'équipe du site.

import { useEffect, useState } from "react";
import { listReviewsForPlace, type PlaceReview } from "./data-source";

export const FACES_COUNT = 3;

const known = new Map<string, PlaceReview[]>();
const pending = new Map<string, Promise<PlaceReview[]>>();

export function loadPlaceFaces(placeId: string): Promise<PlaceReview[]> {
  const cached = known.get(placeId);
  if (cached) return Promise.resolve(cached);
  let request = pending.get(placeId);
  if (!request) {
    request = Promise.resolve()
      .then(() => listReviewsForPlace(placeId, FACES_COUNT, { offset: 0, order: "recent", search: "" }))
      .then((rows) => {
        const latest = rows.slice(0, FACES_COUNT);
        known.set(placeId, latest);
        return latest;
      })
      .finally(() => pending.delete(placeId));
    pending.set(placeId, request);
  }
  return request;
}

/** Oublie les avis gardés (un avis vient d'être publié, ou entre deux tests). */
export function forgetPlaceFaces(placeId?: string): void {
  if (placeId) known.delete(placeId);
  else known.clear();
}

/**
 * Les trois derniers avis d'un lieu ; `null` tant qu'ils ne sont pas lus (ou si la lecture
 * échoue : la carte garde alors sa note sans visages, et la pastille ouvre la fiche).
 */
export function usePlaceFaces(placeId: string, enabled = true): PlaceReview[] | null {
  const [reviews, setReviews] = useState<PlaceReview[] | null>(() => known.get(placeId) ?? null);
  useEffect(() => {
    if (!enabled) return undefined;
    let current = true;
    setReviews(known.get(placeId) ?? null);
    loadPlaceFaces(placeId).then((rows) => { if (current) setReviews(rows); }).catch(() => undefined);
    return () => { current = false; };
  }, [placeId, enabled]);
  return reviews;
}

/** La première phrase d'un avis, mise en avant sur la carte (comme sur le site). */
export function reviewLead(text: string | null | undefined): string {
  const clean = (text ?? "").trim();
  const match = /^(.+?[.!?…])\s+\S/.exec(clean);
  return match?.[1] ?? clean;
}
