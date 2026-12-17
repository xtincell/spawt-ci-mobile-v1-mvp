import { useState, type ReactNode } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";
import { entryPrice, eventSpansDay, HOLIDAY_DAYS, HOLIDAY_PERIODS, holidayDay, isHolidayFeatured, type HolidayEvent } from "../lib/holiday-season";
import { formatXofAmount } from "../lib/format-price";
import { useTheme } from "../theme/ThemeProvider";
import { CatMark } from "./brand/CatMark";
import { Button } from "./primitives/Button";

const dayFormat = new Intl.DateTimeFormat("fr-CI", {
  weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Abidjan",
});
const dateTimeFormat = new Intl.DateTimeFormat("fr-CI", {
  weekday: "short", day: "numeric", month: "short",
  hour: "2-digit", minute: "2-digit", timeZone: "Africa/Abidjan",
});
const weekdayFormat = new Intl.DateTimeFormat("fr-CI", { weekday: "short", timeZone: "Africa/Abidjan" });
const shortDateFormat = new Intl.DateTimeFormat("fr-CI", { day: "numeric", month: "short", timeZone: "Africa/Abidjan" });

export function holidayDateLabel(value: string) {
  return dayFormat.format(new Date(value));
}

export function holidayTimeLabel(value: string) {
  return dateTimeFormat.format(new Date(value));
}

export function HolidayButton({ children, onPress, selected = false, dark = false, subtitle }: {
  children: ReactNode;
  onPress: () => void;
  selected?: boolean;
  dark?: boolean;
  subtitle?: string;
}) {
  const { colors, radius, spacing, typography } = useTheme();
  const inverse = dark !== selected;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={selected ? { selected: true } : undefined}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48, paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
        alignItems: subtitle ? "flex-start" : "center", justifyContent: "center", borderRadius: radius.base,
        borderWidth: 1, borderColor: dark && !selected ? colors.overlay.separator : colors.border.strong,
        backgroundColor: inverse ? colors.surface.inverse : colors.surface.raised,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Text style={{ ...typography.preset.small, color: inverse ? colors.text.inverse : colors.text.primary }}>{children}</Text>
      {subtitle ? <Text style={{ ...typography.preset.caption, color: inverse ? colors.text.inverse : colors.text.secondary }}>{subtitle}</Text> : null}
    </Pressable>
  );
}

const pickPeriod = (day: string) => HOLIDAY_PERIODS.find((item) => item.start <= day && day <= item.end) ?? HOLIDAY_PERIODS[0];

export function HolidayPeriods({ day, onDay, dark = false }: {
  day: string;
  onDay: (day: string) => void;
  dark?: boolean;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const period = pickPeriod(day);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
      {HOLIDAY_PERIODS.map((item) => (
        <HolidayButton key={item.key} dark={dark} selected={item === period} onPress={() => onDay(item.start)}
          subtitle={item.start.slice(0, 7) === item.end.slice(0, 7)
            ? `${Number(item.start.slice(-2))}–${shortDateFormat.format(new Date(item.end))}`
            : `${shortDateFormat.format(new Date(item.start))} – ${shortDateFormat.format(new Date(item.end))}`}>
          {t(`holidays.period.${item.key}`)}
        </HolidayButton>
      ))}
    </ScrollView>
  );
}

function HolidayMomentStrip({ day, events, onPeriodDay }: {
  day: string;
  events: readonly HolidayEvent[];
  onPeriodDay: (day: string) => void;
}) {
  const { t } = useTranslation();
  const { colors, radius, spacing, typography } = useTheme();
  const period = pickPeriod(day);
  return (
    <View style={{ flexDirection: "row", gap: spacing.xs }}>
      {HOLIDAY_PERIODS.map(item => {
        const count = events.filter(event => holidayDay(event.starts_at) <= item.end
          && holidayDay(event.ends_at ?? event.starts_at) >= item.start).length;
        const selected = item === period;
        const ink = selected ? colors.text.primary : colors.text.inverse;
        return (
          <Pressable key={item.key} onPress={() => onPeriodDay(item.start)}
            accessibilityRole="button" accessibilityLabel={t(`holidays.period.${item.key}`)} accessibilityState={{ selected }}
            style={{ flex: 1, minHeight: 62, paddingVertical: spacing.xs, alignItems: "center", justifyContent: "center",
              borderRadius: radius.base, borderWidth: 1, borderColor: colors.overlay.separator,
              backgroundColor: selected ? colors.surface.raised : colors.overlay.glass }}>
            <Text style={{ ...typography.preset.caption, color: ink, textAlign: "center", textTransform: "none", letterSpacing: 0 }}>
              {t(`holidays.period.${item.key}`)}
            </Text>
            <Text style={{ ...typography.preset.data, color: ink }}>{Number(item.start.slice(-2))}–{Number(item.end.slice(-2))}</Text>
            <Text style={{ ...typography.preset.caption, color: ink, textAlign: "center", textTransform: "none", letterSpacing: 0 }}>
              {t("holidays.ideas", { count })}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function HolidayDayPicker({ day, events, onDay, dark = false }: {
  day: string;
  events: readonly HolidayEvent[];
  onDay: (day: string) => void;
  dark?: boolean;
}) {
  const { t } = useTranslation();
  const { colors, radius, spacing, typography } = useTheme();
  const period = pickPeriod(day);
  return (
      <ScrollView key={period.key} horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, gap: spacing.xs }}>
        {HOLIDAY_DAYS.filter((item) => period.start <= item && item <= period.end).map((item) => {
          const count = events.filter((event) => eventSpansDay(event, item)).length;
          const selected = item === day;
          const inverse = dark !== selected;
          const ink = inverse ? colors.text.inverse : colors.text.primary;
          return (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={t("holidays.day_label", { day: holidayDateLabel(item), count })}
              onPress={() => onDay(item)}
              style={{
                flexGrow: 1, minWidth: 54, minHeight: dark ? 54 : 68, justifyContent: "center", alignItems: "center",
                borderWidth: 1, borderRadius: radius.base, paddingVertical: spacing.xs,
                borderColor: inverse && dark ? colors.overlay.separator : colors.border.subtle,
                backgroundColor: inverse ? colors.surface.inverse : colors.surface.raised,
              }}
            >
              <Text style={{ ...typography.preset.caption, color: ink }}>{weekdayFormat.format(new Date(item))}</Text>
              <Text style={{ ...typography.preset.h3, color: ink }}>{Number(item.slice(-2))}</Text>
              {!dark ? <Text style={{ ...typography.preset.caption, color: ink }}>{t("holidays.ideas", { count })}</Text> : null}
              {dark && count > 0 ? <View style={{ height: 4, width: 4, borderRadius: radius.full, backgroundColor: ink }} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
  );
}

export function useHolidayPrice(event?: HolidayEvent) {
  const { t } = useTranslation();
  if (!event) return "";
  const price = entryPrice(event);
  return event.adult_xof === 0 ? t("holidays.free") : price != null
    ? t(event.child_xof != null ? "holidays.adult_price" : "holidays.price_from", { price: formatXofAmount(price) ?? "0" })
    : event.price_label ?? t("holidays.price_pending");
}

export function HolidayEventPhoto({ event, height, day, header, showPrice = false, full = false }: {
  event: HolidayEvent;
  height: number;
  day?: string | undefined;
  header?: ReactNode;
  showPrice?: boolean;
  full?: boolean;
}) {
  const { t } = useTranslation();
  const { colors, spacing, typography, radius } = useTheme();
  const price = useHolidayPrice(event);
  const inverse = { ...typography.preset.small, color: colors.text.inverse };
  return (
    <View style={{ minHeight: height, justifyContent: "space-between", backgroundColor: colors.surface.inverse }}>
      <Image source={{ uri: event.image_url }} resizeMode="cover" style={[StyleSheet.absoluteFillObject, { width: "100%", height: "100%" }]} />
      <LinearGradient pointerEvents="none" colors={[colors.overlay.scrim, "transparent", colors.surface.inverse]}
        locations={[0, 0.39, 1]} style={StyleSheet.absoluteFillObject} />
      <View style={{ padding: spacing.md, alignItems: "flex-start" }}>{header}</View>
      <View style={{ padding: spacing.base, gap: spacing.xs }}>
        <View style={{ alignSelf: "flex-start", borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs,
          backgroundColor: colors.surface.raised }}>
          <Text style={{ ...typography.preset.caption, color: colors.text.primary }}>
            {t(`holidays.kind.${event.kind}`)}
            {event.status !== "confirmed" ? ` · ${t(`holidays.status.${event.status}`)}` : ""}
          </Text>
        </View>
        <Text accessibilityRole={full ? "header" : undefined}
          style={{ ...(full ? typography.preset.h1 : typography.preset.h3), color: colors.text.inverse, textTransform: "none" }}>{event.title}</Text>
        <Text style={inverse}>
          {day && day !== holidayDay(event.starts_at) ? holidayDateLabel(day) : holidayTimeLabel(event.starts_at)} · {event.places.name}
        </Text>
        {showPrice ? <Text style={{ ...typography.preset.data, color: colors.text.inverse }}>{price}</Text> : null}
      </View>
    </View>
  );
}

export function HolidayEventCard({ event, onOpen, height = 176, day, agenda = false, buttonOnly = false }: {
  event: HolidayEvent;
  onOpen: () => void;
  height?: number;
  day?: string | undefined;
  agenda?: boolean;
  buttonOnly?: boolean;
}) {
  const { t } = useTranslation();
  const { colors, radius, spacing, typography } = useTheme();
  const price = useHolidayPrice(event);
  const kind = t(`holidays.kind.${event.kind}`);
  const time = day && day !== holidayDay(event.starts_at) ? holidayDateLabel(day) : holidayTimeLabel(event.starts_at);
  const badge = { ...typography.preset.caption, paddingVertical: spacing.xs, paddingHorizontal: spacing.sm, borderRadius: radius.full };
  const Surface = buttonOnly ? View : Pressable;
  return (
    <Surface
      {...(buttonOnly ? {} : { accessibilityRole: "button" as const, onPress: onOpen })}
      style={{ borderRadius: radius.lg, overflow: "hidden", borderWidth: agenda ? 1 : 0, borderColor: colors.border.subtle }}
    >
      {agenda ? <>
        <View style={{ backgroundColor: colors.surface.subtle }}>
          <Image source={{ uri: event.image_url }} resizeMode="cover" style={[StyleSheet.absoluteFillObject, { width: "100%", height: "100%" }]} />
          <View style={{ minHeight: height, padding: spacing.md, justifyContent: "space-between" }}>
            <Text style={{ ...badge, alignSelf: "flex-start", color: colors.text.inverse, backgroundColor: colors.brand.deep }}>{kind}</Text>
            <Text style={{ ...badge, alignSelf: "flex-end", color: colors.text.primary, backgroundColor: colors.surface.raised }}>{price}</Text>
          </View>
        </View>
        <View style={{ padding: spacing.md, gap: spacing.xs }}>
          <Text style={{ ...typography.preset.h3, color: colors.text.primary, textTransform: "none" }}>{event.title}</Text>
          <Text style={{ ...typography.preset.small, color: colors.text.secondary }}>{time} · {event.places.name}</Text>
          {event.status !== "confirmed" ? <Text style={{ ...typography.preset.caption, color: colors.text.secondary }}>
            {t(`holidays.status.${event.status}`)}
          </Text> : null}
        </View>
      </> : <HolidayEventPhoto event={event} day={day} height={height} showPrice />}
      {buttonOnly ? <Button variant="gold" label={t("betaHome.event_open")} onPress={onOpen}
        accessibilityLabel={t("betaHome.event_open_aria", { title: event.title })} /> : null}
    </Surface>
  );
}

export function HolidayHomeTile({ events, editorialPick, allowFeatured, onCalendar, onEvent, buttonOnly = false }: {
  editorialPick?: HolidayEvent | undefined;
  buttonOnly?: boolean;
  allowFeatured: boolean;
  events: readonly HolidayEvent[];
  onCalendar: (day: string) => void;
  onEvent: (id: string) => void;
}) {
  const { t } = useTranslation();
  const { colors, radius, spacing, typography } = useTheme();
  const featured = allowFeatured ? events.find((event) => isHolidayFeatured(event) && event.id !== editorialPick?.id) : undefined;
  const [day, setDay] = useState(() => holidayDay(new Date()));
  if (!events.length) return null;
  return (
    <View style={{ marginTop: spacing.lg, marginHorizontal: spacing.base, borderRadius: radius.xl,
      backgroundColor: colors.surface.inverse, padding: spacing.md, gap: spacing.sm }} testID="holiday-home-tile">
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <CatMark pose="reservation" size={40} />
        <Text style={{ ...typography.preset.h2, color: colors.text.inverse, flex: 1 }}>{t("holidays.home_title")}</Text>
      </View>
      {featured ? <HolidayEventCard buttonOnly={buttonOnly} event={featured} onOpen={() => onEvent(featured.id)} /> : null}
      <Text style={{ ...typography.preset.small, color: colors.text.inverse }}>{t("holidays.moments")}</Text>
      <HolidayMomentStrip day={day} events={events} onPeriodDay={setDay} />
      <HolidayDayPicker day={day} events={events} dark onDay={(selected) => { setDay(selected); onCalendar(selected); }} />
      <Button variant="gold-grad" label={t("holidays.open")} onPress={() => onCalendar(day)} />
    </View>
  );
}
