// Build 57 — les éléments qui agrémentent le fil de l'accueil, entre ses sections, et sa fin.
// Les visuels viennent des planches d'accueil préparées par Alexandre (« Abidjan à la carte »,
// « À chacun son Palais », « Ce soir, à Marcory ») dans leur version allégée : trois images,
// 170 Ko en tout. L'accueil est une liste FINIE : `HomeFeedEnd` en est le dernier élément.

import { Image, Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { CatMark } from "./brand/CatMark";
import { Ico } from "./primitives/Ico";

const MAP_ART = require("../../assets/home/abidjan-a-la-carte.webp");
const PALAIS_ART = require("../../assets/home/a-chacun-son-palais.webp");
const EVENING_ART = require("../../assets/home/marcory-le-soir.webp");

/** Proportions de la maquette de la ville (1080 × 356). */
const MAP_ART_RATIO = 1080 / 356;

/** « Abidjan à la carte. » : la maquette de la ville, qui ouvre la carte SPAWT. */
export function HomeMapBanner({ city, onPress }: { city: string; onPress: () => void }) {
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  const title = t("home.banner_map_title", { city });
  return (
    <Pressable
      testID="home-banner-map"
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${t("home.banner_map_cta")}`}
      onPress={onPress}
      style={({ pressed }) => ({
        marginHorizontal: spacing.base, marginTop: spacing.lg, overflow: "hidden",
        borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.hairline,
        backgroundColor: colors.surface.paper, opacity: pressed ? 0.9 : 1,
      })}
    >
      <View style={{ padding: spacing.base, gap: spacing.xs }}>
        <Text accessibilityRole="header" style={{ ...preset.h1, lineHeight: 30, letterSpacing: -0.4, color: colors.brand.deep }}>
          {title}
          <Text accessible={false} style={{ color: colors.brand.primary }}>.</Text>
        </Text>
        <Text style={{ ...preset.body, lineHeight: 20, color: colors.text.secondary }}>{t("home.banner_map_body")}</Text>
      </View>
      {/* `height: undefined` : sans lui, l'image garde la hauteur de son fichier et ignore ses proportions. */}
      <Image accessible={false} source={MAP_ART} resizeMode="cover" style={{ width: "100%", height: undefined, aspectRatio: MAP_ART_RATIO }} />
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44, paddingHorizontal: spacing.base, backgroundColor: colors.brand.deep }}>
        <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", lineHeight: 18, color: colors.text.inverse }}>{t("home.banner_map_cta")}</Text>
        <Ico name="arrow-right" size={18} color={colors.brand.honey} />
      </View>
    </Pressable>
  );
}

/** « À chacun son Palais. » : la table d'un archétype, qui ouvre l'onglet Palais. */
export function HomePalaisBanner({ onPress }: { onPress: () => void }) {
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  return (
    <Pressable
      testID="home-banner-palais"
      accessibilityRole="button"
      accessibilityLabel={`${t("home.banner_palais_title")}. ${t("home.banner_palais_cta")}`}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row", alignItems: "stretch", minHeight: 136,
        marginHorizontal: spacing.base, marginTop: spacing.sm, overflow: "hidden",
        borderRadius: radius.lg, backgroundColor: colors.brand.deep, opacity: pressed ? 0.9 : 1,
      })}
    >
      <View style={{ flex: 1, minWidth: 0, justifyContent: "center", gap: spacing.sm, padding: spacing.base }}>
        <Text accessibilityRole="header" style={{ ...preset.h1, fontSize: 24, lineHeight: 28, letterSpacing: -0.4, color: colors.text.inverse }}>
          {t("home.banner_palais_title")}
          <Text accessible={false} style={{ color: colors.brand.honey }}>.</Text>
        </Text>
        <Text style={{ ...preset.small, fontSize: 13, lineHeight: 18, color: colors.text.inverse, opacity: 0.86 }}>{t("home.banner_palais_body")}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
          <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", fontSize: 13, lineHeight: 16, color: colors.brand.honey }}>{t("home.banner_palais_cta")}</Text>
          <Ico name="arrow-right" size={16} color={colors.brand.honey} />
        </View>
      </View>
      <Image accessible={false} source={PALAIS_ART} resizeMode="cover" style={{ width: 124, height: "100%" }} />
    </Pressable>
  );
}

const END_ART_HEIGHT = 150;
const END_MOKA = 88;

/**
 * Fin de l'accueil. La liste s'arrête ici : pour aller plus loin, la recherche et la carte.
 * Rien ne se charge en dessous.
 */
export function HomeFeedEnd({ onSearch, onMap }: { onSearch: () => void; onMap: () => void }) {
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  const action = { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, minHeight: 48, paddingHorizontal: spacing.md, borderRadius: 14 } as const;
  const actionText = { ...preset.body, fontFamily: "Gotham-Bold", lineHeight: 18 } as const;
  return (
    <View
      testID="home-feed-end"
      style={{
        marginHorizontal: spacing.base, marginTop: spacing.lg, marginBottom: spacing.base, overflow: "hidden",
        borderRadius: radius.lg, backgroundColor: colors.brand.deep,
      }}
    >
      <Image accessible={false} source={EVENING_ART} resizeMode="cover" style={{ width: "100%", height: END_ART_HEIGHT }} />
      <View style={{ padding: spacing.base, gap: spacing.sm }}>
        <Text accessibilityRole="header" style={{ ...preset.display, fontSize: 28, lineHeight: 32, letterSpacing: -0.5, paddingRight: END_MOKA, color: colors.text.inverse }}>
          {t("home.feed_end_title")}
          <Text accessible={false} style={{ color: colors.brand.honey }}>.</Text>
        </Text>
        <Text style={{ ...preset.body, lineHeight: 20, color: colors.text.inverse, opacity: 0.86 }}>{t("home.feed_end_body")}</Text>
        <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm }}>
          <Pressable testID="home-feed-end-search" accessibilityRole="button" accessibilityLabel={t("home.feed_end_search")} onPress={onSearch}
            style={({ pressed }) => ({ ...action, flex: 1.2, backgroundColor: colors.brand.honey, opacity: pressed ? 0.85 : 1 })}>
            <Ico name="search" size={18} color={colors.text.onBrand} />
            <Text numberOfLines={1} style={{ ...actionText, color: colors.text.onBrand }}>{t("home.feed_end_search")}</Text>
          </Pressable>
          <Pressable testID="home-feed-end-map" accessibilityRole="button" accessibilityLabel={t("home.feed_end_map")} onPress={onMap}
            style={({ pressed }) => ({ ...action, flex: 1, borderWidth: 1.5, borderColor: colors.text.inverse, opacity: pressed ? 0.7 : 1 })}>
            <Ico name="map" size={18} color={colors.text.inverse} />
            <Text numberOfLines={1} style={{ ...actionText, color: colors.text.inverse }}>{t("home.feed_end_map")}</Text>
          </Pressable>
        </View>
      </View>
      <CatMark pose="cherche" size={END_MOKA} style={{ position: "absolute", right: spacing.md, top: END_ART_HEIGHT - END_MOKA + 28 }} />
    </View>
  );
}
