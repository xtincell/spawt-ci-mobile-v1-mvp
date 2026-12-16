import { useState, type ReactNode } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { entryPrice, eventSpansDay, HOLIDAY_DAYS, HOLIDAY_PERIODS, holidayDay, isHolidayFeatured, type HolidayEvent } from "../lib/holiday-season";
import { formatXofAmount } from "../lib/format-price";
import { useTheme } from "../theme/ThemeProvider";

const dayFormat = new Intl.DateTimeFormat("fr-CI", {
  weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Abidjan",
});
const dateTimeFormat = new Intl.DateTimeFormat("fr-CI", {
  weekday: "short", day: "numeric", month: "short",
  hour: "2-digit", minute: "2-digit", timeZone: "Africa/Abidjan",
});

export function holidayDateLabel(value: string) {
  return dayFormat.format(new Date(value));
}

export function holidayTimeLabel(value: string) {
  return dateTimeFormat.format(new Date(value));
}

export function HolidayButton({ children, onPress, selected = false, primary = false }: {
  children: ReactNode;
  onPress: () => void;
  selected?: boolean;
  primary?: boolean;
}) {
  const { colors, radius, spacing, typography } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={selected ? { selected: true } : undefined}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44, paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
        alignItems: "center", justifyContent: "center", borderRadius: radius.md,
        borderWidth: 1, borderColor: selected || primary ? colors.brand.primary : colors.border.subtle,
        backgroundColor: primary ? colors.brand.primary : colors.surface.raised,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Text style={{ ...typography.preset.small, color: primary ? colors.text.onBrand : colors.text.primary }}>{children}</Text>
    </Pressable>
  );
}

export function HolidayDayPicker({ day, events, onDay, onPeriodDay = onDay }: {
  day: string;
  events: readonly HolidayEvent[];
  onDay: (day: string) => void;
  onPeriodDay?: (day: string) => void;
}) {
  const { t } = useTranslation();
  const { colors, radius, spacing, typography } = useTheme();
  const period = HOLIDAY_PERIODS.find((item) => item.start <= day && day <= item.end) ?? HOLIDAY_PERIODS[0];
  return (
    <View style={{ gap: spacing.xs }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {HOLIDAY_PERIODS.map((item) => (
          <HolidayButton key={item.key} selected={item === period} onPress={() => onPeriodDay(item.start)}>
            {t(`holidays.period.${item.key}`)}
          </HolidayButton>
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {HOLIDAY_DAYS.filter((item) => period.start <= item && item <= period.end).map((item) => {
          const count = events.filter((event) => eventSpansDay(event, item)).length;
          return (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected: item === day }}
              accessibilityLabel={t("holidays.day_label", { day: holidayDateLabel(item), count })}
              onPress={() => onDay(item)}
              style={{
                width: 44, minHeight: 44, justifyContent: "center", alignItems: "center",
                gap: spacing.xs, borderWidth: 1, borderRadius: radius.sm,
                borderColor: item === day ? colors.brand.primary : colors.border.subtle,
                backgroundColor: colors.surface.raised,
              }}
            >
              <Text style={{ ...typography.preset.small, color: colors.text.primary }}>{Number(item.slice(-2))}</Text>
              {count > 0 ? <View style={{ height: 5, width: 5, borderRadius: 3, backgroundColor: colors.brand.accent }} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function HolidayEventInfo({ event, full = false, day }: { event: HolidayEvent; full?: boolean; day?: string | undefined }) {
  const { t } = useTranslation();
  const { colors, spacing, typography } = useTheme();
  const price = entryPrice(event);
  const priceLabel = event.adult_xof === 0 ? t("holidays.free") : price != null
    ? t(event.child_xof != null ? "holidays.adult_price" : "holidays.price_from", { price: formatXofAmount(price) ?? "0" })
    : event.price_label ?? t("holidays.price_pending");
  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={{ ...typography.preset.overline, color: colors.text.secondary }}>
        {t(`holidays.kind.${event.kind}`)}
        {event.status !== "confirmed" ? ` · ${t(`holidays.status.${event.status}`)}` : ""}
      </Text>
      <Text style={{ ...(full ? typography.preset.h1 : typography.preset.h3), color: colors.text.primary }}>{event.title}</Text>
      <Text style={{ ...typography.preset.small, color: colors.text.secondary }}>
        {day && day !== holidayDay(event.starts_at) ? holidayDateLabel(day) : holidayTimeLabel(event.starts_at)} · {event.places.name}
      </Text>
      <Text style={{ ...typography.preset.body, color: colors.text.primary }}>{priceLabel}</Text>
    </View>
  );
}

export function HolidayEventCard({ event, onOpen, height = 124, day }: {
  event: HolidayEvent;
  onOpen: () => void;
  height?: number;
  day?: string | undefined;
}) {
  const { colors, radius, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onOpen}
      style={{
        gap: spacing.sm, paddingBottom: spacing.sm, borderRadius: radius.lg,
        overflow: "hidden", backgroundColor: colors.surface.raised,
        borderWidth: 1, borderColor: colors.border.subtle,
      }}
    >
      <Image source={{ uri: event.image_url }} style={{ width: "100%", height, backgroundColor: colors.surface.subtle }} />
      <View style={{ paddingHorizontal: spacing.sm }}><HolidayEventInfo event={event} day={day} /></View>
    </Pressable>
  );
}

export function HolidayHomeTile({ events, editorialPick, allowFeatured, onCalendar, onEvent }: {
  editorialPick?: HolidayEvent | undefined;
  allowFeatured: boolean;
  events: readonly HolidayEvent[];
  onCalendar: (day: string) => void;
  onEvent: (id: string) => void;
}) {
  const { t } = useTranslation();
  const { colors, spacing, typography } = useTheme();
  const featured = allowFeatured ? events.find((event) => isHolidayFeatured(event) && event.id !== editorialPick?.id) : undefined;
  const [day, setDay] = useState(() => holidayDay(new Date()));
  if (!events.length) return null;
  return (
    <View style={{ marginTop: spacing.lg, paddingHorizontal: spacing.base, gap: spacing.sm }} testID="holiday-home-tile">
      <Text style={{ ...typography.preset.h2, color: colors.text.primary }}>{t("holidays.title")}</Text>
      {featured ? <HolidayEventCard event={featured} height={176} onOpen={() => onEvent(featured.id)} /> : null}
      <HolidayDayPicker day={day} events={events} onPeriodDay={setDay} onDay={(selected) => { setDay(selected); onCalendar(selected); }} />
      <HolidayButton primary onPress={() => onCalendar(day)}>{t("holidays.open")}</HolidayButton>
    </View>
  );
}
