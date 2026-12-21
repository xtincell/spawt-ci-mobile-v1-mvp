// Les trois derniers avis d'un lieu, pour la note à visages de la carte d'accueil.
// Chargés à la demande, carte par carte, et gardés le temps de la session : revenir sur
// l'accueil ne les redemande pas. Seuls les avis publics de la base sont lus — aucun avis
// d'exemple, aucun avis d'équipe du site.

import { useEffect, useState } from "react";
import { listReviewsForPlace, type PlaceReview } from "./data-source";
import { subscribeReviewChanges } from "./review-events";

export const FACES_COUNT = 3;

const known = new Map<string, PlaceReview[]>();
const pending = new Map<string, Promise<PlaceReview[]>>();
const listeners = new Set<(placeId?: string) => void>();

export function loadPlaceFaces(placeId: string): Promise<PlaceReview[]> {
  const cached = known.get(placeId);
  if (cached) return Promise.resolve(cached);
  let request = pending.get(placeId);
  if (!request) {
    request = Promise.resolve()
      .then(() => listReviewsForPlace(placeId, FACES_COUNT, { offset: 0, order: "recent", search: "" }))
      .then((rows) => {
        const latest = rows.slice(0, FACES_COUNT);
        // Une lecture commencée avant la publication ne peut pas remplacer la nouvelle.
        if (pending.get(placeId) === request) known.set(placeId, latest);
        return latest;
      })
      .finally(() => { if (pending.get(placeId) === request) pending.delete(placeId); });
    pending.set(placeId, request);
  }
  return request;
}

/** Oublie les avis gardés (un avis vient d'être publié, ou entre deux tests). */
export function forgetPlaceFaces(placeId?: string): void {
  if (placeId) { known.delete(placeId); pending.delete(placeId); }
  else { known.clear(); pending.clear(); }
  for (const refresh of listeners) refresh(placeId);
}

subscribeReviewChanges(forgetPlaceFaces);

/**
 * Les trois derniers avis d'un lieu ; `null` tant qu'ils ne sont pas lus (ou si la lecture
 * échoue : la carte garde alors sa note sans visages, et la pastille ouvre la fiche).
 */
export function usePlaceFaces(placeId: string, enabled = true): PlaceReview[] | null {
  const [snapshot, setSnapshot] = useState(() => ({ id: placeId, rows: known.get(placeId) ?? null }));
  useEffect(() => {
    if (!enabled) return undefined;
    let generation = 0;
    const refresh = (changed?: string) => {
      if (changed && changed !== placeId) return;
      const current = ++generation;
      setSnapshot({ id: placeId, rows: known.get(placeId) ?? null });
      void loadPlaceFaces(placeId).then(rows => {
        if (current === generation) setSnapshot({ id: placeId, rows });
      }).catch(() => undefined);
    };
    listeners.add(refresh);
    refresh();
    return () => { generation++; listeners.delete(refresh); };
  }, [placeId, enabled]);
  return enabled && snapshot.id === placeId ? snapshot.rows : null;
}

/** La première phrase d'un avis, mise en avant sur la carte (comme sur le site). */
export function reviewLead(text: string | null | undefined): string {
  const clean = (text ?? "").trim();
  const match = /^(.+?[.!?…])\s+\S/.exec(clean);
  return match?.[1] ?? clean;
}
