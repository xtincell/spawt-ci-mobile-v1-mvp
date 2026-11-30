// Les trois repères d'un lieu, en paires « mot fort / précision » : quartier, horaires, trajet.
// Une seule source pour la carte de l'accueil et le bloc « L'essentiel » de la fiche,
// qui les disposent chacun à leur façon. Une donnée absente a son état « à venir » :
// le repère reste à sa place et invite à spawter, il ne disparaît pas.

import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { useTranslation } from "react-i18next";
import type { Place } from "../../types/place";
import type { IconName } from "../primitives/Ico";
import { formatHour, openingStatus } from "../../lib/opening-status";
import { travelEstimate } from "../../lib/travel-estimate";
import { placeClock } from "./PlaceWeek";

export type FactTone = "default" | "open" | "closed" | "soon";

export interface PlaceFact {
  key: "area" | "hours" | "trip";
  icon: IconName;
  main: string;
  sub: string;
  tone: FactTone;
}

/** L'heure courante, rafraîchie chaque minute et au retour au premier plan. */
export function useMinuteClock(): Date {
  const [instant, setInstant] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setInstant(new Date());
    const tick = setInterval(refresh, 60_000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => {
      clearInterval(tick);
      subscription.remove();
    };
  }, []);
  return instant;
}

/**
 * @param distanceKm distance depuis la position GPS du spawter ; `null` tant que la
 *   position n'est pas une vraie position (jamais de durée calculée depuis le centre-ville).
 * @param options.detailed sur la fiche, la précision du quartier est l'adresse décrite du lieu.
 */
export function usePlaceFacts(
  place: Pick<Place, "location" | "hours">,
  distanceKm: number | null,
  options: { detailed?: boolean } = {},
): PlaceFact[] {
  const { t } = useTranslation();
  const instant = useMinuteClock();
  const { neighborhood, city, lat, lng, descriptive_address } = place.location;
  const quarter = neighborhood?.trim();
  const town = city?.trim();
  // Sur la fiche, la précision est l'adresse décrite, sauf si elle ne fait que répéter le quartier.
  const described = options.detailed ? descriptive_address?.trim() ?? "" : "";
  const address = quarter && described.toLowerCase().startsWith(quarter.toLowerCase()) ? "" : described;

  const area: PlaceFact = quarter || town
    ? { key: "area", icon: "pin", main: quarter || town, sub: address || (quarter && town ? town : ""), tone: "default" }
    : { key: "area", icon: "pin", main: t("place.fact_area_soon"), sub: t("place.fact_soon"), tone: "soon" };

  const local = placeClock(town ?? "", instant);
  const status = local ? openingStatus(place.hours, local) : { state: "unknown" as const };
  let hours: PlaceFact;
  if (status.state === "open") {
    hours = { key: "hours", icon: "clock", main: t("place.fact_open"), sub: t("place.fact_open_until", { hour: formatHour(status.until) }), tone: "open" };
  } else if (status.state === "closed") {
    const next = status.next;
    const sub = !next ? ""
      : next.inDays === 0 ? t("place.fact_closed_today", { hour: formatHour(next.at) })
      : next.inDays === 1 ? t("place.fact_closed_tomorrow", { hour: formatHour(next.at) })
      : t("place.fact_closed_day", { day: t(`place.fact_day.${next.day}`), hour: formatHour(next.at) });
    hours = { key: "hours", icon: "clock", main: t("place.fact_closed"), sub, tone: "closed" };
  } else {
    hours = { key: "hours", icon: "clock", main: t("place.fact_hours"), sub: t("place.fact_hours_soon"), tone: "soon" };
  }

  const hasPin = lat !== null && lng !== null && !(lat === 0 && lng === 0);
  const estimate = hasPin && distanceKm !== null ? travelEstimate(distanceKm) : null;
  let trip: PlaceFact;
  if (estimate?.mode === "direct") {
    trip = { key: "trip", icon: "compass", main: t("place.fact_trip_km", { km: estimate.km.toLocaleString("fr-FR") }), sub: t("place.fact_trip_direct"), tone: "default" };
  } else if (estimate) {
    const walking = estimate.mode === "walk";
    trip = { key: "trip", icon: walking ? "walk" : "car", main: t("place.fact_trip_minutes", { minutes: estimate.minutes }),
      sub: t(walking ? "place.fact_trip_walk" : "place.fact_trip_drive"), tone: "default" };
  } else {
    trip = { key: "trip", icon: "walk", main: t("place.fact_trip"), sub: t(hasPin ? "place.fact_trip_no_position" : "place.fact_trip_no_pin"), tone: "soon" };
  }
  return [area, hours, trip];
}
