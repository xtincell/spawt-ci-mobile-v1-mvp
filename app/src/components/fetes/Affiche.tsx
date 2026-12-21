import { useState, type ReactNode } from "react";
import { Image, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";
import { holidayDay, type HolidayEvent } from "../../lib/holiday-season";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "../primitives/Ico";
import { print } from "../place/EditorialPlace";

const locale = "fr-CI";
const zone = "Africa/Abidjan";
const dayLong = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: zone });
const dayShort = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: zone });
const month = new Intl.DateTimeFormat(locale, { month: "short", timeZone: zone });
const strong = "Gotham-Bold";

export function sessionClock(startsAt: string, day: string) {
  // Un programme publié sur plusieurs jours ne donne pas forcément l’heure de chaque jour.
  return holidayDay(startsAt) === day ? new Date(startsAt).toISOString().slice(11, 16) : null;
}

function ClockLabel({ time }: { time: string | null }) {
  const { t } = useTranslation();
  if (!time) return <>{t("vacancesPlus.unknownTime")}</>;
  const [hour, minute] = time.split(":");
  return <>{Number(hour)} h{minute === "00" ? "" : " " + minute}</>;
}

function CalendarDate({ day, time, mini = false, muted = false }: {
  day: string; time: string | null; mini?: boolean; muted?: boolean;
}) {
  const { colors } = useTheme();
  const value = new Date(day);
  const ink = muted ? colors.text.secondary : print.forest;
  return <View testID="holiday-date" style={[s.ribbon, {
    width: mini ? 53 : 80, paddingVertical: mini ? 7 : 11,
    backgroundColor: muted ? colors.surface.subtle : print.gold,
  }]}>
    <Text maxFontSizeMultiplier={1.4} style={[s.dayName, { color: ink }]}>
      {(mini ? dayShort : dayLong).format(value)}
    </Text>
    <Text maxFontSizeMultiplier={1.4} style={{
      fontFamily: "Oswald-Bold", color: ink, fontSize: mini ? 27 : 47,
      lineHeight: mini ? 34 : 59, includeFontPadding: false, letterSpacing: -1,
    }}>{day.slice(-2)}</Text>
    <Text maxFontSizeMultiplier={1.4} style={[s.dayName, { color: ink, fontSize: mini ? 10 : 14 }]}>
      {month.format(value)}
    </Text>
    {!mini ? <Text testID="holiday-hour" style={[s.hour, { borderTopColor: colors.border.strong, color: ink }]}>
      <ClockLabel time={time} />
    </Text> : null}
  </View>;
}

function Artwork({ uri, muted = false, compact = false, children, height }: {
  uri?: string | null | undefined; muted?: boolean; compact?: boolean; children: ReactNode; height?: number;
}) {
  const { colors } = useTheme();
  const [failed, markFailed] = useState<string>();
  const backgroundColor = muted ? colors.text.secondary : print.forest;
  return <View style={{ flex: compact ? 1 : undefined, minHeight: height, backgroundColor }}>
    {uri && failed !== uri ?
      <Image source={{ uri }} accessible={false} onError={() => markFailed(uri)}
        style={[StyleSheet.absoluteFillObject, { width: "100%", height: "100%", opacity: muted ? .48 : 1 }]}
        resizeMode="cover" /> :
      <View testID="holiday-no-photo" style={[StyleSheet.absoluteFillObject, s.blank]}>
        <Ico name="holiday" color={colors.overlay.separator} size={compact ? 66 : 128} />
      </View>}
    <LinearGradient colors={["transparent", compact ? colors.overlay.glass : backgroundColor]}
      locations={[compact ? .46 : .5, 1]} pointerEvents="none" style={StyleSheet.absoluteFillObject} />
    {children}
  </View>;
}

export function Affiche({ event, day, price, height, header, full, action }: {
  event: HolidayEvent; day: string; price: string; height: number; header?: ReactNode;
  full?: boolean | undefined; action?: ReactNode;
}) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { colors, typography: { preset } } = useTheme();
  const muted = event.status === "cancelled" || event.status === "sold_out";
  const tentative = event.status === "tentative";
  const line = event.includes?.filter(Boolean).join(" · ") || event.description?.trim() || t("holidays.kind." + event.kind);
  return <View style={{ backgroundColor: muted ? colors.text.secondary : print.forest }} testID="holiday-poster">
    <Artwork uri={event.image_url} muted={muted} height={Math.max(height, Math.min(width * .79, 364))}>
        <View style={s.photo}>
          <View style={s.top}>
            <CalendarDate day={day} time={sessionClock(event.starts_at, day)} muted={muted} />
            <View style={[s.status, {
              backgroundColor: muted ? colors.state.closed : tentative ? print.cream : print.forest,
            }]}>
              <View style={[s.dot, { backgroundColor: tentative ? colors.state.warning : print.gold }]} />
              <Text style={{ fontFamily: strong, fontSize: 11, flexShrink: 1,
                color: tentative ? print.ink : colors.text.inverse }}>{t("holidays.status." + event.status)}</Text>
            </View>
            {header ? <View style={s.tool}>{header}</View> : null}
          </View>
          <Text accessibilityRole={full ? "header" : undefined} style={{
            fontFamily: "Fraunces-BoldItalic", color: print.cream, letterSpacing: -1,
            fontSize: width < 375 ? 28 : 34, lineHeight: width < 375 ? 34 : 40,
          }}>{event.title}</Text>
        </View>
    </Artwork>
    <View style={s.base}>
      <Text style={{ ...preset.small, fontSize: 13, lineHeight: 19, color: colors.text.inverse }} numberOfLines={2}>{line}</Text>
      <View style={s.fare}>
        <View style={{ flexGrow: 1, flexShrink: 1, minWidth: 108, gap: 3 }}>
          <Text style={{ ...preset.small, color: colors.text.inverse }}>
            {t("holidays.poster_price")}
          </Text>
          <Text style={{ color: colors.text.inverse, fontFamily: strong, fontSize: 18, lineHeight: 23 }}>{price}</Text>
        </View>
        {action}
      </View>
    </View>
  </View>;
}

export function PosterAction({ label }: { label: string }) {
  return <View style={s.cta}>
    <Text style={{ color: print.ink, fontFamily: strong, fontSize: 13, flexShrink: 1 }}>{label}</Text>
    <Ico name="arrow-right" size={16} color={print.ink} />
  </View>;
}

// Demi-photo et bandeau daté communs au calendrier public et au planning privé.
export function CalendarLine({ day, time, image, title, place, price, status, action, muted = false }: {
  day: string; time: string | null; image?: string | null | undefined; title: string;
  place?: string | null | undefined; price: string; status?: string | null | undefined;
  action?: string | undefined; muted?: boolean;
}) {
  const { colors, typography: { preset } } = useTheme();
  return <View testID="holiday-calendar-line" style={s.row}>
    <Artwork uri={image} compact muted={muted}>
      <View style={s.visual}>
        <CalendarDate day={day} time={time} mini muted={muted} />
        <View style={s.clock}>
          <Ico name="clock" size={16} color={colors.text.inverse} />
          <Text style={{ color: colors.text.inverse, flexShrink: 1, fontSize: 12, fontFamily: strong }}>
            <ClockLabel time={time} />
          </Text>
        </View>
      </View>
    </Artwork>
    <View style={{ flex: 1, backgroundColor: colors.surface.raised, justifyContent: "center" }}>
      <View style={s.description}>
        <Text style={{ ...preset.h2, fontSize: 18, lineHeight: 21, color: print.ink }}>{title}</Text>
        {place && place !== title ? <Text style={{ ...preset.small, color: print.muted }}>{place}</Text> : null}
        {status ? <Text style={{ ...preset.small, color: colors.state.closed }}>{status}</Text> : null}
        <Text style={{ fontFamily: strong, fontSize: 14, lineHeight: 19, color: print.ink }}>{price}</Text>
        {action ? <View style={s.clock}>
          <Text style={{ flexShrink: 1, color: print.forest, fontFamily: strong, fontSize: 12 }}>{action}</Text>
          <Ico name="arrow-right" size={15} color={print.forest} />
        </View> : null}
      </View>
    </View>
  </View>;
}

const s = StyleSheet.create({
  ribbon: { alignItems: "center", paddingHorizontal: 5, gap: 1, borderBottomLeftRadius: 12, borderBottomRightRadius: 12 },
  dayName: { fontSize: 9, letterSpacing: .3, textAlign: "center", fontFamily: strong, textTransform: "uppercase" },
  hour: { fontSize: 12, fontFamily: strong, textAlign: "center", borderTopWidth: 1, paddingTop: 6, marginTop: 6, width: "100%" },
  blank: { alignItems: "center", justifyContent: "center" },
  photo: { flexGrow: 1, gap: 36, justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 7 },
  top: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  status: { marginTop: 13, borderRadius: 22, paddingVertical: 8, paddingHorizontal: 10,
    flexDirection: "row", alignItems: "center", gap: 5, flexShrink: 1 },
  dot: { height: 6, width: 6, borderRadius: 3 },
  tool: { marginTop: 9, marginLeft: "auto" },
  base: { paddingHorizontal: 16, paddingBottom: 15, gap: 11 },
  fare: { flexDirection: "row", gap: 9, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" },
  cta: { minHeight: 44, borderRadius: 28, flexDirection: "row", justifyContent: "center", alignItems: "center",
    gap: 7, paddingHorizontal: 15, paddingVertical: 10, backgroundColor: print.gold, maxWidth: "100%" },
  row: { flexDirection: "row", minHeight: 150 },
  visual: { flex: 1, justifyContent: "space-between", alignItems: "flex-start", paddingHorizontal: 11, paddingBottom: 12, gap: 16 },
  clock: { flexDirection: "row", alignItems: "center", gap: 5 },
  description: { padding: 13, gap: 6 },
});
