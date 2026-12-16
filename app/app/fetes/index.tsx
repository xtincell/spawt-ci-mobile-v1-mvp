import { useState } from "react";
import { FlatList, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { HolidayButton, HolidayDayPicker, HolidayEventCard, holidayTimeLabel } from "../../src/components/HolidayCalendar";
import { entryPrice, eventSpansDay, HOLIDAY_DAYS, HOLIDAY_KINDS, holidayDay, type HolidayEvent } from "../../src/lib/holiday-season";
import { useHolidayEvents } from "../../src/store/holiday-events-store";
import { formatXofAmount, MID_BUDGET_START } from "../../src/lib/format-price";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function HolidayAgendaScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ day?: string }>();
  const { t } = useTranslation();
  const { colors, spacing, typography } = useTheme();
  const { enabled, events, status, fetchedAt, retry } = useHolidayEvents();
  const [day, setDay] = useState(() => params.day && HOLIDAY_DAYS.includes(params.day)
    ? params.day : holidayDay(new Date()));
  const [calendar, setCalendar] = useState(true);
  const [kind, setKind] = useState<HolidayEvent["kind"] | null>(null);
  const [priceFilter, setPriceFilter] = useState<"free" | "small" | null>(null);
  const [area, setArea] = useState<string | null>(null);
  const areas = [...new Set(events.map((event) => (event.commune ?? event.places.neighborhood)).filter((value): value is string => Boolean(value)))].sort();
  const visible = events.filter((event) => {
    const price = entryPrice(event);
    return (!calendar || eventSpansDay(event, day)) &&
      (kind === null || event.kind === kind) &&
      (priceFilter !== "free" || event.adult_xof === 0) &&
      (priceFilter !== "small" || (price !== null && price < MID_BUDGET_START)) &&
      (area === null || (event.commune ?? event.places.neighborhood) === area);
  });
  const loading = status === "loading" || status === "idle";
  const failed = status === "unavailable";
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface.base }}>
      <FlatList
        data={enabled ? visible : []}
        keyExtractor={(event) => event.id}
        initialNumToRender={5}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.base }}
        renderItem={({ item }) => (
          <HolidayEventCard event={item} day={calendar ? day : undefined} onOpen={() =>
            router.push({ pathname: "/fetes/[id]", params: { id: item.id, ...(calendar ? { day } : {}) } } as never)
          } />
        )}
        ListHeaderComponent={<View style={{ gap: spacing.base }}>
        <View style={{ alignSelf: "flex-start" }}>
          <HolidayButton onPress={() => router.canGoBack() ? router.back() : router.replace("/(tabs)" as never)}>
            {t("holidays.back")}
          </HolidayButton>
        </View>
        <Text accessibilityRole="header" style={{ ...typography.preset.h1, color: colors.text.primary }}>{t("holidays.title")}</Text>
        {enabled ? <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            <HolidayButton selected={calendar} onPress={() => setCalendar(true)}>{t("holidays.calendar")}</HolidayButton>
            <HolidayButton selected={!calendar} onPress={() => setCalendar(false)}>{t("holidays.list")}</HolidayButton>
            <HolidayButton selected={priceFilter === "free"} onPress={() => setPriceFilter((value) => value === "free" ? null : "free")}>{t("holidays.free")}</HolidayButton>
            <HolidayButton selected={priceFilter === "small"} onPress={() => setPriceFilter((value) => value === "small" ? null : "small")}>
              {t("holidays.small_prices", { price: formatXofAmount(MID_BUDGET_START) })}
            </HolidayButton>
          </View>
          {calendar ? <HolidayDayPicker day={day} events={events} onDay={setDay} /> : null}
          {events.length > 0 ? (
            <>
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
            </>
          ) : null}
          {status === "offline" ? (
            <Text accessibilityLiveRegion="polite" style={{ ...typography.preset.small, color: colors.text.secondary }}>{fetchedAt ? t("holidays.offline_since", { date: holidayTimeLabel(new Date(fetchedAt).toISOString()) }) : t("holidays.offline")}</Text>
          ) : null}
          {visible.length === 0 ? (
            <Text accessibilityLiveRegion="polite" style={{ ...typography.preset.body, color: colors.text.secondary }}>
              {t(loading ? "holidays.loading" : failed ? "holidays.unavailable" : "holidays.empty")}
            </Text>
          ) : null}
          {failed ? <HolidayButton onPress={retry}>{t("holidays.retry")}</HolidayButton> : null}
        </> : (
          <Text style={{ ...typography.preset.body, color: colors.text.secondary }}>{t("holidays.out_of_season")}</Text>
        )}
        </View>}
      />
    </SafeAreaView>
  );
}
