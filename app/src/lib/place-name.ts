import leCha from "../data/le-cha-review.json";

/**
 * Le nom tel qu'il s'affiche. La base écrit « Le Cha », l'enseigne écrit « Le Chā » : la carte
 * de l'accueil et la fiche portent le nom de l'enseigne. À retirer quand la base sera corrigée.
 */
const SIGNAGE_NAMES: Readonly<Record<string, string>> = { [leCha.placeId]: "Le Chā" };

export function placeDisplayName(place: { id: string; name: string }): string {
  return SIGNAGE_NAMES[place.id] ?? place.name;
}
