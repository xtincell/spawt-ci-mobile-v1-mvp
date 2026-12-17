import { useState, type ReactNode } from "react";
import { Image, Pressable, Text, View, useWindowDimensions } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import type { PlaceWithScore } from "../lib/matching";
import { placeInitial } from "./place/PlaceMacaron";
import { PlaceRatingBadge, formatRating } from "./place/PlaceRatingBadge";
import { placeDisplayName } from "../lib/place-name";
import { useBandeNotes, type BandeNote } from "../lib/bande-note";

/** Les blocs de note de la liste ont tous la même largeur, chiffre ou « À spawter » (demande d'Alexandre du 07/12/2026). */
const RATING_COLUMN = 92;
import { Ico, type IconName } from "./primitives/Ico";

/** Combien de lieux la section « Les mieux notés » montre. */
const BEST_RATED_COUNT = 3;

/**
 * Titre de section du fil : une pastille illustrée, légèrement inclinée, devant le titre
 * (les « sceaux » de la maquette validée), et un lien d'action facultatif à droite.
 */
export function SectionHead({ icon, title, pine = false, action }: {
  icon: IconName;
  title: string;
  /** Pastille verte à picto doré, au lieu de dorée à picto vert. */
  pine?: boolean;
  action?: ReactNode;
}) {
  const { colors, spacing, elevation, typography: { preset } } = useTheme();
  // Écran étroit : comme dans la maquette, la pastille s'efface pour que le titre tienne sur une ligne.
  const narrow = useWindowDimensions().width < 360;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md, minHeight: 44 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flex: 1, minWidth: 0 }}>
        {narrow ? null : <View
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          testID="section-seal"
          style={{
            width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center",
            borderWidth: 2, borderColor: colors.surface.base,
            backgroundColor: pine ? colors.brand.deep : colors.brand.honey,
            transform: [{ rotate: "-8deg" }], ...elevation.sm,
          }}
        >
          <Ico name={icon} size={16} filled color={pine ? colors.brand.honey : colors.brand.deep} />
        </View>}
        <Text accessibilityRole="header" style={{ ...preset.h2, fontSize: narrow ? 20 : 22, lineHeight: narrow ? 24 : 26, flexShrink: 1, color: colors.brand.deep }}>
          {title}
        </Text>
      </View>
      {action}
    </View>
  );
}

/** Lien souligné à droite d'un titre de section (« Décider vite », « Voir la carte »). */
export function SectionLink({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  const { colors, typography: { preset } } = useTheme();
  return (
    <Pressable accessibilityRole="button" testID={testID} onPress={onPress} hitSlop={{ left: 8, right: 8 }}
      style={{ minHeight: 44, justifyContent: "center", flexShrink: 0 }}>
      <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", fontSize: 13, lineHeight: 16, color: colors.brand.accent, textDecorationLine: "underline" }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Vignette d'une ligne : la photo du lieu, sinon son initiale (jamais une photo d'illustration). */
function RowThumb({ uri, name }: { uri: string | null | undefined; name: string }) {
  const { colors, radius, typography: { preset } } = useTheme();
  const [failed, setFailed] = useState<string | null>(null);
  const photo = uri?.trim();
  const frame = { width: 56, height: 56, borderRadius: radius.base, overflow: "hidden", alignItems: "center", justifyContent: "center" } as const;
  return photo && photo !== failed ? (
    <View style={{ ...frame, backgroundColor: colors.surface.subtle }}>
      <Image accessible={false} source={{ uri: photo }} resizeMode="cover" onError={() => setFailed(photo)} style={{ width: "100%", height: "100%" }} />
    </View>
  ) : (
    <View testID="home-row-initial" style={{ ...frame, backgroundColor: colors.brand.deep }}>
      <Text style={{ ...preset.h1, fontSize: 24, lineHeight: 28, color: colors.brand.honey }}>{placeInitial(name)}</Text>
    </View>
  );
}

/** Bêta (`beta-gout`) : la note des seuls avis réels ; `null` = lecture de la 63. */
type NoteOf = ((adn: PlaceWithScore["adn"]) => BandeNote) | null;

function publicRating(item: PlaceWithScore, noteOf: NoteOf = null): number | null {
  if (noteOf) return noteOf(item.adn).rating;
  const { total_reviews: count, weighted_rating: rating } = item.adn;
  return Number.isInteger(count) && count > 0 && Number.isFinite(rating) && rating >= 1 && rating <= 5 ? rating : null;
}

/**
 * Les lieux les mieux notés par la Bande, puis ceux qui attendent leur premier avis.
 * Seules les notes issues d'avis publics comptent ; sans aucun lieu noté, la section n'a pas lieu d'être.
 */
export function selectBestRated(ranked: readonly PlaceWithScore[], noteOf: NoteOf = null): PlaceWithScore[] {
  const rated = ranked.filter((item) => publicRating(item, noteOf) !== null)
    .sort((a, b) => publicRating(b, noteOf)! - publicRating(a, noteOf)! || b.adn.total_reviews - a.adn.total_reviews);
  if (rated.length === 0) return [];
  const waiting = ranked.filter((item) => publicRating(item, noteOf) === null);
  return [...rated, ...waiting].slice(0, BEST_RATED_COUNT);
}

export function BestRated({ ranked, onPlacePress, onDecide, buttonOnly = false }: {
  ranked: readonly PlaceWithScore[];
  onPlacePress: (item: PlaceWithScore) => void;
  buttonOnly?: boolean;
  /** Ouvre le mode Rapide. */
  onDecide?: (() => void) | undefined;
}) {
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  const noteOf = useBandeNotes(ranked.map((item) => item.adn));
  const rows = selectBestRated(ranked, noteOf);
  const Surface = buttonOnly ? View : Pressable;
  if (rows.length === 0) return null;
  return (
    <View testID="home-best-rated" style={{ paddingHorizontal: spacing.base, paddingTop: spacing.lg, gap: spacing.sm }}>
      <SectionHead
        icon="star"
        title={t("home.best_rated")}
        action={onDecide ? <SectionLink testID="home-best-rated-decide" label={t("home.best_rated_link")} onPress={onDecide} /> : undefined}
      />
      <View>
        {rows.map((item, index) => {
          const { place } = item;
          const rating = publicRating(item, noteOf);
          const cuisines = place.cuisine.filter((code) => code !== "autre").slice(0, 2)
            .map((code) => t(`cuisine.${code}`, { defaultValue: code.replace(/_/g, " ") })).join(" · ");
          const line = place.editorial_profile?.specialties?.trim()
            || [cuisines, place.location.neighborhood?.trim()].filter(Boolean).join(" · ");
          return (
            <Surface
              key={place.id}
              testID={`home-best-rated-${place.id}`}
              {...(buttonOnly ? {} : {
                accessibilityRole: "button" as const,
                accessibilityLabel: [placeDisplayName(place), line, rating !== null ? formatRating(rating) + "/5" : t("home.card_to_spawt")].filter(Boolean).join(", "),
                onPress: () => onPlacePress(item),
              })}
              style={{
                flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 72, paddingVertical: spacing.sm,
                borderTopWidth: index ? 1 : 0, borderTopColor: colors.border.hairline,
              }}
            >
              <RowThumb uri={place.cover_photo_url} name={place.name} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ ...preset.h2, fontSize: 16, lineHeight: 20, color: colors.brand.deep }}>{placeDisplayName(place)}</Text>
                {line ? <Text numberOfLines={2} style={{ ...preset.small, fontSize: 13, lineHeight: 18, color: colors.text.secondary }}>{line}</Text> : null}
              </View>
              {rating !== null ? <View testID="home-best-rated-score" style={{ width: RATING_COLUMN }}><PlaceRatingBadge score={rating} compact fill /></View> : (
                <View testID="home-best-rated-score" style={{ width: RATING_COLUMN, alignItems: "center", paddingVertical: 4, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border.hairline }}>
                  <Text numberOfLines={1} style={{ ...preset.small, fontFamily: "Gotham-Medium", lineHeight: 16, color: colors.text.secondary }}>{t("home.card_to_spawt")}</Text>
                </View>
              )}
              {buttonOnly ? (
                <SectionLink label={t("betaHome.open_short")} onPress={() => onPlacePress(item)} />
              ) : <Ico name="chevron-right" size={16} color={colors.text.tertiary} />}
            </Surface>
          );
        })}
      </View>
    </View>
  );
}
