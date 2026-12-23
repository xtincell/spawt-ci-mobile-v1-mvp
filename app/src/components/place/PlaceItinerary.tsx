import { requireOptionalNativeModule } from "expo";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, AppState, BackHandler, Image, Linking, Platform, StyleSheet, Text, View } from "react-native";
import { MotionPressable } from "../../motion";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import type { Feature, FeatureCollection, LineString, Point } from "geojson";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "../primitives/Ico";
import { FicheIco } from "./FicheIco";
import { FicheButton } from "./FicheButton";
import { getPlace, type PlaceWithAdn } from "../../lib/data-source";
import { peekPlace } from "../../lib/place-preview";
import { placeDisplayName } from "../../lib/place-name";
import { isMapCoordinate } from "../../lib/place-discovery";
import { haversineKm } from "../../lib/matching";
import { travelEstimate } from "../../lib/travel-estimate";
import { useSpawterPosition, type SpawterPosition } from "../../lib/use-spawter-position";
import { boundsOf, directionsUrl, yangoUrls, type LatLng, type RouteLine } from "../../lib/fiche-fraiche";
import { fetchRoute } from "../../lib/place-freshness";

/*
 * « Itinéraire » (bêta 1, drapeau beta-fiche-fraiche) : l'onglet Carte en mode itinéraire, ouvert depuis
 * « Le lieu » de la fiche (maquette carte-itineraire, 09/12/2026). Ta position et le lieu, cadrés ; un
 * tracé seulement s'il vient du service d'itinéraire ; une feuille avec la durée de la fiche, « Démarrer
 * le trajet » (l'app de cartes du téléphone) et « Y aller en Yango ». Retour = la fiche.
 */

const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
type MapLibreModule = typeof import("@maplibre/maplibre-react-native");
type Kind = "moi" | "lieu";

/** Même règle que la Carte : la surface GPU n'existe que pour l'écran visible, au premier plan. */
function useVisible(): boolean {
  const [focused, setFocused] = useState(false);
  const [foreground, setForeground] = useState(() => !AppState.currentState || AppState.currentState === "active");
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setForeground(state === "active"));
    return () => subscription.remove();
  }, []);
  return focused && foreground;
}

function useMapLibre(visible: boolean): { library: MapLibreModule | null; failed: boolean } {
  const [library, setLibrary] = useState<MapLibreModule | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!visible || library || failed) return;
    let cancelled = false;
    void (async () => {
      try {
        if (Platform.OS === "web") throw new Error("native_map_unavailable");
        if (Platform.OS === "android") {
          const capability = requireOptionalNativeModule<{ canRenderAsync(): Promise<boolean> }>("SpawtMapCapabilities");
          if (!(await capability?.canRenderAsync())) { if (!cancelled) setFailed(true); return; }
        }
        const mod = await import("@maplibre/maplibre-react-native");
        if (!cancelled) setLibrary(mod);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => { cancelled = true; };
  }, [visible, library, failed]);
  return { library, failed };
}

/** Le premier lien qui s'ouvre ; `false` si aucun. */
async function openFirst(urls: readonly string[]): Promise<boolean> {
  for (const url of urls) {
    try { await Linking.openURL(url); return true; } catch { /* lien suivant */ }
  }
  return false;
}

export function PlaceItinerary({ placeId }: { placeId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const { colors, spacing, radius, elevation, typography: { preset, size } } = useTheme();

  const [place, setPlace] = useState<PlaceWithAdn | null>(() => peekPlace(placeId));
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void getPlace(placeId).then((p) => { if (!cancelled && p) setPlace(p); else if (!cancelled && !peekPlace(placeId)) setFailed(true); })
      .catch(() => { if (!cancelled && !peekPlace(placeId)) setFailed(true); });
    return () => { cancelled = true; };
  }, [placeId]);

  const known = useSpawterPosition();
  const [shared, setShared] = useState<SpawterPosition | null>(null);
  const position = shared ?? known;
  const me: LatLng | null = position.source === "gps" && isMapCoordinate(position.lat, position.lng) ? { lat: position.lat, lng: position.lng } : null;
  const target: LatLng | null = place && isMapCoordinate(place.location.lat, place.location.lng) ? { lat: place.location.lat as number, lng: place.location.lng as number } : null;

  // Le tracé, seulement s'il vient du service d'itinéraire ; sinon les deux points, cadrés.
  const [route, setRoute] = useState<RouteLine | null>(null);
  useEffect(() => {
    setRoute(null);
    if (!me || !target) return;
    let cancelled = false;
    void fetchRoute(me, target).then((line) => { if (!cancelled) setRoute(line); });
    return () => { cancelled = true; };
  }, [me?.lat, me?.lng, target?.lat, target?.lng]);

  const goBack = useCallback(() => {
    // L'onglet Carte a été poussé au-dessus de la fiche : on retire la pile d'onglets, pas l'onglet.
    const stack = navigation.getParent();
    if (stack?.canGoBack()) stack.goBack();
    else router.replace({ pathname: "/place/[id]", params: { id: placeId } } as never);
  }, [navigation, router, placeId]);
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => { goBack(); return true; });
    return () => subscription.remove();
  }, [goBack]));

  const visible = useVisible();
  const map = useMapLibre(visible);
  const [styleFailed, setStyleFailed] = useState(false);
  const [fit, setFit] = useState(0);

  const sharePosition = async () => {
    try {
      const Location = await import("expo-location");
      let permission = await Location.getForegroundPermissionsAsync();
      if (permission.status !== "granted" && permission.canAskAgain) permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") { void Linking.openSettings(); return; }
      const fix = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setShared({ lat: fix.coords.latitude, lng: fix.coords.longitude, source: "gps" });
      setFit((n) => n + 1);
    } catch {
      Alert.alert(t("betaFiche.itinerary.position_failed"));
    }
  };

  const name = place ? placeDisplayName(place) : "";
  const estimate = me && target ? travelEstimate(haversineKm(me.lat, me.lng, target.lat, target.lng)) : null;
  const address = place ? [place.location.descriptive_address.trim(), place.location.neighborhood?.trim()].filter(Boolean).join(" · ") : "";

  const startTrip = () => {
    if (!target) return;
    void Linking.openURL(directionsUrl(target)).catch(() => Alert.alert(t("place.link_failed")));
  };
  const yango = () => {
    if (!target) return;
    void openFirst(yangoUrls(target, me, Platform.OS)).then((opened) => { if (!opened) Alert.alert(t("place.link_failed")); });
  };

  return (
    <SafeAreaView edges={["top"]} testID="fiche-itineraire-ecran" style={{ flex: 1, backgroundColor: colors.surface.base }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.base, paddingVertical: spacing.sm }}>
        <MotionPressable testID="itineraire-retour" accessibilityRole="button" accessibilityLabel={t("betaFiche.itinerary.back", { name })} onPress={goBack}
          style={({ pressed }) => ({ width: 48, height: 48, borderRadius: radius.full, alignItems: "center", justifyContent: "center", borderWidth: 1,
            borderColor: colors.border.subtle, backgroundColor: colors.surface.raised, opacity: pressed ? 0.82 : 1 })}>
          <Ico name="arrow-left" size={24} color={colors.text.primary} />
        </MotionPressable>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text accessibilityRole="header" style={{ ...preset.h1, color: colors.text.primary }}>{t("betaFiche.itinerary.title")}</Text>
          {name ? <Text numberOfLines={1} style={{ ...preset.body, color: colors.text.secondary }}>
            {t(me ? "betaFiche.itinerary.to_from" : "betaFiche.itinerary.to", { name })}
          </Text> : null}
        </View>
      </View>

      <View style={{ flex: 1, backgroundColor: colors.surface.subtle }}>
        {map.library && visible && target && !styleFailed ? (
          <ItineraryMap library={map.library} me={me} target={target} route={route} fit={fit} onStyleFailure={() => setStyleFailed(true)} />
        ) : visible && target && !map.failed && !styleFailed ? (
          <View style={styles.center}><ActivityIndicator accessibilityLabel={t("carte.loading")} color={colors.brand.accent} /></View>
        ) : (
          <View style={[styles.center, { padding: spacing.lg, gap: spacing.sm }]}>
            <Ico name="map" size={32} color={colors.brand.deep} />
            <Text style={{ ...preset.body, textAlign: "center", color: colors.text.secondary }}>
              {t(target || !place ? "betaFiche.itinerary.map_unavailable" : "betaFiche.itinerary.no_pin")}
            </Text>
          </View>
        )}
        {target ? (
          <MotionPressable testID="itineraire-recadrer" accessibilityRole="button"
            accessibilityLabel={t(me ? "betaFiche.itinerary.recenter" : "betaFiche.itinerary.share_position")}
            onPress={() => (me ? setFit((n) => n + 1) : void sharePosition())}
            style={({ pressed }) => ({ position: "absolute", right: spacing.base, bottom: spacing.lg + spacing.base, width: 48, height: 48,
              borderRadius: radius.full, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border.subtle,
              backgroundColor: colors.surface.raised, ...elevation.sm, opacity: pressed ? 0.82 : 1 })}>
            <FicheIco name="viseur" size={24} color={colors.text.primary} />
          </MotionPressable>
        ) : null}
      </View>

      {/* La feuille du bas : elle flotte sur la carte, seule ombre de l'écran. */}
      <View testID="itineraire-feuille" accessibilityLabel={name ? t("betaFiche.itinerary.sheet", { name }) : undefined}
        style={{ marginTop: -spacing.lg, borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card, backgroundColor: colors.surface.raised,
          paddingHorizontal: spacing.base, paddingTop: spacing.sm, paddingBottom: spacing.base, gap: spacing.md, ...elevation.md }}>
        <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: radius.full, backgroundColor: colors.border.hairline }} />
        {!place ? (
          failed ? <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("place.not_found")}</Text>
            : <ActivityIndicator accessibilityLabel={t("common.loading")} color={colors.brand.accent} />
        ) : <>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            {place.cover_photo_url ? (
              <Image accessible={false} source={{ uri: place.cover_photo_url }} resizeMode="cover" style={{ width: 72, height: 72, borderRadius: radius.md }} />
            ) : (
              <View style={{ width: 72, height: 72, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface.subtle }}>
                <Ico name="camera" size={24} color={colors.brand.deep} />
              </View>
            )}
            <View style={{ flex: 1, minWidth: 0, gap: spacing.xs }}>
              <Text numberOfLines={2} style={{ fontFamily: "Gotham-Bold", fontSize: size.base, lineHeight: 20, color: colors.text.primary }}>{name}</Text>
              {address ? <Text numberOfLines={2} style={{ ...preset.body, color: colors.text.secondary }}>{address}</Text> : null}
            </View>
          </View>

          {target && me && estimate ? (
            <View testID="itineraire-duree" style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
              <Ico name={estimate.mode === "walk" ? "walk" : estimate.mode === "drive" ? "car" : "compass"} size={24} color={colors.brand.deep} />
              <Text style={{ ...preset.body, flex: 1, color: colors.text.secondary }}>
                <Text style={{ fontFamily: "Gotham-Bold", color: colors.text.primary }}>
                  {estimate.mode === "direct" ? t("betaFiche.itinerary.km", { km: estimate.km.toLocaleString("fr-FR") }) : t("betaFiche.itinerary.minutes", { minutes: estimate.minutes })}
                </Text>
                {t(`betaFiche.itinerary.mode_${estimate.mode}`)}
              </Text>
            </View>
          ) : target ? (
            <View testID="itineraire-sans-position" style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md,
              borderRadius: radius.md, borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.paper }}>
              <Ico name="pin" size={24} color={colors.brand.deep} />
              <Text style={{ ...preset.body, flex: 1, color: colors.text.primary }}>{t("betaFiche.itinerary.no_position")}</Text>
              <FicheButton compact testID="itineraire-partager" label={t("betaFiche.itinerary.share_short")} icon={<FicheIco name="viseur" size={20} color={colors.brand.deep} />}
                accessibilityLabel={t("betaFiche.itinerary.share_position")} onPress={() => void sharePosition()} />
            </View>
          ) : null}

          {target ? <>
            <FicheButton filled testID="itineraire-demarrer" label={t("betaFiche.itinerary.start")}
              icon={<Ico name="send" size={20} color={colors.text.inverse} />} onPress={startTrip} />
            <FicheButton testID="itineraire-yango" label={t("betaFiche.itinerary.yango")}
              icon={<Ico name="car" size={20} color={colors.brand.deep} />} onPress={yango} />
          </> : null}
        </>}
      </View>
    </SafeAreaView>
  );
}

function ItineraryMap({ library, me, target, route, fit, onStyleFailure }: {
  library: MapLibreModule; me: LatLng | null; target: LatLng; route: RouteLine | null; fit: number; onStyleFailure: () => void;
}) {
  const { Map: NativeMap, Camera, GeoJSONSource, Layer } = library;
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(onStyleFailure, 18000);
    return () => clearTimeout(timer);
  }, [ready, onStyleFailure]);

  const points = useMemo<FeatureCollection<Point, { kind: Kind }>>(() => ({
    type: "FeatureCollection",
    features: [
      ...(me ? [{ type: "Feature" as const, geometry: { type: "Point" as const, coordinates: [me.lng, me.lat] }, properties: { kind: "moi" as const } }] : []),
      { type: "Feature" as const, geometry: { type: "Point" as const, coordinates: [target.lng, target.lat] }, properties: { kind: "lieu" as const } },
    ],
  }), [me?.lat, me?.lng, target.lat, target.lng]);
  const line = useMemo<Feature<LineString> | null>(() => route
    ? { type: "Feature", geometry: { type: "LineString", coordinates: route.coordinates }, properties: {} }
    : null, [route]);
  const bounds = me ? boundsOf([[me.lng, me.lat], [target.lng, target.lat], ...(route?.coordinates ?? [])]) : null;
  const padding = { top: 64, right: 48, bottom: 72, left: 48 };

  return (
    <>
      <NativeMap style={StyleSheet.absoluteFill} androidView="texture" mapStyle={MAP_STYLE_URL} tintColor={colors.brand.accent}
        testID="itineraire-carte" onDidFinishLoadingStyle={() => setReady(true)} onDidFailLoadingMap={onStyleFailure}>
        {bounds
          ? <Camera key={`fit-${fit}`} bounds={bounds} padding={padding} duration={0} />
          : <Camera key={`fit-${fit}`} center={[target.lng, target.lat]} zoom={15} duration={0} />}
        {ready && line ? (
          <GeoJSONSource id="spawt-itineraire-trace" data={line}>
            <Layer id="spawt-itineraire-bord" type="line" layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{ "line-color": colors.surface.raised, "line-width": 9 }} />
            <Layer id="spawt-itineraire-trait" type="line" layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{ "line-color": colors.brand.accent, "line-width": 5 }} />
          </GeoJSONSource>
        ) : null}
        {ready ? (
          <GeoJSONSource id="spawt-itineraire-points" data={points}>
            <Layer id="spawt-itineraire-points" type="circle" paint={{
              "circle-radius": ["match", ["get", "kind"], "moi", 8, 10],
              "circle-color": ["match", ["get", "kind"], "moi", colors.brand.accent, colors.brand.deep],
              "circle-stroke-width": 3,
              "circle-stroke-color": colors.surface.raised,
            }} />
          </GeoJSONSource>
        ) : null}
      </NativeMap>
      {!ready ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
          <ActivityIndicator accessibilityLabel={t("carte.loading")} color={colors.brand.accent} />
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({ center: { flex: 1, alignItems: "center", justifyContent: "center" } });
