import { useState } from "react";
import { Alert, Image, Linking, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as Crypto from "expo-crypto";
import { HolidayButton, HolidayEventInfo, holidayDateLabel, holidayTimeLabel } from "../../src/components/HolidayCalendar";
import { PlaceReviews } from "../../src/components/PlaceReviews";
import { HOLIDAY_YEAR } from "../../src/lib/holiday-season";
import { useHolidayEvents } from "../../src/store/holiday-events-store";
import { useOutings } from "../../src/store/outings-store";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function HolidayEventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const { colors, spacing, typography } = useTheme();
  const { enabled, events, status, retry } = useHolidayEvents();
  const { snapshot, perform } = useOutings();
  const [saving, setSaving] = useState(false);
  const event = events.find((item) => item.id === id);
  const list = snapshot.lists.find((item) => item.holiday_season === HOLIDAY_YEAR);
  const saved = snapshot.items.some((item) => item.list_id === list?.id && item.event_id === id);
  const phone = event?.phone?.replace(/[^\d+]/g, "");
  const caption = { ...typography.preset.small, color: colors.text.secondary };
  const body = { ...typography.preset.body, color: colors.text.primary };
  const title = { ...typography.preset.h3, color: colors.text.primary };
  const lookup = event ? [event.places.name, event.places.neighborhood, event.places.city].filter(Boolean).join(", ") : "";

  async function openLink(url: string) {
    try { await Linking.openURL(url); }
    catch { Alert.alert(t("holidays.link_failed")); }
  }

  async function toggleSaved() {
    if (!event || saving) return;
    setSaving(true);
    try {
      await perform(saved ? "holiday_remove" : "holiday_save", {
        list_id: list?.id ?? Crypto.randomUUID(),
        event_id: event.id,
        holiday_season: HOLIDAY_YEAR,
        title: t("holidays.saved_list", { year: HOLIDAY_YEAR }),
        event_title: event.title,
        event_starts_at: event.starts_at,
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
      <ScrollView contentContainerStyle={{ gap: spacing.base, padding: spacing.lg }}>
        <View style={{ alignSelf: "flex-start" }}>
          <HolidayButton onPress={() => router.canGoBack() ? router.back() : router.replace("/fetes" as never)}>
            {t("holidays.back")}
          </HolidayButton>
        </View>
        {enabled && event ? (
          <>
            <Image source={{ uri: event.image_url }} style={{ width: "100%", height: 244, backgroundColor: colors.surface.subtle }} />
            <HolidayEventInfo event={event} full />
            {event.ends_at ? <Text style={caption}>{t("holidays.until", { end: holidayTimeLabel(event.ends_at) })}</Text> : null}
            <Text style={caption}>{t("holidays.verified", { date: holidayDateLabel(event.verified_at) })} · {event.source}</Text>
            {status === "offline" ? <Text style={caption}>{t("holidays.offline")}</Text> : null}
            {event.status !== "cancelled" || saved ? (
              <HolidayButton primary onPress={() => void toggleSaved()}>
                {t(saving ? "holidays.saving" : saved ? "holidays.saved_action" : "holidays.save")}
              </HolidayButton>
            ) : null}
            {saved ? (
              <HolidayButton onPress={() => router.push({ pathname: "/saved", params: { list: list?.id } } as never)}>
                {t("holidays.open_saved")}
              </HolidayButton>
            ) : null}
            {event.description ? <Text style={body}>{event.description}</Text> : null}
            <PlaceReviews placeId={event.place_id} limit={2} compact onSeeAll={() =>
              router.push({ pathname: "/place/[id]/reviews", params: { id: event.place_id } } as never)
            } />
            {event.includes?.length ? (
              <View style={{ gap: spacing.xs }}>
                <Text accessibilityRole="header" style={title}>{t("holidays.includes")}</Text>
                {event.includes.map((item, index) => <Text key={index} style={body}>{item}</Text>)}
              </View>
            ) : null}
            {event.child_xof != null ? <Text style={caption}>{t("holidays.child_price", { price: event.child_xof.toLocaleString("fr-CI") })}</Text> : null}
            <View style={{ flexDirection: "row", gap: spacing.xs, flexWrap: "wrap" }}>
              {phone && /^\+?\d{6,15}$/.test(phone) ? (
                <HolidayButton onPress={() => void openLink(`tel:${phone}`)}>{t("holidays.call")}</HolidayButton>
              ) : null}
              <HolidayButton onPress={() => void openLink(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(lookup)}`)}>
                {t("holidays.directions")}
              </HolidayButton>
              {event.booking_url && event.status === "confirmed" ? (
                <HolidayButton onPress={() => void openLink(event.booking_url!)}>{t("holidays.book")}</HolidayButton>
              ) : null}
              <HolidayButton onPress={() => router.push({ pathname: "/place/[id]", params: { id: event.place_id } } as never)}>
                {t("holidays.place")}
              </HolidayButton>
            </View>
          </>
        ) : (
          <>
            <Text accessibilityLiveRegion="polite" style={caption}>
              {t(!enabled ? "holidays.out_of_season"
                : status === "loading" || status === "idle" ? "holidays.loading" : "holidays.event_unavailable")}
            </Text>
            {enabled && status === "unavailable" ? <HolidayButton onPress={retry}>{t("holidays.retry")}</HolidayButton> : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
