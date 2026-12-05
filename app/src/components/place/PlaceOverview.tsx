import { useEffect, useRef, useState, type ReactNode } from "react";
import { Image, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico, type IconName } from "../primitives/Ico";
import { ReviewFace, mokaPose } from "../ReviewFace";
import { OpeningHours, todayKey } from "../OpeningHours";
import { formatScore } from "../HomePlaceCard";
import { PlaceReviewRail } from "./PlaceReviewRail";
import { placeClock } from "./PlaceWeek";
import { useContentRevision } from "../../lib/content-sync";
import { subscribeReviewChanges } from "../../lib/review-events";
import { countReviewsForPlace, listFeaturedReviewsForPlace, type PlaceReview } from "../../lib/data-source";
import { getPlaceReviewStats, type PlaceReviewStats } from "../../lib/place-practical";
import { STADE_DESCRIPTORS } from "../../types/stade";
import type { Place } from "../../types/place";

/*
 * L'Aperçu de la fiche, comme la maquette « Fiche v2 » (validé par Alexandre le 03/12/2026) :
 * sous le bloc pratique, la note et un avis mis en avant ; puis « L'essentiel » en cartes : l'avis de
 * la Bande (carte verte à barres), le menu, le lieu (plan, Itinéraire), les horaires, les distinctions.
 * Chaque lien est un vrai bouton.
 */

export interface ReviewData {
  loaded: boolean;
  failed: boolean;
  reviews: PlaceReview[];
  total: number;
  stats: PlaceReviewStats | null;
  retry: () => void;
}

/** Les avis mis en avant, leur nombre et la triple note : lus une fois pour toute la fiche. */
export function usePlaceReviewData(placeId: string): ReviewData {
  const contentRevision = useContentRevision();
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<Omit<ReviewData, "retry">>({ loaded: false, failed: false, reviews: [], total: 0, stats: null });
  const current = useRef(placeId);
  useEffect(() => subscribeReviewChanges(id => { if (id === placeId) setRevision(n => n + 1); }), [placeId]);
  useEffect(() => {
    current.current = placeId;
    let cancelled = false;
    void Promise.all([
      listFeaturedReviewsForPlace(placeId, 3),
      countReviewsForPlace(placeId),
      getPlaceReviewStats(placeId).catch(() => null),
    ]).then(([reviews, total, stats]) => {
      if (cancelled || current.current !== placeId) return;
      setState({ loaded: true, failed: false, reviews, total: Math.max(total, reviews.length), stats: stats && stats.place_id === placeId ? stats : null });
    }).catch(() => {
      if (cancelled || current.current !== placeId) return;
      setState(s => ({ ...s, loaded: true, failed: true }));
    });
    return () => { cancelled = true; };
  }, [placeId, revision, contentRevision]);
  return { ...state, retry: () => setRevision(n => n + 1) };
}

type Tone = "outline" | "filled" | "gold" | "light";

/** Le bouton des fiches : pleine largeur, 48 px, pilule. Plus aucun lien nu dans une fiche. */
export function PlaceButton({ label, onPress, tone = "outline", icon, testID }: {
  label: string; onPress: () => void; tone?: Tone; icon?: IconName; testID?: string;
}) {
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const background = tone === "filled" ? colors.brand.deep : tone === "gold" ? colors.brand.honey : "transparent";
  const foreground = tone === "filled" || tone === "light" ? colors.text.inverse : tone === "gold" ? colors.text.onBrand : colors.brand.deep;
  const border = tone === "light" ? colors.surface.recommendation : tone === "outline" ? colors.brand.deep : background;
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => ({ minHeight: 48, borderRadius: radius.full, borderWidth: 2, borderColor: border, backgroundColor: background,
      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, paddingHorizontal: spacing.base, opacity: pressed ? 0.8 : 1 })}>
    {icon && tone === "gold" ? <Ico name={icon} size={18} color={foreground} /> : null}
    <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", fontSize: 15, color: foreground }}>{label}</Text>
    {tone !== "gold" ? <Ico name="arrow-right" size={17} color={foreground} /> : null}
  </Pressable>;
}

/** Une carte de l'Aperçu : coins 16, marge intérieure 16, titre en grand. */
export function OverviewCard({ title, dark = false, right, children, testID }: {
  title: string; dark?: boolean; right?: ReactNode; children: ReactNode; testID?: string;
}) {
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  return <View testID={testID} style={{ padding: spacing.base, gap: spacing.md, borderRadius: radius.lg,
    backgroundColor: dark ? colors.brand.deep : colors.surface.raised, borderWidth: dark ? 0 : 1, borderColor: colors.border.subtle }}>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
      <Text accessibilityRole="header" style={{ ...preset.display, fontSize: 24, lineHeight: 28, flexShrink: 1, color: dark ? colors.text.inverse : colors.text.primary }}>
        {title}{dark ? <Text accessible={false} style={{ color: colors.brand.primary }}>.</Text> : null}
      </Text>
      {right}
    </View>
    {children}
  </View>;
}

const stageLabel = (review: PlaceReview) => review.spawter_stage ? STADE_DESCRIPTORS[review.spawter_stage].label : undefined;

/** Sous le bloc pratique : la note, les visages, un avis mis en avant, puis « Voir tous les avis ». */
export function PlaceNoteBlock({ score, data, onSeeAll }: { score: number; data: ReviewData; onSeeAll: () => void }) {
  const { t } = useTranslation();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  if (!data.loaded || data.failed) return null;
  const first = data.reviews[0];
  const box = { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.subtle, backgroundColor: colors.surface.editorial, overflow: "hidden" as const };
  if (!first || data.total === 0) return <View testID="place-note-invite" style={{ ...box, padding: spacing.base, gap: spacing.xs }}>
    <Text style={{ ...preset.h2, color: colors.brand.deep }}>{t("place.note_invite_title")}</Text>
    <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("place.note_invite_body")}</Text>
  </View>;
  const rated = score >= 1;
  return <View testID="place-note-block" style={box}>
    <Pressable accessibilityRole="button" onPress={onSeeAll}
      accessibilityLabel={rated ? t("place.note_block_aria", { score: formatScore(score), count: data.total }) : t("home.card_reviews", { count: data.total })}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 56, paddingHorizontal: spacing.base,
        backgroundColor: colors.surface.recommendation, opacity: pressed ? 0.85 : 1 })}>
      {rated ? <Text style={{ ...preset.h1, fontFamily: "Gotham-Bold", color: colors.text.primary }}>
        <Text style={{ color: colors.text.score }}>★</Text> {formatScore(score)}<Text style={{ ...preset.small, color: colors.text.primary }}>/5</Text>
      </Text> : null}
      <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingLeft: rated ? spacing.md : 0,
        borderLeftWidth: rated ? 1 : 0, borderLeftColor: colors.border.strong, minHeight: 36 }}>
        <View style={{ flexDirection: "row" }}>
          {data.reviews.slice(0, 3).map((review, k) => <View key={review.id} style={{ marginLeft: k ? -10 : 0 }}>
            <ReviewFace url={review.spawter_avatar_url} pose={mokaPose(review.spawter_display_name, k)} size={30} ring={colors.surface.recommendation} />
          </View>)}
        </View>
        <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{t("home.card_reviews", { count: data.total })}</Text>
      </View>
      <Ico name="chevron-right" size={18} color={colors.brand.deep} />
    </Pressable>
    <View style={{ flexDirection: "row", gap: spacing.md, padding: spacing.base }}>
      <ReviewFace url={first.spawter_avatar_url} pose={mokaPose(first.spawter_display_name, 0)} size={52} ring={colors.surface.raised} />
      <View style={{ flex: 1, gap: spacing.xs }}>
        {first.texte_avis ? <Text numberOfLines={4} style={{ ...preset.body, color: colors.text.primary }}>« {first.texte_avis.trim()} »</Text> : null}
        <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{first.spawter_display_name}
          {stageLabel(first) ? <Text style={{ fontFamily: "Gotham-Book", color: colors.text.secondary }}> · {stageLabel(first)}</Text> : null}</Text>
      </View>
    </View>
    <View style={{ paddingHorizontal: spacing.base, paddingBottom: spacing.base }}>
      <PlaceButton testID="place-note-all" label={t("place.more_opinions")} onPress={onSeeAll} />
    </View>
  </View>;
}

/** « L'avis de la Bande » : la carte verte de la maquette, grande note, barres, avis en carrousel. */
export function PlaceBandeCard({ placeId, score, data, onSeeAll }: { placeId: string; score: number; data: ReviewData; onSeeAll: () => void }) {
  const { t } = useTranslation();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  // Un seul message par manque : sans avis, l'invitation est déjà sous le bloc pratique.
  if (!data.loaded || data.failed || data.total === 0) return null;
  const stats = data.stats;
  const bars = stats ? (["cuisine_avg", "cadre_avg", "service_avg"] as const).flatMap(key => stats[key] == null ? [] : [{ key, value: stats[key] as number }]) : [];
  const rated = score >= 1;
  return <OverviewCard testID="place-bande-card" dark title={t("place.bande_heading")}>
    <>
      {rated || bars.length ? <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.base, paddingBottom: spacing.md,
        borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.surface.recommendation }}>
        {rated ? <View accessible accessibilityLabel={t("place.note_block_aria", { score: formatScore(score), count: data.total })}>
          <Text style={{ ...preset.display, fontSize: 42, lineHeight: 44, color: colors.text.inverse }}>{formatScore(score)}<Text style={{ ...preset.body, color: colors.text.inverse }}>/5</Text></Text>
          <Text style={{ fontSize: 13, letterSpacing: 2, color: colors.brand.primary }}>{"★".repeat(Math.round(score))}<Text style={{ opacity: 0.3 }}>{"★".repeat(5 - Math.round(score))}</Text></Text>
        </View> : null}
        <View style={{ flex: 1, gap: spacing.sm }}>
          {bars.map(({ key, value }) => <View key={key} accessible accessibilityLabel={`${t("place." + key)} ${formatScore(value)}/5`}
            style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
            <Text style={{ ...preset.small, width: 58, color: colors.text.inverse }}>{t("place." + key)}</Text>
            <View style={{ flex: 1, height: 6, borderRadius: 3, overflow: "hidden" }}>
              <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: colors.text.inverse, opacity: 0.18 }} />
              <View style={{ width: `${Math.min(100, value / 5 * 100)}%`, height: 6, borderRadius: 3, backgroundColor: colors.brand.primary }} />
            </View>
            <Text style={{ ...preset.small, width: 26, textAlign: "right", fontFamily: "Gotham-Bold", color: colors.text.inverse }}>{formatScore(value)}</Text>
          </View>)}
        </View>
      </View> : null}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text accessibilityRole="header" style={{ ...preset.h3, textTransform: "none", letterSpacing: 0, color: colors.text.inverse }}>{t("place.paroles")}</Text>
        <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color: colors.text.inverse }}>{t("home.card_reviews", { count: data.total })}</Text>
      </View>
      <PlaceReviewRail placeId={placeId} reviews={data.reviews} loaded={data.loaded} bare />
      <PlaceButton testID="place-bande-all" tone="light" label={t("place.more_opinions")} onPress={onSeeAll} />
    </>
  </OverviewCard>;
}

/** « Le lieu » : le plan, l'adresse, « Itinéraire » et toutes les infos pratiques. */
export function PlaceLieuCard({ address, area, mapUrl, lat, lng, onOpenMap, onInfos }: {
  address: string; area: string; mapUrl: string | null; lat: number | null; lng: number | null;
  onOpenMap?: (() => void) | undefined; onInfos: () => void;
}) {
  const { t } = useTranslation();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const pinned = lat !== null && lng !== null;
  return <OverviewCard testID="place-lieu-card" title={t("place.lieu_heading")}>
    {mapUrl ? <Pressable accessibilityRole="button" accessibilityLabel={t("place.internal_map")} onPress={onOpenMap} disabled={!onOpenMap}>
      <Image source={{ uri: mapUrl }} resizeMode="cover" style={{ height: 150, width: "100%", borderRadius: radius.md }} />
    </Pressable> : null}
    <View style={{ flexDirection: "row", gap: spacing.sm }}>
      <View style={{ marginTop: 2 }}><Ico name="pin" size={18} color={colors.brand.deep} /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: address ? colors.text.primary : colors.text.secondary }}>{address || t("place.location_pending")}</Text>
        {area ? <Text style={{ ...preset.small, color: colors.text.secondary }}>{area}</Text> : null}
      </View>
    </View>
    {pinned ? <PlaceButton testID="place-directions" tone="gold" icon="send" label={t("place.directions")}
      onPress={() => void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`)} /> : null}
    {!mapUrl && onOpenMap ? <PlaceButton label={t("place.internal_map")} onPress={onOpenMap} /> : null}
    <PlaceButton testID="place-all-practical" label={t("place.all_practical")} onPress={onInfos} />
  </OverviewCard>;
}

/** « Horaires » : la semaine en clair, aujourd'hui surligné. */
export function PlaceHoursCard({ hours, city }: { hours: Place["hours"]; city: string }) {
  const { t } = useTranslation();
  const { colors, typography: { preset } } = useTheme();
  if (!Object.keys(hours).length) return null;
  const local = placeClock(city, new Date());
  const day = local && todayKey(local);
  return <OverviewCard testID="place-hours-card" title={t("place.info_hours")}>
    <OpeningHours hours={hours} today={day} highlightToday={Boolean(day)} />
    <Text style={{ ...preset.caption, color: colors.text.secondary }}>{t("place.hours_timezone")}</Text>
  </OverviewCard>;
}
