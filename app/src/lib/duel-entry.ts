// Le duel après l'avis (bêta 2, `beta-progression`) : qui affronter, et faut-il proposer le duel.
// Le formulaire d'avis n'appelle que `shouldOfferDuel`, une fois l'avis publié.

import { duelCategory, enterTop, planDuels, type DuelPlace, type DuelPlan, type TopEntry } from "./palais-duel";
import { loadTop, saveTop, syncProgression } from "./palais-duels-store";
import { peekPlace } from "./place-preview";
import { useSpawterStore } from "../store/spawter-store";
import type { SpawtCheckin } from "../types/spawt";
import type { CuisineCategory } from "../types/place";

const counts = (s: SpawtCheckin) => !s.is_seed && !s.is_cancelled;

/** Chaque lieu noté par le Spawter, avec la catégorie de son dernier avis. */
export function duelPlacesFromSpawts(spawts: readonly SpawtCheckin[], cuisineOf: (placeId: string) => readonly CuisineCategory[] | null): DuelPlace[] {
  const latest = new Map<string, SpawtCheckin>();
  for (const s of spawts) {
    if (!counts(s) || duelCategory(s) === null) continue;
    const seen = latest.get(s.place_id);
    if (!seen || s.arrived_at > seen.arrived_at) latest.set(s.place_id, s);
  }
  const out: DuelPlace[] = [];
  for (const [place_id, s] of latest) {
    const cuisine = cuisineOf(place_id);
    if (cuisine) out.push({ place_id, cuisine, category: duelCategory(s), at: s.arrived_at });
  }
  return out;
}

/** Les lieux où le Spawter a une visite vérifiée. */
export function verifiedPlaceIds(spawts: readonly SpawtCheckin[]): Set<string> {
  return new Set(spawts.filter((s) => counts(s) && s.is_verified).map((s) => s.place_id));
}

export interface DuelSetup { plan: DuelPlan | null; place: DuelPlace | null }

/** Le plan des duels pour l'avis d'un spawt : le lieu prend la catégorie de CET avis. */
export function duelSetup(spawt: SpawtCheckin, spawts: readonly SpawtCheckin[], cuisineOf: (placeId: string) => readonly CuisineCategory[] | null, top: readonly TopEntry[]): DuelSetup {
  const cuisine = cuisineOf(spawt.place_id);
  const category = duelCategory(spawt);
  if (!cuisine || !category) return { plan: null, place: null };
  const place: DuelPlace = { place_id: spawt.place_id, cuisine, category, at: spawt.arrived_at };
  const others = duelPlacesFromSpawts(spawts.filter((s) => s.place_id !== spawt.place_id), cuisineOf);
  return { plan: planDuels({ place, top, spawted: others }), place };
}

const cuisineFromCache = (id: string) => peekPlace(id)?.cuisine ?? null;

/**
 * Après la publication : vrai s'il y a au moins un autre lieu du même genre à affronter. Sinon,
 * le lieu noté entre dans le top à la fin de sa catégorie, sans rien demander. Ne lève jamais :
 * un souci ici ne doit pas gêner l'avis, déjà publié.
 */
export async function shouldOfferDuel(owner: string, spawtId: string): Promise<boolean> {
  try {
    const spawts = useSpawterStore.getState().spawts.filter((s) => s.spawter_id === owner);
    const spawt = spawts.find((s) => s.id === spawtId);
    if (!spawt) return false;
    const top = (await loadTop(owner)).entries;
    const { plan, place } = duelSetup(spawt, spawts, cuisineFromCache, top);
    if (plan) return true;
    if (place?.category) {
      const placed = top.find((e) => e.place_id === place.place_id);
      if (!placed || placed.category !== place.category) {
        await saveTop(owner, enterTop(top, { place_id: place.place_id, category: place.category }));
        void syncProgression(owner);
      }
    }
    return false;
  } catch {
    return false;
  }
}
