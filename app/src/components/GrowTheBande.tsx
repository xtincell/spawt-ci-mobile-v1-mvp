import { Pressable, Share, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { Ico } from "./primitives/Ico";

/** Le lien officiel : c'est lui qu'on partage, et c'est là que se télécharge l'app. */
const SITE_URL = "https://spawt.online";

/**
 * Publicité maison sur l'accueil : inviter à faire connaître SPAWT.
 * Elle ouvre la feuille de partage du téléphone (WhatsApp, messages, copie du lien…),
 * sans dépendre d'une application en particulier.
 */
export function GrowTheBande() {
  const theme = useTheme();
  const { t } = useTranslation();
  const onShare = () => {
    void Share.share({ message: t("home.grow_share_message", { url: SITE_URL }) }).catch(() => undefined);
  };
  return (
    <View
      testID="home-grow-the-bande"
      style={{
        margin: theme.spacing.base,
        padding: theme.spacing.base,
        gap: theme.spacing.sm,
        borderRadius: theme.radius.card,
        backgroundColor: theme.colors.brand.accent,
      }}
    >
      <Text style={{ ...theme.typography.preset.caption, color: theme.colors.text.inverseSecondary }}>
        {t("home.grow_context")}
      </Text>
      <Text accessibilityRole="header" style={{ ...theme.typography.preset.h2, color: theme.colors.text.inverse }}>
        {t("home.grow_title")}
      </Text>
      <Text style={{ ...theme.typography.preset.body, color: theme.colors.text.inverse }}>
        {t("home.grow_body")}
      </Text>
      <Pressable
        testID="home-grow-share"
        accessibilityRole="button"
        accessibilityLabel={t("home.grow_cta")}
        onPress={onShare}
        style={({ pressed }) => ({
          alignSelf: "flex-start",
          minHeight: 44,
          flexDirection: "row",
          alignItems: "center",
          gap: theme.spacing.sm,
          paddingHorizontal: theme.spacing.base,
          borderRadius: theme.radius.full,
          backgroundColor: theme.colors.surface.raised,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <Ico name="share" size={18} color={theme.colors.brand.accent} />
        <Text style={{ ...theme.typography.preset.body, color: theme.colors.brand.accent }}>
          {t("home.grow_cta")}
        </Text>
      </Pressable>
    </View>
  );
}
