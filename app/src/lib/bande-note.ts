// La note de la Bande ne compte que les avis réels (bêta, drapeau `beta-gout`).
//
// Constat du 09/12/2026 (lecture seule de la base) : `place_adn.weighted_rating` est calculée par
// `recompute_place_adn_full` sur TOUS les avis, avis de démonstration (`is_seed = true`) compris,
// alors que `total_reviews` ne compte que les avis réels. En base : 27 avis de démonstration,
// 4 avis réels. Huit lieux n'ont que des avis de démonstration (Sam's 4,7, La Grande République 5…)
// et un lieu mêle les deux (Madame Antika : 2 réels, 3 de démonstration).
// La 63 affiche donc une note faite d'avis de démonstration sur la fiche (le compte vient de
// `public_reviews`, démonstration comprise), dans Rapide, les listes et les carnets.
//
// Ici, drapeau allumé :
//   - aucun avis réel → pas de note : « Donne le 1er avis » ;
//   - aucun avis de démonstration (`sample_size <= total_reviews`) → la note du serveur, exacte ;
//   - les deux mêlés → la note est recalculée sur les seuls avis réels (vue `public_reviews`,
//     `is_seed = false`), avec la formule du serveur : une voix par dégustation, arrondi final au dixième.
// Drapeau éteint : rien ne change, chaque écran garde sa lecture de la 63.

import { useEffect, useMemo, useState } from "react";
import { useFlag } from "../store/feature-flags";
import { readReviewRatings } from "./review-ratings";
import type { PlaceAdn } from "../types/place";
import { subscribeReviewChanges } from "./review-events";

export const BANDE_NOTE_FLAG = "beta-gout";

export interface BandeNote {
  /** Note sur 5 des seuls avis réels ; `null` = rien à afficher (aucun avis réel, ou en lecture). */
  rating: number | null;
  /** Nombre d'avis réels (le compteur public du serveur). */
  count: number;
  /** Lieu à avis mêlés dont la note réelle n'est pas encore lue. */
  pending: boolean;
}

type AdnNote = Pick<PlaceAdn, "weighted_rating" | "total_reviews" | "sample_size">;

const validRating = (value: number | null | undefined): number | null =>
  typeof value === "number" && Number.isFinite(value) && value >= 1 && value <= 5 ? value : null;

/** Le lieu a-t-il à la fois des avis réels et des avis de démonstration ? */
export function hasMixedReviews(adn: AdnNote): boolean {
  const real = Number.isInteger(adn.total_reviews) ? adn.total_reviews : 0;
  const all = Number.isInteger(adn.sample_size) ? adn.sample_size : 0;
  return real > 0 && all > real;
}

/**
 * La note de la Bande, avis réels seulement. `real` : la note recalculée pour un lieu à avis mêlés
 * (`undefined` tant qu'elle n'est pas lue, `null` si la lecture n'a rien donné).
 */
export function bandeNote(adn: AdnNote, real?: number | null): BandeNote {
  const count = Number.isInteger(adn.total_reviews) && adn.total_reviews > 0 ? adn.total_reviews : 0;
  if (count === 0) return { rating: null, count: 0, pending: false };
  if (!hasMixedReviews(adn)) return { rating: validRating(adn.weighted_rating), count, pending: false };
  if (real === undefined) return { rating: null, count, pending: true };
  return { rating: validRating(real), count, pending: false };
}

export interface RealReviewRow {
  note_cuisine?: number | null;
  note_cadre?: number | null;
  note_service?: number | null;
  note_globale?: number | null;
  note_etoiles?: number | null;
  stade?: string | null;
}

/** Une voix par dégustation. Seule la moyenne du lieu est arrondie ici. */
export function realRatingFromReviews(rows: readonly RealReviewRow[]): number | null {
  let sum = 0;
  let count = 0;
  for (const row of rows) {
    const details = readReviewRatings(row);
    const note = details ? (details.note_cuisine + details.note_cadre + details.note_service) / 3
      : Number(row.note_globale ?? row.note_etoiles);
    if (!Number.isFinite(note) || note < 1 || note > 5) continue;
    sum += note;
    count++;
  }
  return count ? Math.round((sum / count + Number.EPSILON) * 10) / 10 : null;
}

// ── Lecture des notes réelles des lieux à avis mêlés ─────────────────────
// Une seule requête par lot de lieux (micro-file), gardée le temps de la session ; un avis publié
// sur un lieu l'efface. Hors ligne ou sans base : rien n'est lu, la note reste masquée (jamais inventée).

const known = new Map<string, number | null>();
const waiting = new Set<string>();
const listeners = new Set<() => void>();
let flushScheduled = false;

function notify(): void {
  for (const listener of listeners) listener();
}

/** Lit la note réelle des lieux donnés (public_reviews, is_seed = false). Exposé pour les tests. */
export async function fetchRealRatings(placeIds: readonly string[]): Promise<Map<string, number | null>> {
  const out = new Map<string, number | null>();
  if (placeIds.length === 0) return out;
  const { isSupabaseConfigured } = await import("./data-source");
  if (!isSupabaseConfigured) return out;
  const { supabase } = await import("./supabase");
  const { data, error } = await supabase
    .from("public_reviews")
    .select("place_id, note_globale, note_etoiles, note_cuisine, note_cadre, note_service")
    .eq("is_seed", false)
    .in("place_id", [...placeIds])
    .limit(5000);
  if (error || !data) return out;
  const byPlace = new Map<string, RealReviewRow[]>();
  for (const row of data as (RealReviewRow & { place_id: string })[]) {
    const list = byPlace.get(row.place_id) ?? [];
    list.push(row);
    byPlace.set(row.place_id, list);
  }
  for (const id of placeIds) out.set(id, realRatingFromReviews(byPlace.get(id) ?? []));
  return out;
}

function scheduleFlush(): void {
  if (flushScheduled) return;
  flushScheduled = true;
  void Promise.resolve().then(async () => {
    flushScheduled = false;
    const ids = [...waiting];
    waiting.clear();
    if (ids.length === 0) return;
    try {
      const read = await fetchRealRatings(ids);
      for (const [id, rating] of read) known.set(id, rating);
      if (read.size) notify();
    } catch {
      // Lecture manquée : la note reste masquée, elle sera redemandée au prochain affichage.
    }
  });
}

/** Demande la note réelle d'un lieu à avis mêlés (une fois par session). */
export function requestRealRating(placeId: string): void {
  if (known.has(placeId) || waiting.has(placeId)) return;
  waiting.add(placeId);
  scheduleFlush();
}

export function knownRealRating(placeId: string): number | null | undefined {
  return known.has(placeId) ? known.get(placeId) ?? null : undefined;
}

/** Oublie une note réelle lue (un avis vient d'être publié, ou entre deux tests). */
export function forgetRealRatings(placeId?: string): void {
  if (placeId) known.delete(placeId);
  else known.clear();
  notify();
}

// Garde : certains tests remplacent ce module sans l'abonnement.
if (typeof subscribeReviewChanges === "function") subscribeReviewChanges((placeId) => forgetRealRatings(placeId));

function useRealRatingsRevision(enabled: boolean): number {
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!enabled) return undefined;
    const listener = () => setRevision((n) => n + 1);
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, [enabled]);
  return revision;
}

type PlaceAdnNote = AdnNote & { place_id: string };

/** La note de la Bande d'un lieu, avis réels seulement ; `null` drapeau éteint (l'écran garde sa lecture). */
export function useBandeNote(adn: PlaceAdnNote | null | undefined): BandeNote | null {
  const enabled = useFlag(BANDE_NOTE_FLAG);
  const revision = useRealRatingsRevision(enabled);
  const id = adn?.place_id ?? null;
  const mixed = Boolean(adn && hasMixedReviews(adn));
  useEffect(() => {
    if (enabled && id && mixed) requestRealRating(id);
  }, [enabled, id, mixed]);
  return useMemo(() => {
    if (!enabled || !adn) return null;
    return bandeNote(adn, mixed ? knownRealRating(adn.place_id) : undefined);
    // `revision` relit la note réelle quand elle arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, adn, mixed, revision]);
}

/** Pour une liste : une fonction qui donne la note de chaque lieu ; `null` drapeau éteint. */
export function useBandeNotes(adns: readonly PlaceAdnNote[]): ((adn: PlaceAdnNote) => BandeNote) | null {
  const enabled = useFlag(BANDE_NOTE_FLAG);
  const revision = useRealRatingsRevision(enabled);
  const mixedIds = adns.filter(hasMixedReviews).map((adn) => adn.place_id).join(",");
  useEffect(() => {
    if (!enabled || !mixedIds) return;
    for (const id of mixedIds.split(",")) requestRealRating(id);
  }, [enabled, mixedIds]);
  return useMemo(() => {
    if (!enabled) return null;
    return (adn: PlaceAdnNote) => bandeNote(adn, hasMixedReviews(adn) ? knownRealRating(adn.place_id) : undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, revision]);
}
