import { useMemo } from "react";
import type { PlaceWithAdn } from "./data-source";
import { bandeNote, useBandeNotes } from "./bande-note";

/** The score shown on the map also governs the minimum rating in both searches.
 * No public reviews (or a pending recalculation) means no score. */
export function useMapRatings(places: readonly PlaceWithAdn[]) {
  const read = useBandeNotes(places.map(p => p.adn).filter(Boolean));
  return useMemo(() => new Map(places.map(p => {
    const note = p.adn && (read ? read(p.adn) : bandeNote(p.adn));
    return [p.id, note?.rating ?? null];
  })), [places, read]);
}
