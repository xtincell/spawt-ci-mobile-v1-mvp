import { useState } from "react";
import { Alert, Linking, Pressable, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as Crypto from "expo-crypto";
import { HolidayButton, HolidayEventPhoto, holidayDateLabel, holidayTimeLabel, useHolidayPrice } from "../../src/components/HolidayCalendar";
import { Button } from "../../src/components/primitives/Button";
import { PlaceReviews } from "../../src/components/PlaceReviews";
import { availableHolidayDays, holidayDay, HOLIDAY_YEAR } from "../../src/lib/holiday-season";
import { useHolidayEvents } from "../../src/store/holiday-events-store";
import { useOutings } from "../../src/store/outings-store";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function HolidayEventScreen() {
  const { id, day } = useLocalSearchParams<{ id: string; day?: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const { colors, radius, spacing, typography } = useTheme();
  const { enabled, events, status, fetchedAt, retry } = useHolidayEvents();
  const { snapshot, perform, pending } = useOutings();
  const [saving, setSaving] = useState(false);
  const [selection, setSelection] = useState<{ id: string; day: string }>();
  const event = events.find((item) => item.id === id);
  const price = useHolidayPrice(event);
  const list = snapshot.lists.find((item) => item.holiday_season === HOLIDAY_YEAR);
  const saved = snapshot.items.find((item) => item.list_id === list?.id && item.event_id === id);
  const savedDay = saved?.event_selected_on ?? (saved?.event_starts_at ? holidayDay(saved.event_starts_at) : null);
  const days = event ? availableHolidayDays(event) : [];
  const selectedDay = [selection?.id === id ? selection?.day : undefined, day, savedDay]
    .find((value): value is string => !!value && days.includes(value)) ?? days[0];
  const canSave = !!selectedDay && (event?.status === "confirmed" || event?.status === "tentative");
  const changeDay = !!saved && canSave && selectedDay !== savedDay;
  const phone = event?.phone?.replace(/[^\d+]/g, "");
  const caption = { ...typography.preset.small, color: colors.text.secondary };
  const body = { ...typography.preset.body, color: colors.text.primary };
  const title = { ...typography.preset.h3, color: colors.text.primary };
  const lookup = event ? [event.places.name, event.places.neighborhood, event.places.city].filter(Boolean).join(", ") : "";
  const back = () => router.canGoBack() ? router.back() : router.replace("/fetes" as never);

  async function openLink(url: string) {
    try { await Linking.openURL(url); }
    catch { Alert.alert(t("holidays.link_failed")); }
  }

  async function toggleSaved() {
    if (!event || saving || (!saved && !canSave)) return;
    const removing = !!saved && !changeDay;
    setSaving(true);
    try {
      await perform(removing ? "holiday_remove" : "holiday_save", {
        list_id: list?.id ?? Crypto.randomUUID(),
        event_id: event.id,
        holiday_season: HOLIDAY_YEAR,
        title: t("holidays.saved_list", { year: HOLIDAY_YEAR }),
        event_title: event.title,
        event_starts_at: event.starts_at,
        event_selected_on: selectedDay,
        event_place_id: event.place_id,
        event_image_url: event.image_url,
      });
    } catch {
      Alert.alert(t("outings.failed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface.base }}>
      <ScrollView contentContainerStyle={{ paddingBottom: spacing.base }}>
        {enabled && event ? (
          <>
            <HolidayEventPhoto event={event} full day={selectedDay} height={308}
              header={<HolidayButton dark onPress={back}>{t("holidays.back")}</HolidayButton>} />
            <View style={{ padding: spacing.base, gap: spacing.base }}>
              <View style={{ gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.subtle }}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: spacing.xs }}>
                  <Text style={title}>{price}</Text>
                  <Text style={{ ...typography.preset.caption, color: colors.brand.deep }}>
                    {t("holidays.verified", { date: holidayDateLabel(event.verified_at) })}
                  </Text>
                </View>
                {event.source.startsWith("https://") ? (
                  <Pressable accessibilityRole="link" onPress={() => void openLink(event.source)}
                    style={{ alignSelf: "flex-start", justifyContent: "center", minHeight: 44 }}>
                    <Text style={{ ...caption, color: colors.brand.deep, textDecorationLine: "underline" }}>{t("holidays.open_source")}</Text>
                  </Pressable>
                ) : <Text style={caption}>{event.source}</Text>}
                {event.child_xof != null ? <Text style={caption}>{t("holidays.child_price", { price: event.child_xof.toLocaleString("fr-CI") })}</Text> : null}
              </View>
              {status === "offline" ? (
                <Text style={caption}>{fetchedAt ? t("holidays.offline_since", { date: holidayTimeLabel(new Date(fetchedAt).toISOString()) }) : t("holidays.offline")}</Text>
              ) : null}
              {canSave && days.length > 1 ? (
                <View style={{ gap: spacing.xs }}>
                  <Text accessibilityRole="header" style={caption}>{t("holidays.choose_day")}</Text>
                  <ScrollView horizontal contentContainerStyle={{ gap: spacing.xs }}>
                    {days.map(value => (
                      <HolidayButton key={value} selected={selectedDay === value}
                        onPress={() => setSelection({ id: event.id, day: value })}>
                        {holidayDateLabel(value)}
                      </HolidayButton>
                    ))}
                  </ScrollView>
                </View>
              ) : null}
              {savedDay && saved && (changeDay || !days.includes(savedDay)) ? (
                <Text style={caption}>{t("holidays.saved_on", { day: holidayDateLabel(savedDay) })}</Text>
              ) : null}
              {saved && pending > 0 ? <Text style={caption}>{t("outings.pending")}</Text> : null}
              {saved ? (
                <HolidayButton onPress={() => router.push({ pathname: "/saved", params: { list: list?.id } } as never)}>
                  {t("holidays.open_saved")}
                </HolidayButton>
              ) : null}
              {event.description ? <Text style={body}>{event.description}</Text> : null}
              {event.includes?.length ? (
                <View style={{ gap: spacing.xs }}>
                  <Text accessibilityRole="header" style={title}>{t("holidays.includes")}</Text>
                  {event.includes.map((item, index) => <Text key={index} style={body}>{item}</Text>)}
                </View>
              ) : null}
              <Text accessibilityRole="header" style={title}>{t("holidays.in_practice")}</Text>
              {event.ends_at ? <Text style={caption}>{t("holidays.until", { end: holidayTimeLabel(event.ends_at) })}</Text> : null}
              <View style={{ flexDirection: "row", gap: spacing.xs, flexWrap: "wrap" }}>
                {phone && /^\+?\d{6,15}$/.test(phone) ? (
                  <HolidayButton onPress={() => void openLink(`tel:${phone}`)}>{t("holidays.call")}</HolidayButton>
                ) : null}
                {event.status === "confirmed" || event.status === "tentative" ? (
                  <HolidayButton onPress={() => void openLink(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(lookup)}`)}>
                    {t("holidays.directions")}
                  </HolidayButton>
                ) : null}
                {event.booking_url && event.status === "confirmed" && status === "ready" ? (
                  <HolidayButton onPress={() => void openLink(event.booking_url!)}>{t("holidays.book")}</HolidayButton>
                ) : null}
                <HolidayButton onPress={() => router.push({ pathname: "/place/[id]", params: { id: event.place_id } } as never)}>
                  {t("holidays.place")}
                </HolidayButton>
              </View>
              <PlaceReviews placeId={event.place_id} limit={2} compact onSeeAll={() =>
                router.push({ pathname: "/place/[id]/reviews", params: { id: event.place_id } } as never)
              } />
            </View>
          </>
        ) : (
          <View style={{ padding: spacing.base, gap: spacing.sm }}>
            <View style={{ alignSelf: "flex-start" }}><HolidayButton onPress={back}>{t("holidays.back")}</HolidayButton></View>
            <Text accessibilityLiveRegion="polite" style={caption}>
              {t(!enabled ? "holidays.out_of_season"
                : status === "loading" || status === "idle" ? "holidays.loading" : "holidays.event_unavailable")}
            </Text>
            {enabled && status === "unavailable" ? <HolidayButton onPress={retry}>{t("holidays.retry")}</HolidayButton> : null}
          </View>
        )}
      </ScrollView>
      {enabled && event && (canSave || saved) ? (
        <View style={{ paddingHorizontal: spacing.base, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border.subtle }}>
          <Button disabled={saving} onPress={() => void toggleSaved()}
            label={t(saving ? "holidays.saving" : changeDay ? "holidays.change_day" : saved ? "holidays.saved_action" : "holidays.save")} />
        </View>
      ) : null}
    </SafeAreaView>
  );
}
