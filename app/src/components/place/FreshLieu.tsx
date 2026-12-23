import { useState, type ReactNode } from "react";
import { Image, Text, View, useWindowDimensions } from "react-native";
import { MotionPressable } from "../../motion";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import type { Place } from "../../types/place";
import { Ico } from "../primitives/Ico";
import { FicheIco } from "./FicheIco";
import { FicheButton } from "./FicheButton";
import { FreshReportSheet } from "./FreshReportSheet";
import { placeClock } from "./PlaceWeek";
import { useMinuteClock } from "./place-facts";
import { buildStaticMapUrl } from "../../lib/static-map";
import { isMapCoordinate } from "../../lib/place-discovery";
import { formatHour } from "../../lib/opening-status";
import {
  freshnessAge, hasPublishedHours, hoursLine, missingTiles, weekDays,
  type FreshTile, type HoursLine,
} from "../../lib/fiche-fraiche";
import { usePlaceFreshness, type HoursFreshness } from "../../lib/place-freshness";

/*
 * « Le lieu » de la fiche fraîche (bêta 1, drapeau beta-fiche-fraiche), d'après la maquette corrigée
 * le 09/12/2026 (fiche-4, fiche-kaiten-2) et la demande d'Alexandre : « c'est "y aller" donc itinéraire ».
 * - Une seule carte bordée : le plan (non touchable), l'adresse, UN bouton plein « Itinéraire » qui
 *   ouvre la Carte en mode itinéraire ; « Appeler » et « WhatsApp » à contour si la base les a.
 * - Les horaires en une ligne : l'état du moment et les sept jours ; la ligne entière mène à Infos.
 * - « À toi de le dire » : une tuile en pointillé par manque réel en base.
 * Rien ne flotte : chaque action est dans un conteneur.
 */

type Translate = ReturnType<typeof useTranslation>["t"];

type Props = {
  place: Pick<Place, "id" | "location" | "hours" | "phone" | "whatsapp">;
  /** Le nom affiché (enseigne). */
  name: string;
  /** Ouvre l'onglet Infos, où la semaine est dépliée. */
  onHours: () => void;
  /** Les liens de la 63 (tel: et wa.me), absents si la base n'a pas le numéro. */
  onCall?: (() => void) | undefined;
  onWhatsApp?: (() => void) | undefined;
};

/** « Horaires vus il y a 3 jours · par l'équipe », ou rien si la base ne date pas les horaires. */
export function seenText(t: Translate, hours: HoursFreshness | null, now: Date): string | null {
  if (!hours) return null;
  const age = freshnessAge(hours.confirmedAt, now);
  if (!age) return null;
  const seen = age.kind === "days" ? t("betaFiche.seen.days", { n: age.days })
    : age.kind === "date" ? t("betaFiche.seen.date", { date: age.date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) })
    : t(`betaFiche.seen.${age.kind}`);
  return t("betaFiche.seen_line", { seen, source: t(`betaFiche.source.${hours.source}`) });
}

/** Les deux morceaux de la ligne des horaires : le mot fort et sa précision. */
export function hoursWords(t: Translate, line: HoursLine): { main: string; sub: string } {
  switch (line.state) {
    case "open":
      return { main: t("betaFiche.hours.open"), sub: t("betaFiche.hours.open_until", { hour: formatHour(line.until) }) };
    case "soon":
      return { main: t("betaFiche.hours.soon"), sub: t("betaFiche.hours.soon_in", { minutes: line.minutes }) };
    case "closed": {
      const next = line.next;
      const sub = !next ? ""
        : next.inDays === 0 ? t("betaFiche.hours.closed_today", { hour: formatHour(next.at) })
        : next.inDays === 1 ? t("betaFiche.hours.closed_tomorrow", { hour: formatHour(next.at) })
        : t("betaFiche.hours.closed_day", { day: t(`place.fact_day.${next.day}`), hour: formatHour(next.at) });
      return { main: t("betaFiche.hours.closed"), sub };
    }
    default:
      return { main: t("betaFiche.hours.unknown"), sub: "" };
  }
}

const TILE_ICON: Record<FreshTile, (color: string) => ReactNode> = {
  numero: (c) => <FicheIco name="phone" size={24} color={c} />,
  repere: (c) => <FicheIco name="flag" size={24} color={c} />,
  ouvert: (c) => <Ico name="clock" size={24} color={c} />,
  change: (c) => <FicheIco name="pencil" size={24} color={c} />,
};

export function FreshLieu({ place, name, onHours, onCall, onWhatsApp }: Props) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, spacing, radius, typography: { preset, size } } = useTheme();
  const width = useWindowDimensions().width;
  const narrow = width < 360;
  const instant = useMinuteClock();
  const freshness = usePlaceFreshness(place.id);
  const [mapFailed, setMapFailed] = useState(false);
  const [reporting, setReporting] = useState(false);

  const { lat, lng, descriptive_address, neighborhood, city } = place.location;
  const pinned = isMapCoordinate(lat, lng);
  const mapUrl = pinned ? buildStaticMapUrl(lat, lng, { width: 192, height: 192, zoom: 15 }) : null;
  const address = descriptive_address.trim();
  const area = [neighborhood, city].map((part) => part?.trim()).filter(Boolean).join(" · ");

  const local = placeClock(city ?? "", instant);
  const line = hoursLine(place.hours, local);
  const words = hoursWords(t, line);
  const days = weekDays(place.hours, local);
  const seen = seenText(t, freshness.hours, instant);
  const closedDays = days.filter((d) => d.closed).map((d) => t(`place.fact_day.${d.day}`));
  const dot = line.state === "open" ? colors.state.openDot : line.state === "soon" ? colors.text.score : line.state === "closed" ? colors.state.closed : null;

  const tiles = missingTiles({ phone: place.phone, address: descriptive_address, hoursDated: freshness.hours !== null, canReport: freshness.canReport });
  // Quatre tuiles par rangée, quelle que soit leur nombre : la marge de la fiche (16 × 2) et trois écarts de 8.
  const tileWidth = Math.floor((width - spacing.base * 2 - spacing.sm * 3) / 4);

  const openItinerary = () => router.push({ pathname: "/(tabs)/carte", params: { lieu: place.id, mode: "itineraire" } } as never);
  const onTile = (tile: FreshTile) => {
    if (tile === "change") { setReporting(true); return; }
    // Aucun circuit dédié au numéro, au repère ni aux horaires : le circuit de contribution de la 63.
    router.push({ pathname: "/contribute/[id]", params: { id: place.id, name } } as never);
  };

  const strong = { fontFamily: "Gotham-Bold", fontSize: size.base, lineHeight: 20 } as const;

  return (
    <View testID="fiche-lieu" style={{ gap: spacing.md }}>
      <Text accessibilityRole="header" style={{ ...preset.h1, color: colors.brand.deep }}>{t("place.lieu_heading")}</Text>

      <View testID="fiche-lieu-card" style={{ gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1,
        borderColor: colors.border.hairline, backgroundColor: colors.surface.raised }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
          {mapUrl && !mapFailed ? (
            <View testID="fiche-lieu-plan" accessible accessibilityRole="image" accessibilityLabel={t("betaFiche.map_alt", { name })}
              style={{ width: narrow ? 80 : 96, height: narrow ? 80 : 96, borderRadius: radius.md, overflow: "hidden", backgroundColor: colors.surface.subtle }}>
              <Image source={{ uri: mapUrl }} resizeMode="cover" onError={() => setMapFailed(true)} style={{ width: "100%", height: "100%" }} />
            </View>
          ) : null}
          <View style={{ flex: 1, minWidth: 0, gap: spacing.xs }}>
            <Text style={{ ...strong, color: address ? colors.text.primary : colors.brand.deep }}>{address || t("place.location_pending")}</Text>
            {area ? <Text style={{ ...preset.body, color: colors.text.secondary }}>{area}</Text> : null}
          </View>
        </View>
        {pinned ? (
          <FicheButton testID="fiche-itineraire" filled label={t("place.directions")} accessibilityLabel={t("betaFiche.directions_aria", { name })}
            icon={<Ico name="send" size={20} color={colors.text.inverse} />} onPress={openItinerary} />
        ) : null}
        {onCall || onWhatsApp ? (
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            {onCall ? <View style={{ flex: 1 }}>
              <FicheButton testID="fiche-appeler" dense={narrow} label={t("betaFiche.call")} accessibilityLabel={t("betaFiche.call_aria", { name })}
                icon={<FicheIco name="phone" size={narrow ? 18 : 20} color={colors.brand.deep} />} onPress={onCall} />
            </View> : null}
            {onWhatsApp ? <View style={{ flex: 1 }}>
              <FicheButton testID="fiche-whatsapp" dense={narrow} label={t("place.info_whatsapp")} accessibilityLabel={t("betaFiche.whatsapp_aria", { name })}
                icon={<FicheIco name="bubbles" size={narrow ? 18 : 20} color={colors.brand.deep} />} onPress={onWhatsApp} />
            </View> : null}
          </View>
        ) : null}
      </View>

      {hasPublishedHours(place.hours) ? (
        <MotionPressable scaleTo={1} testID="fiche-horaires" accessibilityRole="button" onPress={onHours}
          accessibilityLabel={[`${words.main} ${words.sub}`.trim() + ".", closedDays.length ? t("betaFiche.hours.closed_days", { days: closedDays.join(", ") }) : "",
            seen ?? "", t("betaFiche.hours.see_week")].filter(Boolean).join(" ")}
          style={{ minHeight: 56, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, gap: spacing.xs, borderRadius: radius.md, overflow: "hidden",
            borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.paper }}>
          {({ pressed }) => <>
          {/* Ligne touchable : un voile de 6 % sur toute la surface, sans échelle (grammaire, 3 bis). */}
          {pressed ? <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.text.primary, opacity: 0.06 }} /> : null}
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            <View style={{ flex: 1, minWidth: 0, gap: spacing.sm }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: spacing.sm }}>
                {dot ? <View style={{ width: 8, height: 8, borderRadius: radius.full, backgroundColor: dot }} /> : null}
                <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{words.main}</Text>
                {words.sub ? <Text style={{ ...preset.body, color: colors.text.secondary }}>{words.sub}</Text> : null}
              </View>
              {narrow ? <WeekPills days={days} /> : null}
            </View>
            {narrow ? null : <WeekPills days={days} />}
            <Ico name="chevron-right" size={20} color={colors.brand.deep} />
          </View>
          {seen ? <Text testID="fiche-horaires-vus" style={{ ...preset.small, color: colors.text.secondary }}>{seen}</Text> : null}
          </>}
        </MotionPressable>
      ) : null}

      {tiles.length ? <>
        <Text accessibilityRole="header" style={{ ...strong, color: colors.text.primary }}>{t("betaFiche.invite_heading")}</Text>
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          {tiles.map((tile) => (
            <MotionPressable key={tile} testID={`fiche-tuile-${tile}`} accessibilityRole="button" accessibilityLabel={t(`betaFiche.tile_aria.${tile}`, { name })}
              onPress={() => onTile(tile)}
              style={({ pressed }) => ({ width: tileWidth, minHeight: 72, alignItems: "center", justifyContent: "center", gap: spacing.xs,
                paddingVertical: spacing.sm, paddingHorizontal: 2, borderRadius: radius.md, borderWidth: 1, borderStyle: "dashed",
                borderColor: colors.brand.deep, backgroundColor: colors.surface.raised, opacity: pressed ? 0.82 : 1 })}>
              {TILE_ICON[tile](colors.brand.deep)}
              <Text numberOfLines={2} style={{ ...preset.small, fontFamily: "Gotham-Bold", color: colors.brand.deep, textAlign: "center" }}>{t(`betaFiche.tile.${tile}`)}</Text>
            </MotionPressable>
          ))}
        </View>
      </> : null}

      <FreshReportSheet visible={reporting} placeId={place.id} name={name} onClose={() => setReporting(false)} />
    </View>
  );
}

/** Les sept jours en pastilles : aujourd'hui en vert plein, les jours fermés barrés. */
function WeekPills({ days }: { days: ReturnType<typeof weekDays> }) {
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  return (
    <View testID="fiche-horaires-jours" accessible={false} importantForAccessibility="no-hide-descendants" style={{ flexDirection: "row", gap: spacing.xs }}>
      {days.map(({ day, today, closed }) => (
        <View key={day} testID={`fiche-jour-${day}${today ? "-auj" : ""}${closed ? "-ferme" : ""}`}
          style={{ width: 24, height: 24, borderRadius: radius.full, alignItems: "center", justifyContent: "center", borderWidth: 1,
            borderColor: today ? colors.brand.deep : colors.border.hairline,
            backgroundColor: today ? colors.brand.deep : closed ? colors.surface.subtle : colors.surface.raised }}>
          <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color: today ? colors.text.inverse : closed ? colors.text.secondary : colors.brand.deep,
            textDecorationLine: closed ? "line-through" : "none" }}>{t(`betaFiche.day_letter.${day}`)}</Text>
        </View>
      ))}
    </View>
  );
}

/** Dans l'onglet Infos, sous la semaine : la date et la source des horaires, s'ils sont datés. */
export function FreshHoursSeen({ placeId }: { placeId: string }) {
  const { t } = useTranslation();
  const { colors, typography: { preset } } = useTheme();
  const instant = useMinuteClock();
  const { hours } = usePlaceFreshness(placeId);
  const seen = seenText(t, hours, instant);
  return seen ? <Text testID="fiche-infos-horaires-vus" style={{ ...preset.small, color: colors.text.secondary }}>{seen}</Text> : null;
}
