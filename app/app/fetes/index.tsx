import { MotionView } from "../../src/motion";
import { useState } from "react";
import { FlatList, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { HolidayButton, HolidayDayPicker, HolidayEventCard, HolidayPeriods, holidayTimeLabel } from "../../src/components/HolidayCalendar";
import { entryPrice, eventSpansDay, HOLIDAY_DAYS, HOLIDAY_KINDS, holidayDay, type HolidayEvent } from "../../src/lib/holiday-season";
import { useHolidayEvents } from "../../src/store/holiday-events-store";
import { formatXofAmount, MID_BUDGET_START } from "../../src/lib/format-price";
import { useFlag } from "../../src/store/feature-flags";
import { useTheme } from "../../src/theme/ThemeProvider";
import { print } from "../../src/components/place/EditorialPlace";
import { Action } from "../../src/components/fetes/Controls";
import { eventDays } from "../../src/lib/vacation";

export default function HolidayAgendaScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ day?: string; view?: string }>();
  const { t } = useTranslation();
  const showEventAction = useFlag("beta-accueil");
  const { colors, spacing, typography } = useTheme();
  const { enabled, events, status, fetchedAt, retry } = useHolidayEvents();
  const [day, setDay] = useState(() => params.day && HOLIDAY_DAYS.includes(params.day)
    ? params.day : holidayDay(new Date()));
  const [calendar, setCalendar] = useState(params.view !== "list");
  const [kind, setKind] = useState<HolidayEvent["kind"] | null>(null);
  const [priceFilter, setPriceFilter] = useState<"free" | "small" | null>(null);
  const [area, setArea] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const filterCount = Number(kind !== null) + Number(priceFilter !== null) + Number(area !== null);
  const areas = [...new Set(events.map((event) => (event.commune ?? event.places.neighborhood)).filter((value): value is string => Boolean(value)))].sort();
  const sessions = events.map(event => !event.program && event.ends_at && eventDays({ ...event, source: "holiday" }).length === 1
    ? { ...event, ends_at: event.starts_at } : event);
  const matching = sessions.filter((event) => {
    const price = entryPrice(event);
    return (kind === null || event.kind === kind) &&
      (priceFilter !== "free" || event.adult_xof === 0) &&
      (priceFilter !== "small" || (price !== null && price < MID_BUDGET_START)) &&
      (area === null || (event.commune ?? event.places.neighborhood) === area);
  });
  const visible = matching.filter(event => !calendar || eventSpansDay(event, day));
  const loading = status === "loading" || status === "idle";
  const failed = status === "unavailable";
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface.base }}>
      <View style={{ backgroundColor: print.forest, paddingHorizontal: spacing.base, paddingVertical: spacing.sm, gap: spacing.sm }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
          <HolidayButton dark onPress={() => router.canGoBack() ? router.back() : router.replace("/(tabs)" as never)}>
            {t("holidays.back")}
          </HolidayButton>
          <Text accessibilityRole="header" style={{ ...typography.preset.h2, color: colors.text.inverse, flex: 1 }}>{t("holidays.title")}</Text>
        </View>
        {enabled && calendar ? <HolidayPeriods day={day} onDay={setDay} dark /> : null}
      </View>
      <FlatList
        data={enabled ? visible : []}
        keyExtractor={(event) => event.id}
        initialNumToRender={5}
        refreshing={status === "loading" && events.length > 0}
        onRefresh={enabled ? retry : undefined}
        contentContainerStyle={{ padding: spacing.base, gap: spacing.sm }}
        renderItem={({ item }) => (
          <HolidayEventCard showAction={showEventAction} event={item} agenda height={144} day={calendar ? day : undefined} onOpen={() =>
            router.push({ pathname: "/fetes/[id]", params: { id: item.id, ...(calendar ? { day } : {}) } } as never)
          } />
        )}
        ListHeaderComponent={<View style={{ gap: spacing.sm, paddingBottom: spacing.xs }}>
        <View style={{ flexDirection: "row", gap: spacing.xs }}>
          <Action icon="calendar" primary label={t("vacancesPlus.title")}
            onPress={() => router.push({ pathname: "/vacances", params: { day } } as never)} />
          <Action icon="badges" label={t("vacancesPlus.festive")}
            onPress={() => router.push({ pathname: "/vacances", params: { tab: "badges" } } as never)} />
        </View>
        {enabled ? <>
          {calendar ? <HolidayDayPicker day={day} events={matching} onDay={setDay} /> : null}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            <HolidayButton selected={calendar} onPress={() => setCalendar(true)}>{t("holidays.calendar")}</HolidayButton>
            <HolidayButton selected={!calendar} onPress={() => setCalendar(false)}>{t("holidays.list")}</HolidayButton>
            <HolidayButton selected={showFilters} onPress={() => setShowFilters(value => !value)}>
              {filterCount ? t("holidays.filters_active", { count: filterCount }) : t("holidays.filters")}
            </HolidayButton>
          </View>
          {showFilters ? <MotionView preset="fade" style={{ gap: spacing.sm }}>
            {filterCount ? <Action plain label={t("vacancesPlus.clearFilters")} onPress={() => {
              setArea(null); setKind(null); setPriceFilter(null);
            }} /> : null}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            <HolidayButton selected={priceFilter === "free"} onPress={() => setPriceFilter((value) => value === "free" ? null : "free")}>{t("holidays.free")}</HolidayButton>
            <HolidayButton selected={priceFilter === "small"} onPress={() => setPriceFilter((value) => value === "small" ? null : "small")}>
              {t("holidays.small_prices", { price: formatXofAmount(MID_BUDGET_START) })}
            </HolidayButton>
            </View>
            {events.length > 0 ? <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
                {HOLIDAY_KINDS.map((item) => (
                  <HolidayButton key={item} selected={kind === item} onPress={() => setKind(kind === item ? null : item)}>
                    {t(`holidays.kind.${item}`)}
                  </HolidayButton>
                ))}
              </ScrollView>
              {areas.length > 0 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
                  {areas.map((item) => (
                    <HolidayButton key={item} selected={area === item} onPress={() => setArea(area === item ? null : item)}>{item}</HolidayButton>
                  ))}
                </ScrollView>
              ) : null}
            </> : null}
          </MotionView> : null}
          {status === "offline" ? (
            <Text accessibilityLiveRegion="polite" style={{ ...typography.preset.small, color: colors.text.secondary }}>{fetchedAt ? t("holidays.offline_since", { date: holidayTimeLabel(new Date(fetchedAt).toISOString()) }) : t("holidays.offline")}</Text>
          ) : null}
          {!calendar && visible.length > 0 ? <Text accessibilityRole="header"
            style={{ ...typography.preset.h3, color: print.forest }}>
            {t("holidays.event_count", { count: visible.length })}
          </Text> : null}
          {visible.length === 0 ? (
            <Text accessibilityLiveRegion="polite" style={{ ...typography.preset.body, color: colors.text.secondary }}>
              {t(loading ? "holidays.loading" : failed ? "holidays.unavailable" : "holidays.empty")}
            </Text>
          ) : null}
          {failed ? <HolidayButton onPress={retry}>{t("holidays.retry")}</HolidayButton> : null}
          {!failed && !loading && !visible.length && calendar && matching.length ?
            <Action label={t("vacancesPlus.showAvailable")} onPress={() => setCalendar(false)} /> : null}
        </> : (
          <Text style={{ ...typography.preset.body, color: colors.text.secondary }}>{t("holidays.out_of_season")}</Text>
        )}
        </View>}
      />
    </SafeAreaView>
  );
}
