import { useState } from "react";
import { Image, Pressable, Text, View, useWindowDimensions, type LayoutChangeEvent } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { getPlaceBudgetLabel, getPlaceBudgetParts } from "../lib/format-price";
import type { PlaceWithScore } from "../lib/matching";
import type { PlaceActivityMap } from "../lib/place-activity";
import { PlaceActivityPill } from "./PlaceActivityPill";
import { OutingActions } from "./OutingActions";
import { EditorialArtwork } from "./EditorialArtwork";
import { MacaronHeart, PlaceMacaron } from "./place/PlaceMacaron";
import { PlaceRatingBadge } from "./place/PlaceRatingBadge";
import { usePlaceFacts, type FactTone } from "./place/place-facts";
import { Ico } from "./primitives/Ico";

const MACARON = 72;
/** Le macaron mord de 40 px sur la photo (maquette validée). */
const MACARON_OVERLAP = 40;

/**
 * Hauteur de la photo : un bandeau, qui se tasse sur les écrans courts pour que la carte
 * et ses deux boutons remontent le plus possible au-dessus de la barre du bas.
 */
export function homeCardCoverHeight(cardWidth: number, windowHeight = 900): number {
  if (windowHeight < 960) return 88;
  return Math.max(88, Math.min(150, Math.round(Math.min(cardWidth / 3, windowHeight * 0.115))));
}

interface Props {
  item: PlaceWithScore;
  index: number;
  width: number;
  /** La position du spawter est une vraie position GPS : seul cas où un trajet est donné. */
  hasGps: boolean;
  onPress: () => void;
  activity?: PlaceActivityMap | undefined;
  /** Hauteur commune du bloc « nom » sur tout le carrousel : les zones suivantes restent alignées. */
  nameHeight?: number | undefined;
  onNameLayout?: ((height: number) => void) | undefined;
  /** Même principe pour la zone des spécialités : une ligne si aucune carte n'en demande deux. */
  specHeight?: number | undefined;
  onSpecLayout?: ((height: number) => void) | undefined;
  /** Écran court : mêmes zones, mêmes textes, un peu moins d'air entre elles. */
  dense?: boolean;
}

/**
 * Carte de lieu de l'accueil : un seul gabarit pour tous les lieux. Six zones toujours
 * présentes, dans le même ordre — photo, identité, spécialités, trois repères, prix,
 * deux actions. Une donnée manquante garde sa place et invite à spawter : aucune note,
 * aucun prix, aucun horaire n'est jamais inventé.
 */
export function HomePlaceCard({ item, index, width, hasGps, onPress, activity, nameHeight, onNameLayout, specHeight, onSpecLayout, dense = false }: Props) {
  const theme = useTheme();
  const { colors, spacing, radius, typography: { preset } } = theme;
  const { t } = useTranslation();
  const router = useRouter();
  const { place, adn } = item;
  const coverHeight = homeCardCoverHeight(width, useWindowDimensions().height);

  const cover = place.cover_photo_url?.trim();
  const [failedCover, setFailedCover] = useState<string | null>(null);
  const hasPhoto = Boolean(cover && cover !== failedCover);

  const neighborhood = place.location.neighborhood?.trim() || place.location.city?.trim();
  const cuisines = place.cuisine.filter((code) => code !== "autre").slice(0, 2)
    .map((code) => t(`cuisine.${code}`, { defaultValue: code.replace(/_/g, " ") })).join(" · ");
  const specialties = place.editorial_profile?.specialties?.trim() || place.editorial_profile?.identity?.trim();

  const publicCount = adn.total_reviews;
  const rated = Number.isInteger(publicCount) && publicCount > 0 &&
    Number.isFinite(adn.weighted_rating) && adn.weighted_rating >= 1 && adn.weighted_rating <= 5;
  const score = rated ? adn.weighted_rating.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + "/5" : null;

  const price = getPlaceBudgetParts(place.price, t);
  const estimated = !(typeof place.price.avg_ticket_xof === "number" && place.price.avg_ticket_xof >= 1);
  const facts = usePlaceFacts(place, hasGps && Number.isFinite(item.distance_km) ? item.distance_km : null);
  const flags = activity?.[place.id];

  // Ce que la carte dit d'une traite à un lecteur d'écran : nom, type, quartier, prix, note.
  const label = [
    place.name, cuisines, neighborhood, getPlaceBudgetLabel(place.price, t), score,
    rated ? t("place.bande_review_count", { count: publicCount }) : null,
    flags?.has_promo && t("place_activity.pill_promo"), flags?.has_event && t("place_activity.pill_event"),
  ].filter(Boolean).join(", ");

  const tone = (kind: FactTone, part: "icon" | "main" | "sub") => {
    if (kind === "soon") return colors.text.tertiary;
    if (kind === "open" && part !== "sub") return colors.state.success;
    if (kind === "closed" && part !== "sub") return colors.state.closed;
    return part === "main" ? colors.brand.deep : part === "icon" ? colors.brand.accent : colors.text.secondary;
  };
  const air = dense ? spacing.sm : 10;
  const rule = { borderTopWidth: 1, borderTopColor: colors.border.hairline, marginTop: air, paddingTop: air } as const;
  const action = { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, minHeight: dense ? 44 : 48, paddingHorizontal: spacing.md, borderRadius: 14 } as const;
  const actionText = { ...preset.body, fontFamily: "Gotham-Bold", lineHeight: 18 } as const;

  return (
    <View
      testID={`home-place-card-${place.id}`}
      style={{
        width, overflow: "hidden", borderRadius: radius.lg, backgroundColor: colors.surface.paper,
        borderWidth: 1, borderColor: colors.border.hairline,
      }}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}
      >
        <View style={{ width: "100%", height: coverHeight, overflow: "hidden", backgroundColor: colors.surface.subtle }}>
          {hasPhoto && cover ? (
            <Image
              source={{ uri: cover }}
              onError={() => setFailedCover(cover)}
              resizeMode="cover"
              style={{ width: "100%", height: "100%" }}
              accessible={false}
            />
          ) : <EditorialArtwork alternate={index % 2 !== 0} />}
          {flags?.has_event || flags?.has_promo ? (
            <View style={{
              position: "absolute", top: spacing.md, left: spacing.md,
              backgroundColor: colors.surface.raised, borderRadius: radius.full, padding: spacing.xs,
            }}>
              <PlaceActivityPill activity={flags} />
            </View>
          ) : null}
        </View>

        <View style={{ paddingHorizontal: spacing.base }}>
          <View style={{ width: MACARON, height: MACARON, marginTop: -MACARON_OVERLAP, marginBottom: dense ? 6 : spacing.sm }}>
            <PlaceMacaron place={place} size={MACARON} />
          </View>

          {/* Nom à gauche, note à droite ; dessous, type à gauche, nombre d'avis à droite. */}
          <View
            onLayout={onNameLayout ? (e: LayoutChangeEvent) => onNameLayout(e.nativeEvent.layout.height) : undefined}
            style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.md, minHeight: nameHeight }}
          >
            <Text
              numberOfLines={2}
              style={{ ...preset.h1, fontSize: 28, lineHeight: 30, letterSpacing: -0.5, flex: 1, minWidth: 0, color: colors.brand.deep }}
            >
              {place.name}
            </Text>
            {rated ? <PlaceRatingBadge score={adn.weighted_rating} /> : (
              <View style={{ paddingVertical: 5, paddingHorizontal: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border.hairline }}>
                <Text style={{ ...preset.small, fontFamily: "Gotham-Medium", color: colors.text.secondary }}>{t("home.card_to_spawt")}</Text>
              </View>
            )}
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: 6, minHeight: 16 }}>
            <Text
              numberOfLines={1}
              style={{ ...preset.caption, fontFamily: "Gotham-Bold", fontSize: 12, lineHeight: 16, letterSpacing: 0.96, flex: 1, minWidth: 0,
                color: cuisines ? colors.brand.accent : colors.text.tertiary }}
            >
              {cuisines || t("home.card_kind_soon")}
            </Text>
            <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", fontSize: 13, lineHeight: 16, color: colors.brand.accent }}>
              {rated ? t("home.card_reviews", { count: publicCount }) : t("home.card_first_review")}
            </Text>
          </View>

          <Text
            numberOfLines={2}
            onLayout={onSpecLayout ? (e: LayoutChangeEvent) => onSpecLayout(e.nativeEvent.layout.height) : undefined}
            style={{ ...preset.body, fontSize: 15, lineHeight: 22, marginTop: air, minHeight: specHeight ?? 22,
              color: specialties ? colors.text.secondary : colors.text.tertiary }}
          >
            {specialties || t("home.card_specialties_soon")}
          </Text>

          <View style={{ ...rule, gap: dense ? spacing.xs : 6 }}>
            {facts.map((fact) => (
              <View key={fact.key} style={{ flexDirection: "row", alignItems: "center", gap: 7, minHeight: 20 }}>
                <Ico name={fact.icon} size={18} color={tone(fact.tone, "icon")} />
                <Text numberOfLines={1} style={{ ...preset.body, lineHeight: 20, flexShrink: 1, color: tone(fact.tone, "sub") }}>
                  <Text style={{ fontFamily: "Gotham-Bold", color: tone(fact.tone, "main") }}>{fact.main}</Text>
                  {fact.sub ? (fact.key === "area" || fact.tone === "closed" ? " · " : " ") + fact.sub : ""}
                </Text>
              </View>
            ))}
          </View>

          <View style={{ ...rule, gap: 2 }}>
            <Text numberOfLines={1} style={{ ...preset.small, fontFamily: "Gotham-Medium", lineHeight: 15, color: price ? colors.text.secondary : colors.text.tertiary }}>
              {price ? price.qualifier : t("place.budget_title")}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "flex-end", gap: spacing.xs, minHeight: 26 }}>
              <Text style={{ ...preset.h1, fontSize: price ? 24 : 18, lineHeight: 26, color: price ? colors.brand.deep : colors.text.tertiary }}>
                {price ? price.amount : t("place.budget_soon_amount")}
              </Text>
              {price ? (
                <Text style={{ ...preset.caption, fontFamily: "Gotham-Bold", lineHeight: 15, marginBottom: 3, color: colors.brand.accent }}>
                  {t("place.currency_short")}
                </Text>
              ) : null}
            </View>
            <Text numberOfLines={1} style={{ ...preset.small, lineHeight: 16, color: price ? colors.text.secondary : colors.text.tertiary }}>
              {!price ? t("place.budget_soon_note") : t(estimated ? "place.budget_basis_estimated_short" : "place.budget_basis")}
            </Text>
          </View>
        </View>
      </Pressable>

      {/* Deux actions à picto : la fiche (principale) et la carte (secondaire). */}
      <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: air, paddingHorizontal: spacing.base, paddingBottom: dense ? spacing.md : spacing.base }}>
        <Pressable
          testID={`home-card-open-${place.id}`}
          accessibilityRole="button"
          accessibilityLabel={t("home.card_open_aria", { name: place.name })}
          onPress={onPress}
          style={({ pressed }) => ({ ...action, flex: 1.9, backgroundColor: colors.brand.accent, opacity: pressed ? 0.85 : 1 })}
        >
          <Ico name="doc" size={18} color={colors.text.inverse} />
          <Text numberOfLines={1} style={{ ...actionText, color: colors.text.inverse }}>{t("home.card_open")}</Text>
        </Pressable>
        <Pressable
          testID={`home-card-map-${place.id}`}
          accessibilityRole="button"
          accessibilityLabel={t("home.card_map_aria", { name: place.name })}
          onPress={() => router.push({ pathname: "/(tabs)/carte", params: { lieu: place.id } })}
          style={({ pressed }) => ({ ...action, flex: 1, borderWidth: 1.5, borderColor: colors.brand.accent, opacity: pressed ? 0.7 : 1 })}
        >
          <Ico name="map" size={18} color={colors.brand.accent} />
          <Text numberOfLines={1} style={{ ...actionText, color: colors.brand.accent }}>{t("home.card_map")}</Text>
        </Pressable>
      </View>

      {/* Hors du bouton de la carte : le favori sur la photo, le coup de cœur sur le bord du macaron. */}
      <View style={{ position: "absolute", top: spacing.md, right: spacing.md }}>
        <OutingActions placeId={place.id} name={place.name} onHomeCard />
      </View>
      <View style={{ position: "absolute", left: spacing.base + MACARON - 16, top: coverHeight - MACARON_OVERLAP + MACARON - 34 }}>
        <MacaronHeart placeId={place.id} name={place.name} />
      </View>
    </View>
  );
}
