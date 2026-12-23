import { useEffect, useRef, useState } from "react";
import { Animated, Platform, Pressable, Text, View, useWindowDimensions, type LayoutChangeEvent } from "react-native";
import { useTranslation } from "react-i18next";
import { useReducedMotion } from "../motion";
import { useTheme } from "../theme/ThemeProvider";
import { useRouter } from "expo-router";
import { useFlag } from "../store/feature-flags";
import { BETA_SOCIAL_FLAG } from "../lib/bande-social";
import type { HomeProduct } from "../lib/home-products";
import { DishVisualImage } from "./DishVisual";
import { formatXofAmount, getPlaceBudgetLabel } from "../lib/format-price";
import type { PlaceWithScore } from "../lib/matching";
import type { PlaceActivityMap } from "../lib/place-activity";
import type { PlaceReview } from "../lib/data-source";
import { reviewLead, usePlaceFaces } from "../lib/place-faces";
import { reviewAuthor } from "../lib/review-author";
import { placeDisplayName } from "../lib/place-name";
import { PlaceActivityPill } from "./PlaceActivityPill";
import { OutingActions } from "./OutingActions";
import { HomePlaceCover } from "./HomePlaceCover";
import { BAND_HEIGHT, PracticalBand, type BandPlacement } from "./PracticalBand";
import { ReviewFace, mokaPose } from "./ReviewFace";
import { MacaronHeart, PlaceMacaron } from "./place/PlaceMacaron";
import { Ico } from "./primitives/Ico";
// Bêta (`beta-gout`) : la note des seuls avis réels, et la raison du Chat quand le Palais est net.
import { useBandeNote } from "../lib/bande-note";
import { HomeCardReason } from "./GoutReason";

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

export interface HomeCardProps {
  edition?: boolean | undefined;
  item: PlaceWithScore;
  index: number;
  width: number;
  /** La position du spawter est une vraie position GPS : seul cas où un trajet est donné. */
  hasGps: boolean;
  /** Ouvre la fiche du lieu. */
  onPress: () => void;
  buttonOnly?: boolean;
  products?: readonly HomeProduct[] | undefined;
  onOpenProduct?: (dishId: string) => void;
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
import { HomeEditionCard } from "./HomeEditionCard";
export function HomePlaceCard(props: HomeCardProps) {
  if (props.edition || props.products?.length) return <HomeEditionCard {...props} />;
  return <ClassicPlaceCard {...props}/>;
}
function ClassicPlaceCard({ item, index, width, hasGps, onPress, onOpenReviews, activity, placement, active = false, legendHeight, onLegendLayout, photoHeight: fitted, onRestLayout, buttonOnly = false, products = [], onOpenProduct }: HomeCardProps) {
  const { colors, spacing, radius, elevation, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  const narrow = useWindowDimensions().width < 380;
  const macaron = narrow ? 52 : 56;
  const { place, adn } = item;
  const name = placeDisplayName(place);
  const photoHeight = fitted ?? homeCardPhotoHeight(width);

  const router = useRouter();
  const social = useFlag(BETA_SOCIAL_FLAG);
  const [selected, setSelected] = useState<string>();
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const options = products.filter(p => p.dish.place_id === place.id && !unavailable.includes(p.dish.id));
  const product = options.find(p => p.dish.id === selected) ?? options[0];
  const quote = product?.quote;
  const amount = formatXofAmount(product?.dish.price_xof);
  const price = amount ? t("outings.price", { price: amount }) : t("outings.price_unknown");
  const current = product ? options.indexOf(product) : 0;
  const next = options.length > 1 ? options[(current + 1) % options.length] : null;
  const openCard = product && onOpenProduct ? () => onOpenProduct(product.dish.id) : onPress;

  // Le bandeau peut grandir si les libellés passent sur deux lignes.
  const [bandHeight, setBandHeight] = useState(BAND_HEIGHT);

  const cuisines = place.cuisine.filter((code) => code !== "autre").slice(0, 2)
    .map((code) => t(`cuisine.${code}`, { defaultValue: code.replace(/_/g, " ") })).join(" · ");
  const quarter = [place.location.neighborhood?.trim(), place.location.city?.trim()].filter(Boolean).join(", ");
  const address = place.location.descriptive_address?.trim() || quarter;

  // Bêta : `bande` porte la note et le nombre des seuls avis réels ; `null` drapeau éteint (63 inchangée).
  const bande = useBandeNote(adn);
  const count = bande ? bande.count : adn.total_reviews;
  const rating = bande ? bande.rating ?? 0 : adn.weighted_rating;
  const rated = Number.isInteger(count) && count > 0 &&
    Number.isFinite(rating) && rating >= 1 && rating <= 5;
  // Les avis sont lus pour toutes les cartes : la base peut publier des avis (avis fondateurs
  // compris) avant que son compteur public ne les compte. Sans note publique, la carte montre
  // alors les visages sans chiffre, plutôt que d'inviter à donner un « premier » avis.
  // Bêta : seuls les avis réels montrent leur visage ; sans avis réel, la carte invite au 1er.
  const faces = usePlaceFaces(place.id);
  const shown = (faces ?? []).filter((review) => !bande || !review.is_seed).slice(0, 3);
  const [open, setOpen] = useState(false);
  useEffect(() => { if (product) setOpen(false); }, [product]);
  // Autant d'avis montés que la photo peut en porter sans en couper un (les plus récents d'abord).
  const [fit, setFit] = useState(3);
  useEffect(() => { if (!open) setFit(3); }, [open]);
  const flags = activity?.[place.id];
  const distanceKm = hasGps && Number.isFinite(item.distance_km) ? item.distance_km : null;

  // Les avis montent l'un après l'autre (le plus bas d'abord), puis restent posés : aucune boucle.
  const reduced = useReducedMotion();
  const [rise] = useState(() => [0, 1, 2].map(() => new Animated.Value(0)));
  useEffect(() => {
    if (!open || reduced) {
      rise.forEach(value => value.setValue(open ? 1 : 0));
      return;
    }
    const transitions = rise.map((value, k) => Animated.spring(value, {
      toValue: 1, damping: 22, stiffness: 300, mass: 0.9,
      delay: Math.max(0, shown.length - 1 - k) * 40,
      isInteraction: false, useNativeDriver: Platform.OS !== "web",
    }));
    transitions.forEach(animation => animation.start());
    return () => transitions.forEach(animation => animation.stop());
  }, [open, reduced, rise, shown.length]);

  // Un seul petit salut des visages, la première fois que la carte est regardée.
  const [wave] = useState(() => [0, 1, 2].map(() => new Animated.Value(0)));
  const greeted = useRef(false);
  useEffect(() => {
    if (!active || reduced || greeted.current || shown.length === 0) return;
    greeted.current = true;
    const config = { useNativeDriver: Platform.OS !== "web", isInteraction: false };
    const greeting = Animated.stagger(55, wave.slice(0, shown.length).map(value => Animated.sequence([
      Animated.timing(value, { toValue: 1, duration: 135, ...config }),
      Animated.spring(value, { toValue: 0, damping: 18, stiffness: 270, ...config }),
    ])));
    greeting.start();
    return () => {
      greeting.stop();
      wave.forEach(value => value.setValue(0));
    };
  }, [active, reduced, shown.length, wave]);

  const score = rated ? formatScore(rating) : null;
  const label = [
    name, product?.dish.name, product && price, cuisines, address, getPlaceBudgetLabel(place.price, t),
    score ? t("home.card_score_aria", { score, count }) : null,
    flags?.has_promo && t("place_activity.pill_promo"), flags?.has_event && t("place_activity.pill_event"),
  ].filter(Boolean).join(", ");

  const onPill = () => {
    if (product || shown.length === 0) onOpenReviews();
    else setOpen((value) => !value);
  };

  const CardSurface = buttonOnly ? View : Pressable;
  const Photo = product ? Pressable : CardSurface;
  return (
    <View testID={`home-place-card-${place.id}`} style={{ width }}
      onLayout={onRestLayout ? (e) => onRestLayout(e.nativeEvent.layout.height - photoHeight) : undefined}>
      <View
        style={{
          borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.raised,
          paddingTop: CARD_FRAME, paddingHorizontal: CARD_FRAME, ...elevation.sm,
        }}
      >
        <Photo
          testID={`home-card-photo-${place.id}`}
          {...(buttonOnly && !product ? {} : { onPress: open ? () => setOpen(false) : openCard, accessibilityRole: "button" as const, accessibilityLabel: open ? t("home.card_faces_close") : label })}
          style={{ height: photoHeight, overflow: "hidden", borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md, backgroundColor: colors.brand.deep }}
        >
          {product ? (
            <DishVisualImage key={product.dish.id} image={product.visual ?? {source:product.photo,illustration:false}}
              onFailure={() => setUnavailable(ids => [...ids, product.dish.id])}
              style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }} />
          ) : (
            <HomePlaceCover key={place.id} place={place} index={index} width={width - 2 * (CARD_FRAME + 1)}
              height={photoHeight} insetTop={placement === "photo" ? CARD_FRAME + bandHeight : 0} />
          )}
          {placement === "photo" && !open ? (
            <View onLayout={e => setBandHeight(Math.ceil(e.nativeEvent.layout.height))}
              style={{ position: "absolute", top: CARD_FRAME, left: CARD_FRAME, right: CARD_FRAME }}>
              <PracticalBand place={place} distanceKm={distanceKm} placement="photo" />
            </View>
          ) : null}
          {open && !product ? (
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
                  const { badge, line, label: marks } = reviewAuthor(review, t);
                  const lift = rise[k]!;
                  return (
                    <Animated.View
                      key={review.id}
                      style={{
                        paddingLeft: k % 2 ? spacing.md : 0, paddingRight: k % 2 ? 0 : spacing.md, opacity: lift,
                        transform: [
                          { translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [13, 0] }) },
                          { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) },
                          { rotate: TILTS[k % 3]! },
                        ],
                      }}
                    >
                      <Pressable
                        testID={`home-card-review-${review.id}`}
                        accessibilityRole="button"
                        accessibilityLabel={t("home.card_review_aria", { name: [review.spawter_display_name, marks].filter(Boolean).join(" · "), score: value === null ? "" : formatScore(value), lead })}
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
                            {badge ? <Text style={{ ...preset.overline, color: colors.brand.accent }}>{badge}</Text> : null}
                            {value !== null ? (
                              <View style={{ marginLeft: "auto", paddingVertical: 3, paddingHorizontal: 6, borderRadius: radius.md, backgroundColor: colors.surface.recommendation }}>
                                <Text style={{ ...preset.h3, textTransform: "none", letterSpacing: 0, fontSize: 14, lineHeight: 15, color: colors.text.primary }}>
                                  <Text style={{ fontSize: 12, color: colors.text.score }}>★</Text> {formatScore(value)}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          {line ? <Text style={{ ...preset.small, fontFamily: "Gotham-Medium", fontSize: 12, lineHeight: 14, color: colors.brand.deep }}>{line}</Text> : null}
                          {lead ? <Text numberOfLines={2} style={{ ...preset.small, fontSize: 13, lineHeight: 17, color: colors.text.primary }}>{lead}</Text> : null}
                        </View>
                      </Pressable>
                    </Animated.View>
                  );
                })}
              </View>
            </>
          ) : null}
        </Photo>

        {/* La légende : nom, type et adresse en entier, à 16 px du bord ; sa hauteur est celle de la plus longue du carrousel. */}
        <CardSurface
          testID={`home-card-legend-${place.id}`}
          {...(buttonOnly ? {} : { onPress: openCard, accessible: false })}
          onLayout={onLegendLayout ? (e: LayoutChangeEvent) => onLegendLayout(e.nativeEvent.layout.height) : undefined}
          style={{ minHeight: legendHeight, paddingTop: macaron / 2 + spacing.sm, paddingHorizontal: CARD_FRAME, paddingBottom: spacing.base }}
        >
          {product ? <View testID={`home-product-${product.dish.id}`} style={{ gap: spacing.xs, marginBottom: spacing.sm }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
              <View accessibilityLiveRegion="polite" style={{ flex: 1 }}>
                <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", fontSize: 18, color: colors.text.primary }}>{product.dish.name}</Text>
                <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{price}</Text>
              </View>
              {next ? <Pressable testID={`home-product-next-${place.id}`} accessibilityRole="button"
                accessibilityLabel={t("home.carousel_next") + " · " + next.dish.name}
                onPress={() => setSelected(next.dish.id)}
                style={{ minHeight: 44, minWidth: 44, paddingHorizontal: spacing.sm, borderRadius: radius.full,
                  flexDirection: "row", gap: spacing.xs, alignItems: "center", backgroundColor: colors.surface.subtle }}>
                <Text style={{ ...preset.small, color: colors.brand.deep }}>{t("home.carousel_position", { index: current + 1, total: options.length })}</Text>
                <Ico name="arrow-right" size={16} color={colors.brand.deep} />
              </Pressable> : null}
            </View>
            {quote ? <Pressable testID={`home-quote-${quote.id}`} accessibilityRole="button"
              onPress={() => social ? router.push({ pathname: "/bande/avis/[id]", params: { id: quote.id } }) : onOpenReviews()}
              style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44 }}>
              <ReviewFace url={quote.avatar} pose={mokaPose(quote.author, 0)} size={30} />
              <Text numberOfLines={3} style={{ ...preset.small, flex: 1, color: colors.text.primary }}>
                <Text style={{ fontFamily: "Gotham-Bold", color: colors.text.score }}>{[quote.author, reviewAuthor(quote,t).label].filter(Boolean).join(" · ")} </Text>
                « {reviewLead(quote.text)} »
              </Text>
              <Ico name="chevron-right" size={15} color={colors.brand.deep} />
            </Pressable> : null}
          </View> : null}
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.sm }}>
            <Text testID="home-card-name" style={{ ...preset.display, fontSize: narrow ? 24 : 28, lineHeight: narrow ? 26 : 30, letterSpacing: -0.5, flex: 1, minWidth: 0, color: colors.text.primary }}>
              {name}
            </Text>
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
          {bande ? <HomeCardReason item={item} hasGps={hasGps} /> : null}
          {/* Les deux boutons de la carte, sur la carte (03/12/2026) : la fiche, et le favori, à la place du
              bouton « sur la carte » (correction d'Alexandre du 04/12). Plus de rangée dessous : la note à visages
              ouvre déjà les avis. */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.md }}>
            <Pressable
              testID={`home-card-open-${place.id}`}
              accessibilityRole="button"
              accessibilityLabel={t("home.card_open_aria", { name })}
              onPress={openCard}
              style={({ pressed }) => ({ flex: 1, height: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm,
                borderRadius: radius.full, backgroundColor: colors.brand.deep, opacity: pressed ? 0.85 : 1 })}
            >
              <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", fontSize: 15, lineHeight: 18, color: colors.text.inverse }}>{t("home.card_open")}</Text>
              <Ico name="arrow-right" size={17} color={colors.text.inverse} />
            </Pressable>
            <OutingActions key={product?.dish.id ?? place.id} placeId={place.id} onHomeCard homeCardSize={48}
              {...(product ? { dish: product.dish, name: product.dish.name + " · " + name } : { name })} />
          </View>
        </CardSurface>

        {/* L'axe du bord bas de la photo : le macaron à gauche ; à droite, le coup de cœur puis la note à visages
            (le cœur se pose à gauche de la note, correction d'Alexandre du 04/12). */}
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute", left: CARD_FRAME * 2, right: CARD_FRAME * 2, top: CARD_FRAME + photoHeight - macaron / 2, height: macaron,
            flexDirection: "row", alignItems: "center", justifyContent: "space-between",
          }}
        >
          <View style={{ width: macaron, height: macaron }}>
            <PlaceMacaron place={place} size={macaron} />
          </View>
          <View pointerEvents="box-none" style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <MacaronHeart placeId={place.id} name={name} />
          {rated || shown.length > 0 ? (
            <Pressable
              testID={`home-card-faces-${place.id}`}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              accessibilityLabel={score
                ? t(open ? "home.card_faces_close_aria" : !product && shown.length ? "home.card_faces_open_aria" : "home.card_faces_fiche_aria", { score, count })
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
              {product ? <Ico name="chevron-right" size={16} color={colors.brand.deep} /> : <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
                <Ico name="chevron-up" size={16} color={colors.brand.deep} />
              </View>}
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

    </View>
  );
}
