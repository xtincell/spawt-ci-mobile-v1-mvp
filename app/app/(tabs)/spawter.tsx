// La patte choisit un lieu. Seule la confirmation de consommation dans
// /degustation peut créer la visite. La proximité aide à chercher, sans preuve locale.
import { MotionPressable } from "../../src/motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  FlatList,
  Image,
  Linking,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import * as Location from "expo-location";

import { useTheme } from "../../src/theme/ThemeProvider";
import { BudgetTag } from "../../src/components/BudgetBills";
import { DataLoadNotice } from "../../src/components/DataLoadNotice";
import { SearchBar } from "../../src/components/SearchBar";
import { Chip } from "../../src/components/primitives/Chip";
import { Ico } from "../../src/components/primitives/Ico";
import { formatDistance, listNearbyPlaces, type NearbyPlace } from "../../src/lib/nearby-places";
import { usePlaces } from "../../src/lib/use-places";
import { EMPTY_FILTERS, searchPlaces } from "../../src/lib/search";
import type { PlaceWithAdn } from "../../src/lib/data-source";
import { useSpawterStore } from "../../src/store/spawter-store";
import { useFlag } from "../../src/store/feature-flags";
import { track } from "../../src/lib/analytics";

type Position =
  | { kind: "loading" | "denied" | "no_fix" }
  | { kind: "ready"; lat: number; lng: number };

type Choice = { place: PlaceWithAdn; nearby?: NearbyPlace };

async function locate(): Promise<Position> {
  try {
    const current = await Location.getForegroundPermissionsAsync();
    const permission = current.status === "undetermined"
      ? await Location.requestForegroundPermissionsAsync()
      : current;
    if (permission.status !== "granted") return { kind: "denied" };
  } catch {
    return { kind: "denied" };
  }
  try {
    const { coords } = await Location.getCurrentPositionAsync({});
    return { kind: "ready", lat: coords.latitude, lng: coords.longitude };
  } catch {
    return { kind: "no_fix" };
  }
}

export default function SpawterTabScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const spawter = useSpawterStore((s) => s.spawter);
  const suggestionsEnabled = useFlag("suggestions-lieux");
  const { places, loading, failed, reload } = usePlaces();
  const [query, setQuery] = useState("");
  const [position, setPosition] = useState<Position>({ kind: "loading" });
  const navigating = useRef(false);
  const fromSettings = useRef(false);
  const tracked = useRef(false);

  // L'onglet reste monté entre deux visites. Reprendre la position au retour
  // des réglages, sans redemander une permission déjà refusée.
  useFocusEffect(useCallback(() => {
    navigating.current = false;
    tracked.current = false;
    let generation = 0;
    function refresh() {
      const run = ++generation;
      setPosition({ kind: "loading" });
      void locate().then(next => {
        if (run === generation) setPosition(next);
      });
    }
    refresh();
    const subscription = AppState.addEventListener("change", status => {
      if (status === "active" && fromSettings.current) {
        fromSettings.current = false;
        refresh();
      }
    });
    return () => { generation++; subscription.remove(); };
  }, []));

  const nearby = useMemo(() => position.kind === "ready"
    ? listNearbyPlaces(places, position.lat, position.lng) : [], [places, position]);
  const searching = query.trim().length > 0;
  const choices = useMemo<Choice[]>(() => {
    if (!searching && nearby.length) return nearby.map(item => ({ place: item.place, nearby: item }));
    // La saisie ne dépend ni du rayon de 2 km, ni de la disponibilité du GPS.
    const published = places.filter(place => place.is_published);
    const visible = searching
      ? searchPlaces(published, query, EMPTY_FILTERS, { spawter_lat: null, spawter_lng: null })
      : published.sort((a, b) => a.name.localeCompare(b.name));
    return visible.map(place => ({ place }));
  }, [places, nearby, query, searching]);

  useEffect(() => {
    if (tracked.current || loading || failed || position.kind === "loading") return;
    tracked.current = true;
    track({
      name: "nearby_screen_opened",
      properties: { count_in_radius: nearby.length, has_geoloc_perm: position.kind !== "denied" },
    });
  }, [loading, failed, position, nearby.length]);

  const choose = ({ place, nearby: item }: Choice) => {
    if (!spawter) {
      Alert.alert(t("place.spawter_required_title"), t("place.spawter_required_body"), [
        { text: t("common.cancel"), style: "cancel" },
        { text: t("place.spawter_required_cta"), onPress: () => router.replace("/") },
      ]);
      return;
    }
    if (navigating.current) return;
    navigating.current = true;
    if (item) {
      track({ name: "nearby_spawt_tapped", properties: {
        place_id: place.id,
        distance_m: Math.round(item.distance_km * 1000),
        is_within_range: item.is_within_spawt_range,
      } });
    }
    router.push({ pathname: "/degustation", params: { placeId: place.id, placeName: place.name } });
  };

  const info = { ...theme.typography.preset.body, color: theme.colors.text.secondary };
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.surface.base }}
      edges={["top", "bottom"]}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: theme.spacing.lg,
          paddingVertical: theme.spacing.md,
          borderBottomWidth: 1,
          borderBottomColor: theme.colors.border.subtle,
        }}
      >
        <Text
          style={{
            ...theme.typography.preset.h3,
            color: theme.colors.text.primary,
          }}
          accessibilityRole="header"
        >
          {t("nav.fab")}
        </Text>
        <MotionPressable
          accessibilityRole="button"
          accessibilityLabel={t("fab.nearby_close_label")}
          onPress={() => router.back()}
          hitSlop={12}
          testID="spawter-tab-close"
        >
          <Ico name="close" size={24} color={theme.colors.text.primary} />
        </MotionPressable>
      </View>

      <View style={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.md }}>
        <SearchBar value={query} onChange={setQuery} placeholder={t("crew.picker_search_placeholder")} />
      </View>
      <DataLoadNotice loading={loading} failed={failed} onRetry={() => void reload()} />
      {!loading && !failed ? (
        <FlatList<Choice>
          data={choices}
          keyExtractor={({ place }) => place.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing.lg, gap: theme.spacing.md }}
          ListHeaderComponent={searching ? null : (
            <View style={{ gap: theme.spacing.sm }}>
              {position.kind === "loading" ? (
                <View style={{ flexDirection: "row", gap: theme.spacing.sm }} testID="spawter-tab-loading">
                  <ActivityIndicator color={theme.colors.brand.primary} />
                  <Text style={info}>{t("fab.nearby_loading")}</Text>
                </View>
              ) : position.kind === "denied" ? (
                <View testID="spawter-tab-perm-required">
                  <Text style={info}>{t("fab.nearby_perm_required")}</Text>
                  <MotionPressable
                    accessibilityRole="button"
                    testID="spawter-tab-open-settings"
                    onPress={() => {
                      fromSettings.current = true;
                      void Linking.openSettings().catch(() => { fromSettings.current = false; });
                    }}
                    style={{ minHeight: 44, alignSelf: "flex-start", justifyContent: "center" }}
                  >
                    <Text style={{ ...info, color: theme.colors.brand.primary, textDecorationLine: "underline" }}>
                      {t("fab.nearby_perm_open_settings")}
                    </Text>
                  </MotionPressable>
                </View>
              ) : position.kind === "no_fix" ? (
                <Text testID="spawter-tab-no-fix" style={info}>{t("fab.nearby_no_fix")}</Text>
              ) : nearby.length === 0 ? (
                <Text testID="spawter-tab-empty" style={info}>{t("fab.nearby_empty")}</Text>
              ) : (
                <Text style={info}>{t("fab.nearby_title")}</Text>
              )}
            </View>
          )}
          ListEmptyComponent={
            <Text style={info} accessibilityLiveRegion="polite">
              {t(searching ? "crew.picker_empty" : "common.catalogue_unavailable")}
            </Text>
          }
          renderItem={({ item }) => (
            <PlaceChoiceCard place={item.place} distance={item.nearby?.distance_km} onSpawt={() => choose(item)} />
          )}
          ListFooterComponent={suggestionsEnabled ? (
            <MotionPressable
              onPress={() => router.push("/suggest-place" as never)}
              accessibilityRole="button"
              testID="spawter-tab-suggest-cta"
              style={{ paddingVertical: theme.spacing.base, paddingHorizontal: theme.spacing.lg }}
            >
              <Text style={{ ...info, color: theme.colors.brand.primary, textAlign: "center", textDecorationLine: "underline" }}>
                {t("fab.nearby_suggest_cta")}
              </Text>
            </MotionPressable>
          ) : null}
        />
      ) : null}
    </SafeAreaView>
  );
}

function PlaceChoiceCard({ place, distance, onSpawt }: {
  place: PlaceWithAdn;
  distance: number | undefined;
  onSpawt: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const firstCuisine = place.cuisine[0] ?? null;
  const cuisineLabel = firstCuisine
    ? t(`cuisine.${firstCuisine}`, { defaultValue: firstCuisine })
    : null;

  return (
    <View
      testID={`spawter-tab-card-${place.id}`}
      style={{
        flexDirection: "row",
        backgroundColor: theme.colors.surface.raised,
        borderRadius: theme.radius.md,
        padding: theme.spacing.md,
        gap: theme.spacing.md,
        borderWidth: 1,
        borderColor: theme.colors.border.subtle,
      }}
    >
      {place.cover_photo_url ? (
        <Image
          source={{ uri: place.cover_photo_url }}
          style={{
            width: 50,
            height: 50,
            borderRadius: theme.radius.sm,
            backgroundColor: theme.colors.surface.subtle,
          }}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <View
          style={{
            width: 50,
            height: 50,
            borderRadius: theme.radius.sm,
            backgroundColor: theme.colors.surface.subtle,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ico name="pin" size={24} color={theme.colors.text.tertiary} />
        </View>
      )}

      <View style={{ flex: 1, gap: theme.spacing.xs }}>
        <Text
          style={{
            ...theme.typography.preset.h3,
            color: theme.colors.text.primary,
          }}
          numberOfLines={2}
        >
          {place.name}
        </Text>

        <Text
          style={{
            ...theme.typography.preset.small,
            color: theme.colors.text.secondary,
          }}
          testID={`spawter-tab-location-${place.id}`}
        >
          {[distance != null ? formatDistance(distance) : null, place.location.neighborhood, place.location.descriptive_address].filter(Boolean).join(" · ")}
        </Text>

        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: theme.spacing.xs,
            marginTop: theme.spacing.xs,
          }}
        >
          {cuisineLabel ? (
            <Chip label={cuisineLabel} variant="outline" />
          ) : null}
          <BudgetTag price={place.price} />
        </View>

        <MotionPressable
          accessibilityRole="button"
          accessibilityLabel={`${t("fab.nearby_cta_spawt")} · ${place.name}, ${place.location.neighborhood}`}
          testID={`spawter-tab-cta-${place.id}`}
          onPress={onSpawt}
          style={{
            minHeight: 44,
            marginTop: theme.spacing.sm,
            paddingHorizontal: theme.spacing.md,
            paddingVertical: theme.spacing.sm,
            backgroundColor: theme.colors.brand.accent,
            borderRadius: theme.radius.sm,
            alignSelf: "flex-start",
          }}
        >
          <Text
            style={{
              ...theme.typography.preset.body,
              fontFamily: theme.typography.family.body,
              fontWeight: theme.typography.weight.bold,
              color: theme.colors.text.inverse,
            }}
          >
            {t("fab.nearby_cta_spawt")}
          </Text>
        </MotionPressable>
      </View>
    </View>
  );
}
