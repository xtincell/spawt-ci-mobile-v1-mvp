import { placeHasChip, OPEN_NOW, type HomeChip, type PlaceAmbianceMap } from "./ambiance-filters";
import type { PlaceWithScore } from "./matching";
import type { ServiceSpeed } from "./service-speed";

export const FOCUS_CONTEXTS = ["eat", "date", "friends"] as const;
export type FocusContext = (typeof FOCUS_CONTEXTS)[number];

export const FOCUS_ORDERS = ["match", "near", "service"] as const;
export type FocusOrder = (typeof FOCUS_ORDERS)[number];

const AMBIANCES: Readonly<Record<FocusContext, readonly HomeChip[]>> = {
  eat: [],
  date: ["tete-a-tete"],
  friends: ["maquis", "terrasse", "apres-match"],
};

export function focusPlaces(
  ranked: readonly PlaceWithScore[],
  context: FocusContext,
  order: FocusOrder,
  now: Date,
  ambiances: PlaceAmbianceMap,
  speed: ServiceSpeed,
  duoPlaces: ReadonlySet<string>,
): PlaceWithScore[] {
  const relevant = AMBIANCES[context];
  const open = ranked.filter(item => placeHasChip(item, OPEN_NOW, ambiances, now));
  const candidates = relevant.length
    ? open.filter(item => relevant.some(chip => placeHasChip(item, chip, ambiances, now))
      || (context === "date" && duoPlaces.has(item.place.id))
      || (context === "friends" && /\bmaquis\b/i.test(item.place.name)))
    : open;
  if (order === "service") {
    return candidates.filter(item => speed[item.place.id])
      .sort((a, b) => speed[a.place.id]!.minutes - speed[b.place.id]!.minutes
        || speed[b.place.id]!.samples - speed[a.place.id]!.samples);
  }
  if (order === "near") return candidates.sort((a, b) => a.distance_km - b.distance_km);
  return candidates;
}
