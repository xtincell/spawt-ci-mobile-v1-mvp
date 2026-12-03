import { useEffect, useRef, useState } from "react";
import { Animated, Image, Pressable, Text, View, useWindowDimensions, type LayoutChangeEvent } from "react-native";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { useTheme } from "../theme/ThemeProvider";
import { getPlaceBudgetLabel } from "../lib/format-price";
import type { PlaceWithScore } from "../lib/matching";
import type { PlaceActivityMap } from "../lib/place-activity";
import type { PlaceReview } from "../lib/data-source";
import { reviewLead, usePlaceFaces } from "../lib/place-faces";
import { placeDisplayName } from "../lib/place-name";
import { PlaceActivityPill } from "./PlaceActivityPill";
import { OutingActions } from "./OutingActions";
import { EditorialArtwork } from "./EditorialArtwork";
import { PracticalBand, type BandPlacement } from "./PracticalBand";
import { ReviewFace, mokaPose } from "./ReviewFace";
import { MacaronHeart, PlaceMacaron } from "./place/PlaceMacaron";
import { Ico } from "./primitives/Ico";

/** Le blanc du tirage autour de la photo : avec le retrait de la légende, tout s'aligne à 16 px du bord. */
export const CARD_FRAME = 8;
/** La note à visages : une pastille de 44 px, centrée sur le bord bas de la photo comme le macaron. */
const PILL = 44;
/** Inclinaison des avis montés sur la photo, comme des commentaires de story. */
const TILTS = ["-2deg", "1.5deg", "-1deg"] as const;

/** Hauteur de la photo : la même sur toutes les cartes du carrousel, quel que soit le lieu. */
export function homeCardPhotoHeight(cardWidth: number): number {
  return Math.max(190, Math.min(300, Math.round(cardWidth * 0.78)));
}

// Une décimale, avec la virgule française : « 3,7 ». Le moteur JavaScript d'Android (Hermes)
// ne fait pas toujours la mise en forme « fr-FR », d'où le « 3.7 » vu sur la carte le 02/12/2026.
export const formatScore = (value: number) => String(Math.round(value * 10) / 10).replace(".", ",");
const reviewScore = (review: PlaceReview) => {
  const value = review.note_globale ?? review.note_etoiles;
  return Number.isFinite(value) && value >= 1 && value <= 5 ? value : null;
};

interface Props {
  item: PlaceWithScore;
  index: number;
  width: number;
  /** La position du spawter est une vraie position GPS : seul cas où un trajet est donné. */
  hasGps: boolean;
  /** Ouvre la fiche du lieu. */
  onPress: () => void;
  /** Ouvre la fiche du lieu sur ses avis : le « verso » de la carte dans l'app. */
  onOpenReviews: () => void;
  activity?: PlaceActivityMap | undefined;
  /** Où vit le bandeau pratique : sur la photo, ou sous l'adresse. */
  placement: BandPlacement;
  /** La carte est celle qu'on regarde : ses visages saluent une fois. */
  active?: boolean;
  /** Hauteur de la photo choisie par le carrousel pour que la carte entière tienne à l'écran. */
  photoHeight?: number | undefined;
  /** Hauteur de la carte sans sa photo (légende, bandeau, actions) : le carrousel en déduit la photo. */
  onRestLayout?: ((height: number) => void) | undefined;
  /** Hauteur commune de la légende sur tout le carrousel : les photos gardent le même format. */
  legendHeight?: number | undefined;
  onLegendLayout?: ((height: number) => void) | undefined;
}

/**
 * Carte de lieu de l'accueil : le recto de la mini-fiche du site (version validée le 30/11/2026).
 * Un tirage photo ; le macaron et la note à visages centrés sur le bord bas de la photo ; puis le
 * nom, le type et l'adresse, en entier. Toucher la note fait monter les trois derniers avis sur
 * la photo ; toucher un avis ouvre la fiche sur ses avis. Aucune note, aucun avis n'est inventé :
 * sans avis, la pastille invite à donner le premier.
 */
export function HomePlaceCard({ item, index, width, hasGps, onPress, onOpenReviews, activity, placement, active = false, legendHeight, onLegendLayout, photoHeight: fitted, onRestLayout }: Props) {
  const { colors, spacing, radius, elevation, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const narrow = useWindowDimensions().width < 380;
  const macaron = narrow ? 52 : 56;
  const { place, adn } = item;
  const name = placeDisplayName(place);
  const photoHeight = fitted ?? homeCardPhotoHeight(width);

  const cover = place.cover_photo_url?.trim();
  const [failedCover, setFailedCover] = useState<string | null>(null);
  const hasPhoto = Boolean(cover && cover !== failedCover);

  const cuisines = place.cuisine.filter((code) => code !== "autre").slice(0, 2)
    .map((code) => t(`cuisine.${code}`, { defaultValue: code.replace(/_/g, " ") })).join(" · ");
  const quarter = [place.location.neighborhood?.trim(), place.location.city?.trim()].filter(Boolean).join(", ");
  const address = place.location.descriptive_address?.trim() || quarter;

  const count = adn.total_reviews;
  const rated = Number.isInteger(count) && count > 0 &&
    Number.isFinite(adn.weighted_rating) && adn.weighted_rating >= 1 && adn.weighted_rating <= 5;
  // Les avis sont lus pour toutes les cartes : la base peut publier des avis (avis fondateurs
  // compris) avant que son compteur public ne les compte. Sans note publique, la carte montre
  // alors les visages sans chiffre, plutôt que d'inviter à donner un « premier » avis.
  const faces = usePlaceFaces(place.id);
  const shown = (faces ?? []).slice(0, 3);
  const [open, setOpen] = useState(false);
  // Autant d'avis montés que la photo peut en porter sans en couper un (les plus récents d'abord).
  const [fit, setFit] = useState(3);
  useEffect(() => { if (!open) setFit(3); }, [open]);
  const flags = activity?.[place.id];
  const distanceKm = hasGps && Number.isFinite(item.distance_km) ? item.distance_km : null;

  // Les avis montent l'un après l'autre (le plus bas d'abord), puis restent posés : aucune boucle.
  const rise = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    if (!open) { rise.forEach((value) => value.setValue(0)); return; }
    // Une animation par avis : si la photo ne peut pas porter le plus ancien, le retirer
    // n'arrête pas la montée des autres (une animation groupée les aurait figés, invisibles).
    rise.forEach((value, k) => Animated.spring(value, {
      toValue: 1, friction: 6, tension: 80, delay: (rise.length - 1 - k) * 70, useNativeDriver: true,
    }).start());
  }, [open, rise]);

  // Un seul petit salut des visages, la première fois que la carte est regardée.
  const wave = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  const greeted = useRef(false);
  useEffect(() => {
    if (!active || greeted.current || shown.length === 0) return;
    greeted.current = true;
    Animated.stagger(90, wave.slice(0, shown.length).map((value) => Animated.sequence([
      Animated.timing(value, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.spring(value, { toValue: 0, friction: 4, useNativeDriver: true }),
    ]))).start();
  }, [active, shown.length, wave]);

  const score = rated ? formatScore(adn.weighted_rating) : null;
  const label = [
    name, cuisines, address, getPlaceBudgetLabel(place.price, t),
    score ? t("home.card_score_aria", { score, count }) : null,
    flags?.has_promo && t("place_activity.pill_promo"), flags?.has_event && t("place_activity.pill_event"),
  ].filter(Boolean).join(", ");

  const onPill = () => {
    if (shown.length === 0) onOpenReviews();
    else setOpen((value) => !value);
  };

  return (
    <View testID={`home-place-card-${place.id}`} style={{ width }}
      onLayout={onRestLayout ? (e) => onRestLayout(e.nativeEvent.layout.height - photoHeight) : undefined}>
      <View
        style={{
          borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.raised,
          paddingTop: CARD_FRAME, paddingHorizontal: CARD_FRAME, ...elevation.sm,
        }}
      >
        {/* La photo, pleine cellule. Fermée, elle ouvre la fiche ; avis montés, elle les referme. */}
        <Pressable
          testID={`home-card-photo-${place.id}`}
          onPress={open ? () => setOpen(false) : onPress}
          accessibilityRole="button"
          accessibilityLabel={open ? t("home.card_faces_close") : label}
          style={{ height: photoHeight, overflow: "hidden", borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md, backgroundColor: colors.brand.deep }}
        >
          {hasPhoto && cover ? (
            <Image source={{ uri: cover }} onError={() => setFailedCover(cover)} resizeMode="cover" accessible={false}
              style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }} />
          ) : <EditorialArtwork alternate={index % 2 !== 0} />}
          {placement === "photo" && !open ? (
            <View style={{ position: "absolute", top: CARD_FRAME, left: CARD_FRAME, right: CARD_FRAME }}>
              <PracticalBand place={place} distanceKm={distanceKm} placement="photo" />
            </View>
          ) : null}
          {open ? (
            <>
              <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.overlay.veil }} />
              <View
                testID={`home-card-reviews-${place.id}`}
                onLayout={(e: LayoutChangeEvent) => {
                  if (e.nativeEvent.layout.height > photoHeight - 36 - CARD_FRAME && fit > 1) setFit((n) => Math.max(1, n - 1));
                }}
                style={{ position: "absolute", left: CARD_FRAME, right: CARD_FRAME, bottom: 36, gap: spacing.sm }}
              >
                {shown.slice(0, fit).map((review, k) => {
                  const value = reviewScore(review);
                  const lead = reviewLead(review.texte_avis);
                  const stage = review.spawter_stage ? t(`stade.${review.spawter_stage}`) : null;
                  const lift = rise[k]!;
                  return (
                    <Animated.View
                      key={review.id}
                      style={{
                        paddingLeft: k % 2 ? spacing.md : 0, paddingRight: k % 2 ? 0 : spacing.md, opacity: lift,
                        transform: [
                          { translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [34, 0] }) },
                          { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
                          { rotate: TILTS[k % 3]! },
                        ],
                      }}
                    >
                      <Pressable
                        testID={`home-card-review-${review.id}`}
                        accessibilityRole="button"
                        accessibilityLabel={t("home.card_review_aria", { name: review.spawter_display_name, score: value === null ? "" : formatScore(value), lead })}
                        onPress={() => { setOpen(false); onOpenReviews(); }}
                        style={({ pressed }) => ({
                          flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44, paddingVertical: spacing.sm, paddingHorizontal: 10,
                          borderRadius: radius.base, borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.paper,
                          opacity: pressed ? 0.9 : 1, ...elevation.md,
                        })}
                      >
                        <ReviewFace url={review.spawter_avatar_url} pose={mokaPose(review.spawter_display_name, k)} size={narrow ? 28 : 32} />
                        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                          {/* Prénom, stade et note passent à la ligne entre les mots, jamais au milieu d'un mot. */}
                          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 6, rowGap: 2 }}>
                            <Text style={{ ...preset.h3, textTransform: "none", letterSpacing: 0, fontSize: 14, lineHeight: 16, color: colors.text.score }}>{review.spawter_display_name}</Text>
                            {stage ? <Text style={{ ...preset.small, fontFamily: "Gotham-Medium", fontSize: 12, lineHeight: 14, color: colors.brand.deep }}>{stage}</Text> : null}
                            {value !== null ? (
                              <View style={{ marginLeft: "auto", paddingVertical: 3, paddingHorizontal: 6, borderRadius: radius.md, backgroundColor: colors.surface.recommendation }}>
                                <Text style={{ ...preset.h3, textTransform: "none", letterSpacing: 0, fontSize: 14, lineHeight: 15, color: colors.text.primary }}>
                                  <Text style={{ fontSize: 12, color: colors.text.score }}>★</Text> {formatScore(value)}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          {lead ? <Text numberOfLines={2} style={{ ...preset.small, fontSize: 13, lineHeight: 17, color: colors.text.primary }}>{lead}</Text> : null}
                        </View>
                      </Pressable>
                    </Animated.View>
                  );
                })}
              </View>
            </>
          ) : null}
        </Pressable>

        {/* La légende : nom, type et adresse en entier, à 16 px du bord ; sa hauteur est celle de la plus longue du carrousel. */}
        <Pressable
          testID={`home-card-legend-${place.id}`}
          onPress={onPress}
          accessible={false}
          onLayout={onLegendLayout ? (e: LayoutChangeEvent) => onLegendLayout(e.nativeEvent.layout.height) : undefined}
          style={{ minHeight: legendHeight, paddingTop: macaron / 2 + spacing.sm, paddingHorizontal: CARD_FRAME, paddingBottom: spacing.base }}
        >
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.sm }}>
            <Text testID="home-card-name" style={{ ...preset.display, fontSize: narrow ? 24 : 28, lineHeight: narrow ? 26 : 30, letterSpacing: -0.5, flex: 1, minWidth: 0, color: colors.text.primary }}>
              {name}
            </Text>
            {/* Écran étroit : le coup de cœur rejoint le favori sur la ligne du nom, pour que la note
                à visages ne le recouvre jamais. */}
            {narrow ? <View style={{ marginTop: -spacing.xs }}><MacaronHeart placeId={place.id} name={name} /></View> : null}
            <View style={{ marginTop: -spacing.xs }}><OutingActions placeId={place.id} name={name} onHomeCard /></View>
          </View>
          <Text style={{ ...preset.caption, fontFamily: "Gotham-Bold", fontSize: 12, lineHeight: 16, letterSpacing: 1.2, marginTop: spacing.xs,
            textTransform: "uppercase", color: cuisines ? colors.brand.deep : colors.text.tertiary }}>
            {cuisines || t("home.card_kind_soon")}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 6, marginTop: spacing.sm }}>
            <View style={{ marginTop: 1 }}><Ico name="pin" size={16} color={colors.brand.deep} /></View>
            <Text style={{ ...preset.body, fontSize: 13.5, lineHeight: 19, flex: 1, minWidth: 0, color: address ? colors.text.primary : colors.text.tertiary }}>
              {address || t("place.location_pending")}
            </Text>
          </View>
          {flags?.has_event || flags?.has_promo ? <View style={{ marginTop: spacing.sm, alignSelf: "flex-start" }}><PlaceActivityPill activity={flags} /></View> : null}
          {placement === "adresse" ? (
            <View style={{ marginTop: spacing.md }}>
              <PracticalBand place={place} distanceKm={distanceKm} placement="adresse" />
            </View>
          ) : null}
          {/* Les deux boutons de la carte, sur la carte (03/12/2026) : la fiche, et le spawt sur la carte.
              Plus de rangée dessous : la note à visages ouvre déjà les avis. */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.md }}>
            <Pressable
              testID={`home-card-open-${place.id}`}
              accessibilityRole="button"
              accessibilityLabel={t("home.card_open_aria", { name })}
              onPress={onPress}
              style={({ pressed }) => ({ flex: 1, height: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm,
                borderRadius: radius.full, backgroundColor: colors.brand.deep, opacity: pressed ? 0.85 : 1 })}
            >
              <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", fontSize: 15, lineHeight: 18, color: colors.text.inverse }}>{t("home.card_open")}</Text>
              <Ico name="arrow-right" size={17} color={colors.text.inverse} />
            </Pressable>
            <Pressable
              testID={`home-card-map-${place.id}`}
              accessibilityRole="button"
              accessibilityLabel={t("home.card_map_aria", { name })}
              hitSlop={4}
              onPress={() => router.push({ pathname: "/(tabs)/carte", params: { lieu: place.id } } as never)}
              style={({ pressed }) => ({ width: 48, height: 48, borderRadius: radius.full, alignItems: "center", justifyContent: "center",
                borderWidth: 2, borderColor: colors.brand.deep, backgroundColor: colors.surface.raised, opacity: pressed ? 0.7 : 1 })}
            >
              <Ico name="map" size={20} color={colors.brand.deep} />
            </Pressable>
          </View>
        </Pressable>

        {/* L'axe du bord bas de la photo : le macaron à gauche (coup de cœur sur son bord), la note à droite. */}
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute", left: CARD_FRAME * 2, right: CARD_FRAME * 2, top: CARD_FRAME + photoHeight - macaron / 2, height: macaron,
            flexDirection: "row", alignItems: "center", justifyContent: "space-between",
          }}
        >
          <View style={{ width: macaron, height: macaron }}>
            <PlaceMacaron place={place} size={macaron} />
            {narrow ? null : (
              <View style={{ position: "absolute", left: macaron - 12, top: macaron / 2 - 18 }}>
                <MacaronHeart placeId={place.id} name={name} />
              </View>
            )}
          </View>
          {rated || shown.length > 0 ? (
            <Pressable
              testID={`home-card-faces-${place.id}`}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              accessibilityLabel={score
                ? t(open ? "home.card_faces_close_aria" : shown.length ? "home.card_faces_open_aria" : "home.card_faces_fiche_aria", { score, count })
                : t(open ? "home.card_faces_close" : "home.card_faces_read_aria", { name })}
              onPress={onPill}
              style={({ pressed }) => ({
                height: PILL, flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 5, paddingRight: 10,
                borderRadius: radius.full, borderWidth: 3, borderColor: colors.surface.raised, backgroundColor: colors.surface.recommendation,
                opacity: pressed ? 0.9 : 1, ...elevation.md,
              })}
            >
              {shown.length ? (
                <View style={{ flexDirection: "row" }}>
                  {shown.map((review, k) => (
                    <Animated.View key={review.id} style={{ marginLeft: k ? -9 : 0,
                      transform: [{ translateY: wave[k]!.interpolate({ inputRange: [0, 1], outputRange: [0, -7] }) },
                        { scale: wave[k]!.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] }}>
                      <ReviewFace testID="home-card-face" url={review.spawter_avatar_url} pose={mokaPose(review.spawter_display_name, k)} size={26} ring={colors.surface.recommendation} />
                    </Animated.View>
                  ))}
                </View>
              ) : null}
              {score ? (
                <View style={{ gap: 1 }}>
                  <Text style={{ ...preset.h3, textTransform: "none", letterSpacing: 0, fontSize: 16, lineHeight: 17, color: colors.text.primary }}>
                    <Text style={{ fontSize: 11, color: colors.text.score }}>★</Text> {score}
                  </Text>
                  <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", fontSize: 12, lineHeight: 13, color: colors.brand.deep }}>
                    {t("home.card_reviews", { count })}
                  </Text>
                </View>
              ) : (
                <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", fontSize: 13, lineHeight: 16, color: colors.brand.deep }}>{t("home.card_faces_read")}</Text>
              )}
              <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
                <Ico name="chevron-up" size={16} color={colors.brand.deep} />
              </View>
            </Pressable>
          ) : faces === null ? <View /> : (
            <Pressable
              testID={`home-card-first-review-${place.id}`}
              accessibilityRole="button"
              accessibilityLabel={t("home.card_first_review_aria", { name })}
              onPress={onOpenReviews}
              style={({ pressed }) => ({
                height: PILL, justifyContent: "center", paddingHorizontal: 14, borderRadius: radius.full, borderWidth: 3,
                borderColor: colors.surface.raised, backgroundColor: colors.surface.recommendation, opacity: pressed ? 0.9 : 1, ...elevation.md,
              })}
            >
              <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", fontSize: 13, lineHeight: 16, color: colors.brand.deep }}>{t("home.card_first_review_pill")}</Text>
            </Pressable>
          )}
        </View>
      </View>

    </View>
  );
}
