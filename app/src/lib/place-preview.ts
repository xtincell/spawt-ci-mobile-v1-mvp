// Ouvrir une fiche sans attendre : les lieux déjà lus pour l'accueil, la carte ou la recherche
// sont gardés le temps de la session. La fiche s'affiche tout de suite avec ce qu'ils disent,
// puis se remplit avec la lecture complète du lieu dans la base.

import type { PlaceWithAdn } from "./data-source";

const known = new Map<string, PlaceWithAdn>();

export function rememberPlaces(places: readonly PlaceWithAdn[]): void {
  for (const place of places) known.set(place.id, place);
}

/** Le lieu tel que l'app l'a déjà lu ; `null` s'il n'est encore jamais passé à l'écran. */
export function peekPlace(id: string | undefined): PlaceWithAdn | null {
  return id ? known.get(id) ?? null : null;
}

export function forgetPlaces(): void {
  known.clear();
}
