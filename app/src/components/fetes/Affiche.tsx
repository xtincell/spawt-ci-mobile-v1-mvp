import { useState, type ReactNode } from "react";
import { Image, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useTranslation } from "react-i18next";
import { sessionClock, type HolidayEvent } from "../../lib/holiday-season";
import { formatXofAmount } from "../../lib/format-price";
import { MotionPressable } from "../../motion";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "../primitives/Ico";
import { print } from "../place/EditorialPlace";
import { PosterViewer } from "./PosterViewer";

const zone = "Africa/Abidjan";
const dayName = new Intl.DateTimeFormat("fr-CI", { weekday: "short", timeZone: zone });
const month = new Intl.DateTimeFormat("fr-CI", { month: "short", timeZone: zone });
const strong = "Gotham-Bold";

function ClockLabel({ time }: { time: string | null }) {
  const { t } = useTranslation();
  if (!time) return <>{t("vacancesPlus.unknownTime")}</>;
  const [hour, minute] = time.split(":");
  return <>{Number(hour)} h{minute === "00" ? "" : " " + minute}</>;
}

function CalendarDate({ day, time, muted }: { day: string; time: string | null; muted: boolean }) {
  const { colors } = useTheme();
  const value = new Date(day);
  return <View testID="holiday-date" style={[s.ribbon, { backgroundColor: muted ? colors.surface.subtle : print.gold }]}>
    <Text style={s.dayName}>{dayName.format(value)} {Number(day.slice(-2))} {month.format(value)}</Text>
    <Text testID="holiday-hour" style={s.hour}><ClockLabel time={time} /></Text>
  </View>;
}

const fallback = require("../../../assets/editorial/vacances-abidjan.jpg");

// Le texte des affiches appartient à l’image. Aucun bandeau, contrôle ou dégradé ne la recouvre.
function Artwork({ uri, title, expand = false }: { uri?: string | null | undefined; title: string; expand?: boolean }) {
  const { t } = useTranslation();
  const [failed, markFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const available = uri && !failed;
  const illustration = !available || /\/illustrations\//i.test(uri.split(/[?#]/)[0] ?? "");
  const image = available
    ? <Image source={{ uri }} accessible={false} onError={() => markFailed(true)}
        style={s.picture} resizeMode="contain" testID="holiday-artwork" />
    : <View testID="holiday-no-photo" style={s.picture}>
        <Image accessible={false} source={fallback} style={s.picture} resizeMode="contain" />
      </View>;
  const label = t("holidays.image_label", { title });
  const note = illustration ? t("holidays.illustration") : null;
  if (!expand || !available) return <View style={s.art}>
    {image}
    {note ? <Text style={s.credit}>{note}</Text> : null}
  </View>;
  return <>
    <MotionPressable testID="holiday-open-image" accessibilityRole="button"
      accessibilityLabel={[t("holidays.image_open", { title }), note].filter(Boolean).join(" · ")}
      style={({ pressed }) => [s.art, { opacity: pressed ? .8 : 1 }]} onPress={() => setOpen(true)}>
      {image}
      <View style={s.open}>
        <Ico name="search" color={print.cream} size={14} />
        <Text style={[s.credit, { flexShrink: 1 }]}>{[note, t("holidays.view_image")].filter(Boolean).join(" · ")}</Text>
      </View>
    </MotionPressable>
    {open ? <PosterViewer title={note ? label + " · " + note : label} uri={uri} close={() => setOpen(false)} /> : null}
  </>;
}

export function Affiche({ event, day, price, height, header, full = false, action }: {
  event: HolidayEvent; day: string; price: string; height: number; header?: ReactNode;
  full?: boolean | undefined; action?: ReactNode;
}) {
  const { t } = useTranslation();
  const { width, height: screenHeight } = useWindowDimensions();
  const { colors } = useTheme();
  const muted = event.status === "cancelled" || event.status === "sold_out";
  const time = sessionClock(event, day);
  const child = event.child_xof;
  const fare = full && child != null && event.adult_xof != null
    ? t("holidays.adult_price", { price: formatXofAmount(event.adult_xof) }) : price;
  const minHeight = full ? Math.min(height, Math.max(178, screenHeight * .30)) : Math.max(height, 146);
  const tight = width < 375;
  return <View style={[s.poster, { backgroundColor: muted ? print.muted : print.forest }]} testID="holiday-poster">
    <View style={[s.top, { minHeight }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Artwork key={event.image_url} uri={event.image_url} title={event.title} expand={full} />
      </View>
      <View style={[s.info, { width: full ? (tight ? 103 : 121) : "54%" }]}>
        <CalendarDate day={day} time={time} muted={muted} />
        <View style={s.status}>
          <View style={[s.dot, { backgroundColor: event.status === "confirmed" ? print.gold : colors.state.warning }]} />
          <Text style={s.state}>{t("holidays.status." + event.status)}</Text>
        </View>
        {full ? header : <Text style={[s.title, { fontSize: tight ? 18 : 21, lineHeight: tight ? 22 : 25 }]}>
          {event.title}
        </Text>}
        {!full ? <Text style={s.price}>{price}</Text> : null}
      </View>
    </View>
    {full ? <Text accessibilityRole="header" style={[s.title, { fontSize: tight ? 23 : 27, lineHeight: tight ? 27 : 32 }]}>
      {event.title}
    </Text> : null}
    {full || action ? <View style={s.fare}>
      {full ? <View style={{ flexGrow: 1, flexShrink: 1, minWidth: 110, gap: 3 }}>
        <Text style={s.caption}>{t("holidays.poster_price")}</Text>
        <Text style={s.price}>{fare}</Text>
        {child != null ? <Text style={s.caption}>{t("holidays.child_price", { price: formatXofAmount(child) })}</Text> : null}
      </View> : <Text style={[s.caption, { flex: 1 }]}>{t("holidays.kind." + event.kind)}</Text>}
      {action}
    </View> : null}
  </View>;
}

export function PosterAction({ label }: { label: string }) {
  return <View style={s.cta}>
    <Text style={{ color: print.ink, fontFamily: strong, fontSize: 13, flexShrink: 1 }}>{label}</Text>
    <Ico name="arrow-right" size={16} color={print.ink} />
  </View>;
}

// Calendrier des fêtes et planning privé.
export function CalendarLine({ day, time, image, title, place, price, status, action, muted = false }: {
  day: string; time: string | null; image?: string | null | undefined; title: string;
  place?: string | null | undefined; price: string; status?: string | null | undefined;
  action?: string | undefined; muted?: boolean;
}) {
  const { colors, typography: { preset } } = useTheme();
  return <View testID="holiday-calendar-line" style={[s.row, { backgroundColor: colors.surface.raised }]}>
    <View style={{ width: "41%" }}><Artwork key={image} uri={image} title={title} /></View>
    <View style={s.description}>
      <CalendarDate day={day} time={time} muted={muted} />
      <Text style={{ ...preset.h2, fontSize: 18, lineHeight: 21, color: print.ink }}>{title}</Text>
      {place && place !== title ? <Text style={{ ...preset.small, color: print.muted }}>{place}</Text> : null}
      {status ? <Text style={{ ...preset.small, color: colors.state.closed }}>{status}</Text> : null}
      <Text style={{ fontFamily: strong, fontSize: 14, lineHeight: 19, color: print.ink }}>{price}</Text>
      {action ? <View style={s.status}>
        <Text style={{ flexShrink: 1, color: print.forest, fontFamily: strong, fontSize: 12 }}>{action}</Text>
        <Ico name="arrow-right" size={15} color={print.forest} />
      </View> : null}
    </View>
  </View>;
}

const s = StyleSheet.create({
  ribbon: { alignSelf: "flex-start", borderRadius: 9, paddingHorizontal: 9, paddingVertical: 6, gap: 2 },
  dayName: { fontSize: 11, lineHeight: 15, fontFamily: strong, color: print.forest, textTransform: "uppercase" },
  hour: { fontSize: 14, lineHeight: 18, fontFamily: strong, color: print.ink },
  poster: { padding: 12, gap: 11 },
  top: { flexDirection: "row", gap: 12 },
  info: { justifyContent: "center", alignItems: "flex-start", gap: 9 },
  title: { fontFamily: "Fraunces-BoldItalic", color: print.cream, letterSpacing: -.6 },
  state: { color: print.cream, fontSize: 11, lineHeight: 15, fontFamily: strong, flexShrink: 1 },
  status: { flexDirection: "row", alignItems: "center", gap: 5 },
  dot: { height: 6, width: 6, borderRadius: 3 },
  art: { flex: 1, backgroundColor: print.ink, padding: 3, borderRadius: 8 },
  picture: { width: "100%", flex: 1, minHeight: 0 },
  open: { justifyContent: "center", alignItems: "center", flexDirection: "row", gap: 5, minHeight: 24 },
  credit: { color: print.cream, fontSize: 11, fontFamily: strong, textAlign: "center", lineHeight: 16 },
  fare: { flexDirection: "row", gap: 9, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" },
  price: { color: print.cream, fontFamily: strong, fontSize: 16, lineHeight: 20 },
  caption: { color: print.cream, fontSize: 12, lineHeight: 16, fontFamily: "Gotham-Book" },
  cta: { minHeight: 44, borderRadius: 28, flexDirection: "row", justifyContent: "center", alignItems: "center",
    gap: 7, paddingHorizontal: 15, paddingVertical: 10, backgroundColor: print.gold, maxWidth: "100%" },
  row: { flexDirection: "row", gap: 11, minHeight: 157, padding: 10 },
  description: { flex: 1, justifyContent: "center", gap: 6 },
});
