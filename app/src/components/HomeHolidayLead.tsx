import { useState } from "react";
import { Image, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useTranslation } from "react-i18next";
import {
  displayHolidayDay, holidayDay, holidayEditorialPick, isHolidayFeatured, isSessionCurrent, type HolidayEvent,
} from "../lib/holiday-season";
import { MotionPressable, MotionView } from "../motion";
import { editorialColors as ink, elevation } from "../theme/tokens";
import { CarouselNav } from "./CarouselNav";
import { Ico } from "./primitives/Ico";

const dateLabel = new Intl.DateTimeFormat("fr-CI", {
  weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Abidjan",
});

// Une affiche par programme. Toutes les autres séances restent dans l’agenda.
// La rédaction et les sorties du jour passent d’abord, puis les affiches propres
// à une sortie avant les visuels communs à plusieurs rendez-vous récurrents.
export function homeHolidayPosters(events: readonly HolidayEvent[], now = new Date()) {
  const current = events.filter(event => event.status === "confirmed" && isSessionCurrent(event, now));
  const counts = new Map<string, number>();
  for (const event of current) counts.set(event.image_url, (counts.get(event.image_url) ?? 0) + 1);
  const pick = holidayEditorialPick(current, now);
  const today = holidayDay(now);
  const rank = (event: HolidayEvent) => event === pick ? 0
    : isHolidayFeatured(event, now) ? 1
    : holidayDay(event.starts_at) === today ? 2
    : event.multiple_days && holidayDay(event.starts_at) < today ? 3
    : counts.get(event.image_url) === 1 ? 4 : 5;
  current.sort((a, b) => rank(a) - rank(b) || Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const seen = new Set<string>();
  return current.filter(event => {
    if (seen.has(event.image_url)) return false;
    seen.add(event.image_url);
    return true;
  });
}

type Props = {
  events: readonly HolidayEvent[];
  panelHeight: number;
  onOpen: (id: string, day: string) => void;
  onAgenda: (day: string) => void;
  onPlaces?: (() => void) | undefined;
};

export function HomeHolidayLead({ events, panelHeight, onOpen, onAgenda, onPlaces }: Props) {
  const { t } = useTranslation();
  const { width, height, fontScale } = useWindowDimensions();
  const [selected, select] = useState<string>();
  const [failed, markFailed] = useState<string>();
  const index = Math.max(0, events.findIndex(event => event.id === selected));
  const event = events[index];
  if (!event) return null;
  const day = displayHolidayDay(event);
  const area = event.commune?.trim() || event.places.neighborhood?.trim() || event.places.city?.trim();
  const location = [event.places.name, area].filter(Boolean).join(" · ");
  const compact = width < 360;
  const room = panelHeight || Math.max(300, height - 236);
  // Nav, y compris le dépassement de la patte centrale, déjà déduite du panneau,
  // sauf 18 px réservés ici. Le reste s'ajuste au texte sans rogner l'affiche.
  const sideBySide = room < 435 && fontScale <= 1.1;
  const posterHeight = Math.min(410, Math.max(138, Math.floor(
    room - 18 - 50 - 64 - (onPlaces ? 46 : 0) - (sideBySide ? 0 : 126 * Math.max(1, fontScale)),
  )));
  const open = () => onOpen(event.id, day);
  const date = dateLabel.format(new Date(day));
  const details = t("betaHome.event_open_aria", { title: event.title });
  const turn = (step: number) => {
    const next = events[index + step];
    if (next) select(next.id);
  };
  return (
    <View testID="home-holiday-lead" style={s.wrap}>
      <View style={s.head}>
        <Text accessibilityRole="header" style={[s.heading, { fontSize: compact ? 19 : 23 }]}>
          {t("betaHome.holiday.title")}
        </Text>
        <CarouselNav index={index} count={events.length} onPrevious={() => turn(-1)} onNext={() => turn(1)}
          previousLabel={t("betaHome.holiday.previous")} nextLabel={t("betaHome.holiday.next")} />
      </View>
      <View style={s.shadow}>
        <View style={s.card}>
          <MotionView preset="fade" replayKey={event.id} style={sideBySide ? s.split : undefined}>
            <View style={[s.art, { height: posterHeight }, sideBySide && { width: "48%" }]}>
              {failed === event.image_url ? (
                <View testID="home-holiday-no-image" style={s.unavailable}>
                  <Ico name="holiday" size={30} color={ink.sun} />
                  <Text style={s.errorLabel}>{t("betaHome.holiday.art_unavailable")}</Text>
                </View>
              ) : (
                <Image key={event.image_url} testID="home-holiday-art" source={{ uri: event.image_url }}
                  resizeMode="contain" accessible={false} onError={() => markFailed(event.image_url)}
                  style={s.poster} />
              )}
            </View>
            <View accessibilityLiveRegion="polite" style={[s.caption, sideBySide && { flex: 1 }]}>
              <View style={s.stamp}>
                <Text testID="home-holiday-date" style={s.date}>{date}</Text>
              </View>
              <Text testID="home-holiday-title" accessibilityRole="header"
                style={[s.title, sideBySide && { fontSize: compact ? 17 : 19, lineHeight: 21 }]}
                numberOfLines={sideBySide ? 3 : 2}>{event.title}</Text>
              <View style={s.location}>
                <Ico name="pin" size={14} color={ink.sun} />
                <Text style={s.place} testID="home-holiday-place" numberOfLines={2}>{location}</Text>
              </View>
            </View>
          </MotionView>
          <View style={s.actions}>
            <MotionPressable testID="home-holiday-open" accessibilityRole="button"
              accessibilityLabel={[details, date, location].join(", ")} onPress={open}
              style={[s.button, s.primary]}>
              <Text style={s.actionLabel}>{t("betaHome.holiday.details")}</Text>
              <Ico name="arrow-right" color={ink.ink} size={15} />
            </MotionPressable>
            <MotionPressable testID="home-holiday-agenda" accessibilityRole="button"
              accessibilityLabel={t("betaHome.holiday.agenda")} onPress={() => onAgenda(day)}
              style={[s.button, s.secondary]}>
              <Ico name="holiday" color={ink.cream} size={16} />
              <Text style={[s.actionLabel, { color: ink.cream }]}>{t("betaHome.holiday.agenda")}</Text>
            </MotionPressable>
          </View>
        </View>
      </View>
      {onPlaces ? (
        <MotionPressable testID="home-holiday-places" accessibilityRole="button"
          accessibilityLabel={t("betaHome.holiday.places")} onPress={onPlaces} style={s.jump}>
          <Ico name="fork" size={16} color={ink.forest} />
          <Text style={s.jumpLabel}>{t("betaHome.holiday.places")}</Text>
          <Ico name="arrow-down" size={15} color={ink.forest} />
        </MotionPressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 14, alignSelf: "center", maxWidth: 530, width: "100%" },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 50, gap: 6 },
  heading: { flexShrink: 1, color: ink.forest, fontFamily: "KlinsmanTypefaceBold", lineHeight: 26, letterSpacing: -.45 },
  shadow: { ...elevation.md, borderRadius: 22, backgroundColor: ink.forest },
  card: { backgroundColor: ink.forest, borderRadius: 22, overflow: "hidden" },
  split: { flexDirection: "row", alignItems: "center" },
  art: { padding: 6, backgroundColor: ink.deep },
  poster: { width: "100%", height: "100%" },
  unavailable: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  errorLabel: { fontFamily: "Gotham-Bold", fontSize: 12, color: ink.ivory, textAlign: "center" },
  caption: { paddingHorizontal: 13, paddingVertical: 10, gap: 4, justifyContent: "center" },
  stamp: { alignSelf: "flex-start", paddingHorizontal: 9, paddingVertical: 3, borderRadius: 7, backgroundColor: ink.lemon },
  date: { fontFamily: "Gotham-Bold", fontSize: 11, lineHeight: 15, textTransform: "uppercase", letterSpacing: .5, color: ink.pine },
  title: { fontFamily: "Fraunces-BoldItalic", fontSize: 22, lineHeight: 24, letterSpacing: -.45, color: ink.cream },
  location: { flexDirection: "row", alignItems: "center", gap: 5 },
  place: { flexShrink: 1, fontFamily: "Gotham-Medium", fontSize: 12, lineHeight: 16, color: ink.ivory },
  actions: { flexDirection: "row", padding: 10, gap: 8 },
  button: { flex: 1, minHeight: 44, paddingHorizontal: 5, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, borderRadius: 16 },
  primary: { backgroundColor: ink.sun },
  secondary: { borderWidth: 1, borderColor: ink.ivory },
  actionLabel: { flexShrink: 1, fontFamily: "Gotham-Bold", fontSize: 12, lineHeight: 17, color: ink.ink, textAlign: "center" },
  jump: { flexDirection: "row", minHeight: 46, alignItems: "center", justifyContent: "center", gap: 7 },
  jumpLabel: { fontFamily: "Gotham-Bold", fontSize: 12, color: ink.forest, textAlign: "center", flexShrink: 1 },
});
