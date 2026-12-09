// Puces de l'accueil (bêta 1, drapeau `beta-ambiances`) : « Ouvert maintenant », puis les ambiances.
//
// - Toucher une puce recalcule la liste de l'accueil (les suggestions du jour, puis les dix adresses)
//   à partir de l'ordre existant (`rankPlaces`, puis `partitionOpenFirst`) : on filtre, on ne
//   refait pas l'ordre. L'accueil reste une liste finie.
// - Plusieurs puces se cumulent (ET), comme les filtres de la Carte dans la maquette validée
//   (carte-zero-393 : « Ouvert maintenant » et « Mes envies » allumées ensemble).
// - Une puce n'apparaît que si au moins un lieu candidat la porte (ou si elle est déjà allumée, pour
//   pouvoir l'éteindre) : aucune puce ne mène à zéro par construction. Une COMBINAISON peut mener à
//   zéro : `analyseZero` dit alors pourquoi et quelles puces retirer.
// - « Ouvert maintenant » et « Ça ferme tard » se déduisent des horaires ; les autres ambiances
//   viennent de la vue `public_place_ambiances` (migration 0102 : équipe, et votes des avis réels).

import type { DayOfWeek, OpeningSlot } from "../types/place";
import type { AmbianceCode } from "./ambiances";
import { dayKeyAt, isOpenAt, toMinutes } from "./opening-hours";

/** La puce horaire « Ouvert maintenant » (ce n'est pas une ambiance : elle ne se vote pas). */
export const OPEN_NOW = "ouvert" as const;
export type HomeChip = typeof OPEN_NOW | AmbianceCode;

/** Ordre de la rangée, celui de la maquette validée (accueil-393) : l'heure d'abord, puis les ambiances. */
export const HOME_CHIP_ORDER: readonly HomeChip[] = [
  OPEN_NOW,
  "tete-a-tete",
  "maquis",
  "fin-du-mois",
  "terrasse",
  "enfants",
  "business",
  "apres-match",
  "calme",
  "gros-appetit",
  "ferme-tard",
];

/**
 * « Ça ferme tard » : le lieu ferme à minuit ou après, ce soir. « 23:59 » dans une fiche veut dire
 * minuit. Seuil proposé : à 23 h, 74 des 113 lieux ouverts un mercredi seraient « tard » (relevé du
 * 09/12/2026) et la puce ne trierait presque rien ; à minuit, 44 (54 le vendredi, 55 le samedi).
 * Pour passer à 23 h, mettre 23 * 60.
 */
export const LATE_CLOSE_FROM_MIN = 23 * 60 + 59;
/** Avant 6 h, « ce soir » est encore la soirée de la veille. */
export const NIGHT_ENDS_AT_MIN = 6 * 60;

type Hours = Partial<Record<DayOfWeek, OpeningSlot[]>> | null | undefined;

/** Vrai si un créneau de la soirée de `now` ferme à minuit ou après (créneaux qui passent minuit compris). */
export function closesLateAt(hours: Hours, now: Date): boolean {
  if (!hours) return false;
  const t = now.getHours() * 60 + now.getMinutes();
  const evening = dayKeyAt(now, t < NIGHT_ENDS_AT_MIN ? -1 : 0);
  for (const slot of hours[evening] ?? []) {
    const open = toMinutes(slot.open);
    const close = toMinutes(slot.close);
    if (open === null || close === null || open === close) continue;
    // Un créneau qui passe minuit (open > close, « 00:00 » compris) ferme le lendemain.
    const end = close < open ? close + 24 * 60 : close;
    if (end >= LATE_CLOSE_FROM_MIN) return true;
  }
  return false;
}

/** Ambiances portées, par lieu (vue `public_place_ambiances`). Un lieu absent n'en porte aucune. */
export type PlaceAmbianceMap = Readonly<Record<string, readonly AmbianceCode[]>>;

/** Ce qu'il faut d'un lieu de la liste pour le filtrer : son identifiant et ses horaires. */
export interface ChipCandidate {
  place: { id: string; hours: Hours };
}

export function placeHasChip(item: ChipCandidate, chip: HomeChip, ambiances: PlaceAmbianceMap, now: Date): boolean {
  if (chip === OPEN_NOW) return isOpenAt(item.place.hours, now);
  if (chip === "ferme-tard") return closesLateAt(item.place.hours, now);
  return ambiances[item.place.id]?.includes(chip) ?? false;
}

/** Les lieux qui portent TOUTES les puces allumées, dans l'ordre de la liste. Sans puce : la liste telle quelle. */
export function filterByChips<T extends ChipCandidate>(
  ranked: readonly T[],
  active: readonly HomeChip[],
  ambiances: PlaceAmbianceMap,
  now: Date,
): readonly T[] {
  if (active.length === 0) return ranked;
  return ranked.filter((item) => active.every((chip) => placeHasChip(item, chip, ambiances, now)));
}

/** Les puces à montrer, dans l'ordre de la rangée : celles qu'au moins un lieu porte, et celles déjà allumées. */
export function visibleChips(
  candidates: readonly ChipCandidate[],
  active: readonly HomeChip[],
  ambiances: PlaceAmbianceMap,
  now: Date,
): HomeChip[] {
  return HOME_CHIP_ORDER.filter(
    (chip) => active.includes(chip) || candidates.some((item) => placeHasChip(item, chip, ambiances, now)),
  );
}

/**
 * Pourquoi une combinaison ne donne rien (le Chat le dit tel quel, sans rien supposer) :
 * - `nothing_open` : seule « Ouvert maintenant » est allumée, et rien n'est ouvert à cette heure ;
 * - `closed` : des lieux réunissent ces envies, mais ils sont fermés à cette heure ;
 * - `single` : une seule envie allumée, que plus aucun lieu ne porte (l'heure a tourné, les données ont changé) ;
 * - `together` : aucun lieu ne réunit encore toutes ces envies.
 */
export type ZeroReason = "nothing_open" | "closed" | "single" | "together";

export interface ZeroExit {
  chip: HomeChip;
  /** Nombre de lieux une fois cette puce retirée. */
  places: number;
}

export interface ZeroAnalysis {
  reason: ZeroReason;
  /** Les envies allumées (tout sauf « Ouvert maintenant »), dans l'ordre où elles ont été touchées. */
  wishes: HomeChip[];
  /**
   * Les puces à retirer, celle qui rend le plus de lieux d'abord (à égalité, la dernière touchée).
   * Quand l'heure seule bloque, « Ouvert maintenant » passe devant : on ne change pas ses envies.
   */
  exits: ZeroExit[];
}

export function analyseZero(
  candidates: readonly ChipCandidate[],
  active: readonly HomeChip[],
  ambiances: PlaceAmbianceMap,
  now: Date,
): ZeroAnalysis {
  const wishes = active.filter((chip) => chip !== OPEN_NOW);
  let reason: ZeroReason;
  if (wishes.length === 0) reason = "nothing_open";
  else if (active.includes(OPEN_NOW) && filterByChips(candidates, wishes, ambiances, now).length > 0) reason = "closed";
  else reason = wishes.length === 1 ? "single" : "together";
  const exits = active
    .map((chip, order) => ({
      chip,
      order,
      first: reason === "closed" && chip === OPEN_NOW ? 1 : 0,
      places: filterByChips(candidates, active.filter((other) => other !== chip), ambiances, now).length,
    }))
    .sort((a, b) => b.first - a.first || b.places - a.places || b.order - a.order)
    .map(({ chip, places }) => ({ chip, places }));
  return { reason, wishes, exits };
}

/** Les tuiles de sortie : deux puces à retirer au plus (celles qui rendent des lieux), puis « Tout retirer » s'il y en a plusieurs. */
export function zeroTiles(analysis: ZeroAnalysis, activeCount: number): (HomeChip | "all")[] {
  const tiles: (HomeChip | "all")[] = analysis.exits.filter((exit) => exit.places > 0).slice(0, 2).map((exit) => exit.chip);
  if (activeCount >= 2) tiles.push("all");
  return tiles;
}

/** « a », « a et b », « a, b et c ». */
export function joinList(items: readonly string[], and: string): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} ${and} ${items[items.length - 1]}`;
}
