import { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { MotionView, MotionPressable } from "../motion";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { getActiveCity } from "../lib/city";
import { getExploreCollection, listExploreCollections } from "../lib/data-source";
import { useContentRevision } from "../lib/content-sync";
import { FOCUS_CONTEXTS, FOCUS_ORDERS, focusPlaces, type FocusContext, type FocusOrder } from "../lib/focus";
import type { PlaceWithScore } from "../lib/matching";
import { usePlaceAmbiances } from "../lib/place-ambiances";
import { listServiceSpeed, type ServiceSpeed } from "../lib/service-speed";
import { useFlag } from "../store/feature-flags";
import { useTheme } from "../theme/ThemeProvider";
import { DataLoadNotice } from "./DataLoadNotice";
import { ModeHeader } from "./ModeHeader";
import { PlaceCover } from "./PlaceCover";
import { FicheButton } from "./place/FicheButton";
import { Ico } from "./primitives/Ico";

const RESULT_LIMIT = 3;

export function FocusContent({ ranked, hasGps, active, onOpen }: {
  ranked: readonly PlaceWithScore[];
  hasGps: boolean;
  active: boolean;
  onOpen: (item: PlaceWithScore) => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const exploreEnabled = useFlag("mode-explore");
  const crew = useFlag("mode-crew");
  const social = useFlag("beta-social");
  const crewEnabled = crew && social;
  const city = getActiveCity().code;
  const revision = useContentRevision();
  const ambiances = usePlaceAmbiances(active);
  const [context, setContext] = useState<FocusContext>("eat");
  const [order, setOrder] = useState<FocusOrder>("match");
  const [now, setNow] = useState(() => new Date());
  const [speed, setSpeed] = useState<ServiceSpeed>({});
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [pro, setPro] = useState(false);
  const [duoPlaces, setDuoPlaces] = useState<ReadonlySet<string>>(() => new Set());
  const selectedOrder = order === "near" && !hasGps ? "match" : order;

  useEffect(() => {
    if (!active) return;
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, [active]);

  useEffect(() => {
    if (!active) return;
    let alive = true;
    setSpeed({});
    setLoading(true);
    setFailed(false);
    void listServiceSpeed(city).then(rows => {
      if (alive) setSpeed(rows);
    }).catch(() => {
      if (alive) setFailed(true);
    }).finally(() => {
      if (alive) setLoading(false);
    });
    return () => { alive = false; };
  }, [active, city, revision, retry]);

  useEffect(() => {
    if (!active || !exploreEnabled) return;
    let alive = true;
    const loadDuo = async () => {
      const collections = await listExploreCollections();
      const duos = collections.filter(row => row.audience === "duo" && row.city_code === city);
      const details = await Promise.all(duos.map(row => getExploreCollection(row.slug)));
      if (alive) setDuoPlaces(new Set(details.flatMap(detail => detail?.items.map(item => item.place.id) ?? [])));
    };
    void loadDuo().catch(() => { if (alive) setDuoPlaces(new Set()); });
    return () => { alive = false; };
  }, [active, city, exploreEnabled, revision]);

  const results = useMemo(() => focusPlaces(ranked, context, selectedOrder, now, ambiances, speed, duoPlaces),
    [ranked, context, selectedOrder, now, ambiances, speed, duoPlaces]);
  const fallback = !results.length && context !== "eat" && selectedOrder !== "service"
    ? focusPlaces(ranked, "eat", selectedOrder, now, ambiances, speed, duoPlaces) : [];
  const displayed = results.length ? results : fallback;
  const filter = (key: string, label: string, selected: boolean, onPress: () => void, disabled = false) => (
    <MotionPressable key={key} testID={key} accessibilityRole="radio" disabled={disabled}
      accessibilityState={{ checked: selected, disabled }} onPress={onPress}
      style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.md, borderRadius: radius.full,
        borderWidth: 1, borderColor: selected ? colors.brand.deep : colors.border.strong,
        backgroundColor: selected ? colors.brand.deep : colors.surface.raised }}>
      <Text style={{ ...preset.small, color: selected ? colors.text.inverse : disabled ? colors.text.tertiary : colors.text.primary }}>
        {label}
      </Text>
    </MotionPressable>
  );

  return <View testID="home-focus-content" style={{ gap: spacing.md }}>
    <ModeHeader mode="rapide" title={t("betaHome.focus.title")} subtitle={t("betaHome.focus.subtitle")} />
    <View style={{ paddingHorizontal: spacing.base, gap: spacing.md }}>
      <View accessibilityRole="radiogroup" accessibilityLabel={t("betaHome.focus.context_label")}
        style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
        {FOCUS_CONTEXTS.map(key => filter("focus-context-" + key, t("betaHome.focus.context." + key), key === context, () => {
          setContext(key);
          setNow(new Date());
        }))}
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={t("betaHome.focus.order_label")}
        style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
        {FOCUS_ORDERS.map(key => filter("focus-order-" + key, t("betaHome.focus.order." + key), key === selectedOrder,
          () => { setOrder(key); setNow(new Date()); }, key === "near" && !hasGps))}
      </View>
      {!hasGps ? <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("betaHome.focus.gps")}</Text> : null}
      {selectedOrder === "service" ? <>
        <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("betaHome.focus.method")}</Text>
        <DataLoadNotice loading={loading} failed={failed} onRetry={() => setRetry(value => value + 1)} />
      </> : null}
      <FicheButton label={t("betaHome.focus.pro")} icon={<Ico name="search" color={pro ? colors.text.inverse : colors.brand.deep} />} onPress={() => setPro(value => !value)}
        testID="focus-pro" filled={pro} />
      {pro ? <MotionView preset="rise" testID="focus-pro-options" style={{ gap: spacing.xs }}>
        <FicheButton label={t("betaHome.focus.advanced")} icon={<Ico name="search" color={colors.brand.deep} />} onPress={() => router.push("/search")} />
        <FicheButton label={t("betaHome.focus.saved")} icon={<Ico name="bookmark" color={colors.brand.deep} />} onPress={() => router.push("/saved")} />
        {crewEnabled ? <FicheButton label={t("betaHome.focus.plan")} icon={<Ico name="users" color={colors.brand.deep} />} onPress={() => router.push("/bande/decider")} /> : null}
      </MotionView> : null}
      <MotionView preset="fade" replayKey={context + "/" + selectedOrder} style={{ gap: spacing.md }}>
      {fallback.length ? <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("betaHome.focus.fallback")}</Text> : null}
      {displayed.length === 0 && (selectedOrder !== "service" || (!loading && !failed)) ? (
        <Text accessibilityLiveRegion="polite" style={{ ...preset.body, color: colors.text.primary }}>
          {t(selectedOrder === "service" ? "betaHome.focus.no_measure" : "betaHome.focus.empty")}
        </Text>
      ) : null}
      {displayed.slice(0, RESULT_LIMIT).map(item => {
        const rating = speed[item.place.id];
        return <View key={item.place.id} style={{ backgroundColor: colors.surface.raised, borderRadius: radius.card,
          borderWidth: 1, borderColor: colors.border.subtle, overflow: "hidden" }}>
          <PlaceCover uri={item.place.cover_photo_url} style={{ width: "100%", aspectRatio: 1.52 }} />
          <View style={{ padding: spacing.base, gap: spacing.xs }}>
            <Text style={{ ...preset.h2, color: colors.brand.deep }}>{item.place.name}</Text>
            <Text style={{ ...preset.small, color: colors.text.secondary }}>
              {[item.place.location.neighborhood, hasGps ? t("betaHome.focus.distance", { km: item.distance_km.toFixed(1).replace(".", ",") }) : ""].filter(Boolean).join(" · ")}
            </Text>
            {rating ? <Text style={{ ...preset.small, color: colors.text.secondary }}>
              {t("betaHome.focus.measured", { minutes: rating.minutes, count: rating.samples })}
            </Text> : null}
            <FicheButton label={t("home.card_open")} accessibilityLabel={t("home.card_open_aria", { name: item.place.name })}
              onPress={() => onOpen(item)} icon={<Ico name="arrow-right" color={colors.text.inverse} />} filled />
          </View>
        </View>;
      })}
      </MotionView>
    </View>
  </View>;
}
