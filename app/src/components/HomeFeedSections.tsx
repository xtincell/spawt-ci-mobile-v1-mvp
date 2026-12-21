import { type ReactNode } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import type { PlaceWithScore } from "../lib/matching";
import { PlaceListRow } from "./PlaceListRow";
import { useBandeNotes, type BandeNote } from "../lib/bande-note";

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

export function BestRated({ ranked, onPlacePress, onDecide }: {
  ranked: readonly PlaceWithScore[];
  onPlacePress: (item: PlaceWithScore) => void;
  buttonOnly?: boolean;
  /** Ouvre le mode Rapide. */
  onDecide?: (() => void) | undefined;
}) {
  const { spacing } = useTheme();
  const { t } = useTranslation();
  const noteOf = useBandeNotes(ranked.map((item) => item.adn));
  const rows = selectBestRated(ranked, noteOf);
  if (rows.length === 0) return null;
  return (
    <View testID="home-best-rated" style={{ paddingHorizontal: spacing.base, paddingTop: spacing.lg, gap: spacing.sm }}>
      <SectionHead
        icon="star"
        title={t("home.best_rated")}
        action={onDecide ? <SectionLink testID="home-best-rated-decide" label={t("home.best_rated_link")} onPress={onDecide} /> : undefined}
      />
      <View style={{gap:12}}>
        {rows.map(item => {
          const { place } = item;
          const rating = publicRating(item, noteOf);
          const cuisines = place.cuisine.filter((code) => code !== "autre").slice(0, 2)
            .map((code) => t(`cuisine.${code}`, { defaultValue: code.replace(/_/g, " ") })).join(" · ");
          return <PlaceListRow key={place.id} place={place} testID={"home-best-rated-"+place.id}
            score={rating} count={item.adn.total_reviews} detail={place.editorial_profile?.specialties?.trim() || cuisines}
            onPress={()=>onPlacePress(item)}/>;
        })}
      </View>
    </View>
  );
}
