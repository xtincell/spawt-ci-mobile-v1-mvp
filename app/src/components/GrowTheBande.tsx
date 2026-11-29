import { Pressable, Share, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { SEED_BADGE_CATALOGUE } from "../data/seed/progression";
import { mokaSaysOnReturn } from "../lib/moka-says";
import { CatMark } from "./brand/CatMark";
import { Ico } from "./primitives/Ico";

/** Le lien officiel : c'est lui qu'on partage, et c'est là que se télécharge l'app. */
const SITE_URL = "https://spawt.online";
/** Moka dépasse de la carte par le haut (maquette validée) : 104 px de haut, 56 au-dessus du bord. */
const MOKA_SIZE = 104;
const MOKA_RISE = 56;

/**
 * Publicité maison sur l'accueil : inviter à faire connaître SPAWT.
 * Elle ouvre la feuille de partage du téléphone (WhatsApp, messages, copie du lien…),
 * sans dépendre d'une application en particulier. La récompense annoncée est le badge
 * « Bouche à Oreille » du catalogue, à son seuil réel : rien n'est promis qui n'existe pas.
 */
export function GrowTheBande() {
  const theme = useTheme();
  const { colors, spacing, radius, typography: { preset } } = theme;
  const { t } = useTranslation();
  const badge = SEED_BADGE_CATALOGUE.find((entry) => entry.code === "bouche_a_oreille" && entry.condition_type === "parrainages");
  const onShare = () => {
    void Share.share({ message: t("home.grow_share_message", { url: SITE_URL }) })
      .then((result) => {
        if (result.action !== Share.dismissedAction) mokaSaysOnReturn(t("moka.shared_app"), "merci");
      })
      .catch(() => undefined);
  };
  return (
    <View testID="home-grow-the-bande" style={{ marginHorizontal: spacing.base, marginTop: spacing.lg + MOKA_RISE, marginBottom: spacing.base }}>
      <View
        style={{
          paddingTop: spacing.lg, paddingHorizontal: spacing.base, paddingBottom: spacing.base, gap: spacing.base,
          borderRadius: radius.lg, backgroundColor: colors.brand.deep,
        }}
      >
        <View style={{ gap: spacing.sm }}>
          <View style={{ paddingRight: MOKA_SIZE - spacing.base, gap: spacing.sm }}>
            <Text style={{ ...preset.caption, fontFamily: "Gotham-Bold", letterSpacing: 0.88, color: colors.brand.honey }}>
              {t("home.grow_context")}
            </Text>
            <Text accessibilityRole="header" style={{ ...preset.display, fontSize: 32, lineHeight: 35, letterSpacing: -0.6, color: colors.text.inverse }}>
              {t("home.grow_title")}
              <Text accessible={false} style={{ color: colors.brand.honey }}>.</Text>
            </Text>
          </View>
          <Text style={{ ...preset.body, fontFamily: "Gotham-Medium", fontSize: 18, lineHeight: 24, color: colors.text.inverse }}>
            {t("home.grow_invite_lead")}{" "}
            <Text style={{ fontFamily: "Gotham-Bold", color: colors.brand.honey }}>{t("home.grow_invite_who")}</Text>
          </Text>
          <Text style={{ ...preset.body, lineHeight: 20, color: colors.text.inverse, opacity: 0.86 }}>
            {t("home.grow_body")}
          </Text>
        </View>

        <View style={{ gap: spacing.md, paddingTop: spacing.base, borderTopWidth: 1, borderTopColor: colors.brand.accent }}>
          <Pressable
            testID="home-grow-share"
            accessibilityRole="button"
            accessibilityLabel={t("home.grow_cta")}
            onPress={onShare}
            style={({ pressed }) => ({
              minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm,
              paddingHorizontal: spacing.base, borderRadius: 14, backgroundColor: colors.brand.honey, opacity: pressed ? 0.85 : 1,
            })}
          >
            <Ico name="share" size={18} color={colors.text.onBrand} />
            <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", lineHeight: 18, color: colors.text.onBrand }}>
              {t("home.grow_cta")}
            </Text>
          </Pressable>
          {badge && typeof badge.threshold === "number" ? (
            <View
              testID="home-grow-badge"
              style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, padding: spacing.md, borderRadius: radius.base, backgroundColor: colors.brand.accent }}
            >
              <Ico name="ribbon" size={18} color={colors.brand.honey} />
              <Text style={{ ...preset.small, fontSize: 13, lineHeight: 18, flex: 1, color: colors.text.inverse }}>
                {t("home.grow_badge_lead", { count: badge.threshold })}{" "}
                <Text style={{ fontFamily: "Gotham-Bold" }}>{t(badge.title_key)}</Text>.
              </Text>
            </View>
          ) : null}
        </View>
      </View>
      <CatMark pose="partage" size={MOKA_SIZE} style={{ position: "absolute", top: -MOKA_RISE, right: spacing.sm }} />
    </View>
  );
}
