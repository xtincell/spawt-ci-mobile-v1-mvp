import { MotionPressable, useReducedMotion } from "../motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Affiche, CalendarLine, PosterAction } from "./fetes/Affiche";
import { Ico } from "./primitives/Ico";
import { print } from "./place/EditorialPlace";
import { useTranslation } from "react-i18next";
import { displayHolidayDay, entryPrice, eventSpansDay, HOLIDAY_DAYS, HOLIDAY_PERIODS, holidayDay, isHolidayFeatured, sessionClock, type HolidayEvent } from "../lib/holiday-season";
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
    <MotionPressable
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
    </MotionPressable>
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
          && (holidayDay(event.starts_at) >= item.start || eventSpansDay(event, item.start))).length;
        const selected = item === period;
        const ink = selected ? colors.text.primary : colors.text.inverse;
        return (
          <MotionPressable key={item.key} onPress={() => onPeriodDay(item.start)}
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
          </MotionPressable>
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
  const strip = useRef<ScrollView>(null);
  const reduced = useReducedMotion();
  const periodDays = HOLIDAY_DAYS.filter(item => period.start <= item && item <= period.end);
  const offset = Math.max(0, periodDays.indexOf(day) * (54 + spacing.xs) - 108);
  useEffect(() => { strip.current?.scrollTo({ x: offset, animated: !reduced }); }, [offset, reduced]);
  return (
      <ScrollView ref={strip} key={period.key} onContentSizeChange={() => strip.current?.scrollTo({ x: offset, animated: false })} horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, gap: spacing.xs }}>
        {periodDays.map((item) => {
          const count = events.filter((event) => eventSpansDay(event, item)).length;
          const selected = item === day;
          const ink = dark && !selected ? colors.text.inverse : print.forest;
          return (
            <MotionPressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={t("holidays.day_label", { day: holidayDateLabel(item), count })}
              onPress={() => onDay(item)}
              style={{
                flexGrow: 1, minWidth: 54, minHeight: dark ? 54 : 68, justifyContent: "center", alignItems: "center",
                borderWidth: 1, borderRadius: radius.base, paddingVertical: spacing.xs,
                borderColor: selected ? print.gold : dark ? colors.overlay.separator : colors.border.subtle,
                backgroundColor: selected ? print.gold : dark ? print.forest : colors.surface.raised,
              }}
            >
              <Text style={{ ...typography.preset.caption, color: ink }}>{weekdayFormat.format(new Date(item))}</Text>
              <Text style={{ fontFamily: "Oswald-Bold", fontSize: 25, lineHeight: 32, color: ink }}>{Number(item.slice(-2))}</Text>
              {!dark ? <Text style={{ ...typography.preset.caption, color: ink }}>{t("holidays.ideas", { count })}</Text> : null}
              {dark && count > 0 ? <View style={{ height: 4, width: 4, borderRadius: radius.full, backgroundColor: ink }} /> : null}
            </MotionPressable>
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

function useDisplayPrice(event: HolidayEvent) {
  const { t } = useTranslation();
  const full = useHolidayPrice(event);
  if (!event.adult_xof) return full;
  return t("planches.currency", { price: formatXofAmount(event.adult_xof) });
}

export function HolidayEventPhoto({ event, height, day, header, action, full = false }: {
  event: HolidayEvent;
  height: number;
  day?: string | undefined;
  header?: ReactNode;
  action?: ReactNode;
  full?: boolean;
}) {
  const price = useDisplayPrice(event);
  return <Affiche event={event} header={header} full={full} height={height}
    action={action} day={day ?? displayHolidayDay(event)} price={price} />;
}

export function HolidayEventCard({ event, onOpen, height = 176, day, agenda = false, buttonOnly = false, showAction = false }: {
  event: HolidayEvent;
  onOpen: () => void;
  height?: number;
  day?: string | undefined;
  agenda?: boolean;
  buttonOnly?: boolean;
  showAction?: boolean;
}) {
  const { t } = useTranslation();
  const { colors, radius, typography: { preset } } = useTheme();
  const price = useDisplayPrice(event);
  const fullPrice = useHolidayPrice(event);
  const kind = t("holidays.kind." + event.kind);
  const when = day ?? displayHolidayDay(event);
  const time = sessionClock(event, when);
  const moment = time ? holidayTimeLabel(event.starts_at) :
    holidayDateLabel(when) + " · " + t("vacancesPlus.unknownTime");
  const status = t("holidays.status." + event.status);
  const label = [t("betaHome.event_open_aria", { title: event.title }), kind, moment,
    event.places.name, fullPrice, status].filter(Boolean).join(" · ");
  const cta = t("betaHome.event_open");
  const row = agenda && day !== undefined;
  const inactive = event.status === "sold_out" || event.status === "cancelled";
  const action = buttonOnly ? <Pressable accessibilityRole="button" accessibilityLabel={label}
    onPress={onOpen} style={({ pressed }) => ({ opacity: pressed ? .7 : 1, maxWidth: "100%" })}>
    <PosterAction label={cta} />
  </Pressable> : !agenda || showAction ? <PosterAction label={cta} /> : null;
  const address = [...new Set([event.places.neighborhood, event.commune, event.places.city].filter(Boolean))].join(" · ");
  const content = row ?
    <CalendarLine day={when} time={time} title={event.title} image={event.image_url} place={event.places.name}
      muted={inactive} price={price} status={event.status !== "confirmed" ? status : null} action={showAction ? cta : undefined} />
    : <>
      <Affiche event={event} day={when} height={height} price={price} action={action} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 15 }}>
        <View style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center",
          borderRadius: 20, backgroundColor: print.forest }}>
          <Text style={{ ...preset.data, color: colors.text.inverse }}>{event.places.name.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ fontFamily: "Fraunces-BoldItalic", fontSize: 20, lineHeight: 24, color: print.ink }}>{event.places.name}</Text>
          {address ? <Text style={{ ...preset.small, color: print.muted }}>{address}</Text> : null}
        </View>
        {!buttonOnly ? <Ico name="arrow-right" size={18} color={print.forest} /> : null}
      </View>
    </>;
  const surface = { borderRadius: radius.lg, overflow: "hidden" as const, borderWidth: 1,
    borderColor: colors.border.subtle, backgroundColor: colors.surface.raised };
  if (buttonOnly) return <View style={surface}>{content}</View>;
  return <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={label}
    style={({ pressed }) => [surface, { opacity: pressed ? .86 : 1 }]}>
    {content}
  </Pressable>;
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
