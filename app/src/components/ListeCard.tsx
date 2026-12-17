// Story 3.6 — variant compact de PlaceCard pour la liste favoris.
// Vignette, identité du lieu et marque-page pour les lieux enregistrés.

import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { FicheButton } from "./place/FicheButton";
import { PlaceCover } from "./PlaceCover";
import { Ico } from "./primitives/Ico";
import { Stars } from "./primitives/Stars";
import { Chip } from "./primitives/Chip";
import { PlaceActivityPill } from "./PlaceActivityPill";
import type { PlaceWithAdn } from "../lib/data-source";
import type { PlaceActivityFlags } from "../lib/place-activity";
import { useBandeNote } from "../lib/bande-note";

interface Props {
  place: PlaceWithAdn;
  onPress: () => void;
  buttonOnly?: boolean;
  /** Si fourni, affiche un bouton "retirer des favoris" à droite. */
  onUnsave?: () => void;
  /** Pastille « Promo » / « Événement » (0049/0050) — chargée par LOT côté
   *  feed (flag `evenements-promos`). Absente → carte strictement identique. */
  activity?: PlaceActivityFlags | undefined;
}

export function ListeCard({ place, onPress, onUnsave, activity, buttonOnly = false }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  // Bêta (`beta-gout`) : la note des seuls avis réels ; drapeau éteint, celle de la 63.
  const bande = useBandeNote(place.adn);
  const ratingValue = bande ? bande.rating ?? 0 : place.rating_display;
  const hasRating =
    Number.isFinite(ratingValue) && ratingValue > 0;
  const cuisine = place.cuisine[0];
  const cuisineLabel = cuisine && cuisine !== "autre"
    ? t(`cuisine.${cuisine}`, { defaultValue: cuisine.replace(/_/g, " ") }) : "";

  const Surface = buttonOnly ? View : Pressable;
  return (
    <Surface
      {...(buttonOnly ? {} : { onPress, accessibilityRole: "button" as const, accessibilityLabel: place.name })}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: theme.spacing.base,
        paddingVertical: theme.spacing.base,
        paddingHorizontal: theme.spacing.base,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border.subtle,
        backgroundColor: theme.colors.surface.base,
      }}
    >
      <PlaceCover uri={place.cover_photo_url} compact style={{ width: 72, height: 72, borderRadius: theme.radius.md }} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          style={{ ...theme.typography.preset.h3, color: theme.colors.text.primary }}
          numberOfLines={2}
        >
          {place.name}
        </Text>
        <Text
          style={{
            ...theme.typography.preset.small,
            color: theme.colors.text.secondary,
            marginTop: 2,
          }}
          numberOfLines={2}
        >
          {place.location.neighborhood}
          {cuisineLabel ? ` · ${cuisineLabel}` : ""}
        </Text>
        <View
          style={{
            marginTop: theme.spacing.xs,
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            gap: theme.spacing.sm,
          }}
        >
          {hasRating ? (
            <Stars value={ratingValue} />
          ) : (
            <Chip label={t("home.card_to_spawt")} variant="default" />
          )}
          {/* Pastille discrète événements/promos — null si rien en cours. */}
          <PlaceActivityPill activity={activity} />
        </View>
      </View>
      {buttonOnly ? <FicheButton compact label={t("home.card_open")} onPress={onPress} accessibilityLabel={t("home.card_open_aria", { name: place.name })} /> : null}
      {onUnsave ? (
        <Pressable
          onPress={onUnsave}
          accessibilityRole="button"
          accessibilityLabel={t("list.remove_from_saved_aria")}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={{ padding: theme.spacing.xs }}
        >
          <Ico name="bookmark" size={24} filled color={theme.colors.brand.accent} />
        </Pressable>
      ) : null}
    </Surface>
  );
}
