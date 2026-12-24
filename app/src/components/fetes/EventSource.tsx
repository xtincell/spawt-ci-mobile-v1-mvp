import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { HolidayEvent } from "../../lib/holiday-season";
import { MotionPressable } from "../../motion";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "../primitives/Ico";
import { print } from "../place/EditorialPlace";

// Les anciens programmes peuvent citer une source imprimée au lieu d’une URL.
export function eventSourceLink(raw: string) {
  const url = raw.trim();
  if (!/^https:\/\/[^/]/i.test(url) || /[\s\\\u0000-\u001f]/.test(url)) return null;
  try {
    const link = new URL(url);
    if (link.protocol !== "https:" || !link.hostname.includes(".") || link.username || link.password) return null;
    return { url, host: link.hostname.replace(/^www\./i, "") };
  } catch { return null; }
}

const dateFormat = new Intl.DateTimeFormat("fr-CI", {
  day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Abidjan",
});

export function EventSource({ event, open }: { event: HolidayEvent; open: (url: string) => void }) {
  const { t } = useTranslation();
  const { typography: { preset }, radius } = useTheme();
  const link = eventSourceLink(event.source);
  const text = event.source.trim();
  const label = event.source_label || event.places.name;
  const note = !link && !event.source_label && !/^[a-z][\w+.-]*:/i.test(text) && text !== label ? text : null;
  const date = Number.isFinite(Date.parse(event.verified_at))
    ? t(event.status === "tentative" ? "holidays.consulted" : "holidays.verified",
      { date: dateFormat.format(new Date(event.verified_at)) }) : null;
  const caption = [link?.host ?? note, date].filter(Boolean).join(" · ");
  const content = <>
    <Ico name="doc" color={print.muted} size={17} />
    <View style={{ flex: 1, gap: 3 }}>
      <Text style={{ ...preset.small, color: print.ink }}>
        {t("holidays.source_label")} · <Text style={{ fontFamily: "Gotham-Bold" }}>{label}</Text>
      </Text>
      {caption ? <Text style={{ ...preset.small, color: print.muted, fontSize: 12 }}>{caption}</Text> : null}
    </View>
    {link ? <Ico name="arrow-right" size={16} color={print.forest} /> : null}
  </>;
  const style = { minHeight: 48, padding: 12, gap: 10, borderRadius: radius.md, backgroundColor: print.cream,
    flexDirection: "row" as const, alignItems: "center" as const };
  return link ? <MotionPressable testID="event-source" accessibilityRole="link"
    accessibilityLabel={[t("holidays.open_source"), label, caption].join(" · ")}
    onPress={() => open(link.url)} style={({ pressed }) => [style, { opacity: pressed ? .7 : 1 }]}>
    {content}
  </MotionPressable> : <View testID="event-source" style={style}>{content}</View>;
}
