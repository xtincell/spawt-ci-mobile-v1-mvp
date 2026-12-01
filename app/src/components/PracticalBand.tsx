// Le bandeau pratique de la mini-fiche (site et app, 30/11/2026) : un seul composant, trois
// cases égales, dans l'ordre « ouvert ? », « budget », « trajet ». Chaque case : un mot fort
// (ou les billets), puis une précision sur deux lignes au plus ; toutes les cases, donc tous
// les bandeaux, ont la même hauteur. Une donnée manquante devient l'invitation « À toi de le
// dire » ; horaires et budget inconnus tous les deux : une seule invitation sur deux cases.
// Deux places possibles sur la carte de l'accueil : sur la photo (verre fumé) ou sous l'adresse.

import type { ReactNode } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import type { Place } from "../types/place";
import { budgetLevelName, getPlaceBudgetTier } from "../lib/format-price";
import { formatHour, openingStatus } from "../lib/opening-status";
import { travelEstimate } from "../lib/travel-estimate";
import { placeClock } from "./place/PlaceWeek";
import { useMinuteClock } from "./place/place-facts";
import { BudgetBills } from "./BudgetBills";
import { Ico } from "./primitives/Ico";

export type BandPlacement = "photo" | "adresse";

/** Choix par défaut d'Alexandre : le bandeau sur la photo. « adresse » le pose sous l'adresse, sur papier. */
export const DEFAULT_BAND_PLACEMENT: BandPlacement = "photo";

/** Hauteur commune des cases : un mot fort, puis deux lignes de précision au plus. */
export const BAND_HEIGHT = 72;

/** « 350 m », « 1,2 km », « 14 km » : la distance à vol d'oiseau, comme sur le site. */
export function distanceLabel(km: number): string {
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  const value = km < 10 ? Math.round(km * 10) / 10 : Math.round(km);
  return `${value.toLocaleString("fr-FR")} km`;
}

type HoursState = { open: boolean; main: string; sub: string } | null;

/** Ouvert ou fermé maintenant, à l'heure du lieu ; `null` sans horaires publiés. */
export function bandHours(place: Pick<Place, "location" | "hours">, instant: Date, t: TFunction): HoursState {
  const local = placeClock(place.location.city ?? "", instant);
  const status = local ? openingStatus(place.hours, local) : { state: "unknown" as const };
  if (status.state === "open") return { open: true, main: t("place.fact_open"), sub: t("place.fact_open_until", { hour: formatHour(status.until) }) };
  if (status.state === "closed") {
    const next = status.next;
    const sub = !next ? ""
      : next.inDays === 0 ? t("place.fact_closed_today", { hour: formatHour(next.at) })
      : next.inDays === 1 ? t("place.fact_closed_tomorrow", { hour: formatHour(next.at) })
      : t("place.fact_closed_day", { day: t(`place.fact_day.${next.day}`), hour: formatHour(next.at) });
    return { open: false, main: t("place.fact_closed"), sub };
  }
  return null;
}

interface Props {
  place: Pick<Place, "location" | "hours" | "price">;
  /** Distance depuis la vraie position du spawter (GPS) ; `null` sinon : aucun trajet n'est chiffré. */
  distanceKm: number | null;
  placement: BandPlacement;
}

export function PracticalBand({ place, distanceKm, placement }: Props) {
  const { colors, radius, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  const narrow = useWindowDimensions().width < 360;
  const instant = useMinuteClock();
  const onPhoto = placement === "photo";
  // Écran étroit : picto plus petit, pour que « 25 min » reste sur la ligne de son picto.
  const icon = narrow ? 16 : 18;

  const ink = onPhoto ? colors.text.inverse : colors.text.primary;
  const soft = onPhoto ? colors.text.inverse : colors.text.secondary;
  const invite = onPhoto ? colors.surface.recommendation : colors.brand.deep;

  const hours = bandHours(place, instant, t);
  const tier = getPlaceBudgetTier(place.price);

  const { lat, lng } = place.location;
  const hasPin = lat !== null && lng !== null && !(lat === 0 && lng === 0);
  const estimate = hasPin && distanceKm !== null ? travelEstimate(distanceKm) : null;

  const cell = (key: string, main: ReactNode, sub: string, options: { invite?: boolean; double?: boolean; label: string }) => (
    <View
      key={key}
      testID={`band-${key}`}
      accessible
      accessibilityLabel={options.label}
      style={{
        flex: options.double ? 2 : 1, minWidth: 0, justifyContent: "center", gap: 3,
        paddingVertical: narrow ? 6 : 7, paddingLeft: narrow ? 7 : 10, paddingRight: narrow ? 5 : 8,
      }}
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: narrow ? 3 : 6, rowGap: 2, minHeight: 26 }}>{main}</View>
      {sub ? (
        <Text style={{ ...preset.small, fontSize: 12, lineHeight: 14, color: options.invite ? invite : soft, opacity: options.invite || !onPhoto ? 1 : 0.88,
          fontFamily: options.invite ? "Gotham-Medium" : "Gotham-Book" }}>
          {sub}
        </Text>
      ) : null}
    </View>
  );
  const word = (text: string, color: string = ink) => (
    <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", fontSize: narrow ? 12.5 : 13.5, lineHeight: 16, flexShrink: 1, color }}>{text}</Text>
  );

  const route = (() => {
    if (estimate?.mode === "direct") {
      const km = distanceLabel(estimate.km);
      return cell("trajet", <><Ico name="compass" size={icon} color={ink} />{word(km)}</>, t("place.fact_trip_direct"),
        { label: `${km} ${t("place.fact_trip_direct")}` });
    }
    if (estimate && distanceKm !== null) {
      const walking = estimate.mode === "walk";
      const minutes = t("place.band_trip_minutes", { minutes: estimate.minutes });
      const distance = distanceLabel(distanceKm);
      return cell("trajet", <><Ico name={walking ? "walk" : "car"} size={icon} color={ink} />{word(minutes)}</>, distance,
        { label: t(walking ? "place.band_trip_walk_aria" : "place.band_trip_drive_aria", { minutes: estimate.minutes, distance }) });
    }
    const sub = t(hasPin ? "place.fact_trip_no_position" : "place.fact_trip_no_pin");
    return cell("trajet", <><Ico name="walk" size={icon} color={ink} />{word(t("place.fact_trip"))}</>, sub,
      { label: `${t("place.fact_trip")}, ${sub}` });
  })();

  const cells = !hours && tier === null
    ? [cell("inconnu", word(t("place.band_invite"), invite), t("place.band_invite_both"),
        { invite: true, double: true, label: `${t("place.band_invite")}, ${t("place.band_invite_both")}` }), route]
    : [
        hours
          ? cell("ouvert", <><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: hours.open ? colors.state.openDot : colors.state.closedDot }} />{word(hours.main)}</>,
              hours.sub, { label: [hours.main, hours.sub].filter(Boolean).join(", ") })
          : cell("ouvert", <>{narrow ? null : <Ico name="clock" size={icon} color={invite} />}{word(t("place.fact_hours"), invite)}</>, t("place.band_invite"),
              { invite: true, label: `${t("place.fact_hours")}, ${t("place.band_invite")}` }),
        tier !== null
          ? cell("budget", <BudgetBills level={tier} height={narrow ? 22 : 26} />, budgetLevelName(tier, t),
              { label: t("place.price_aria", { value: budgetLevelName(tier, t) }) })
          : cell("budget", <BudgetBills level={null} height={narrow ? 22 : 26} />, t("place.band_invite"),
              { invite: true, label: t("place.price_aria", { value: t("place.band_invite") }) }),
        route,
      ];

  return (
    <View
      testID={`practical-band-${placement}`}
      style={{
        flexDirection: "row", alignItems: "stretch", minHeight: BAND_HEIGHT, overflow: "hidden", borderRadius: radius.base,
        backgroundColor: onPhoto ? colors.overlay.glass : colors.surface.paper,
        borderWidth: onPhoto ? 0 : 1, borderColor: colors.border.hairline,
      }}
    >
      {cells.map((node, index) => (
        <View key={index} style={{ flex: index === 0 && !hours && tier === null ? 2 : 1, minWidth: 0, flexDirection: "row" }}>
          {index > 0 ? <View style={{ width: 1, marginVertical: 12, backgroundColor: onPhoto ? colors.overlay.separator : colors.border.hairline }} /> : null}
          {node}
        </View>
      ))}
    </View>
  );
}
