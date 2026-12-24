import { MotionPressable } from "../../motion";
import { Platform, Share, Text } from "react-native";
import { useTranslation } from "react-i18next";
import * as Application from "expo-application";
import { channel } from "expo-updates";

import { useTheme } from "../../theme/ThemeProvider";

// Le numéro Android concerne l'installation. La révision suit le code JS livré.
// Un aperçu ou un APK autonome ne doit pas se présenter comme une version Play.
const playReleases = [
  { channel: "production", version: "1.2.0", code: "64", patch: 4, label: "profile.build_public" },
  { channel: "beta", version: "1.2.0-beta.6", code: "106", patch: 5, label: "profile.build_closed_beta" },
] as const;

export function BuildBadge({ onCopied }: { onCopied?: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const version = Application.nativeApplicationVersion?.trim();
  const n = Application.nativeBuildVersion?.trim();
  const release = Platform.OS === "android" && Application.applicationId === "com.upgraders.spawt"
    ? playReleases.find(item => item.channel === channel && item.version === version && item.code === n)
    : undefined;

  // Une date de compilation embarquée ne donne pas la date du correctif.
  const label = release
    ? t(release.label, { version, n, patch: release.patch })
    : !version || Application.applicationId === "host.exp.exponent"
      ? t("profile.build_unavailable")
      : n ? t("profile.build_format", { version, n }) : t("profile.build_version", { version });

  const onCopy = () => {
    void Share.share({ message: label })
      .then(result => {
        if (result.action === Share.sharedAction) onCopied?.();
      })
      .catch((err: unknown) => {
        if (__DEV__) console.warn("[BuildBadge] share failed", err);
      });
  };

  return (
    <MotionPressable
      onPress={onCopy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={t("profile.build_copied")}
      style={({ pressed }) => ({
        paddingVertical: theme.spacing.sm,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Text
        style={{
          ...theme.typography.preset.overline,
          color: theme.colors.text.tertiary,
        }}
      >
        {t("profile.about_title")}
      </Text>
      <Text
        style={{
          ...theme.typography.preset.small,
          color: theme.colors.text.secondary,
          marginTop: 2,
        }}
        selectable
      >
        {label}
      </Text>
    </MotionPressable>
  );
}
