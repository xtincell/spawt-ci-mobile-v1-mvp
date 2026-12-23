import { MotionPressable } from "../motion";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { CatMark } from "./brand/CatMark";
import { useFlag } from "../store/feature-flags";
import { BETA_BUG_FLAG } from "../lib/bug-report";
import { BugReportButton } from "./BugReportButton";

/**
 * Écran plein affiché quand une page ne charge pas (réseau coupé, serveur muet, lieu introuvable).
 * Toujours une explication courte et une sortie : réessayer, revenir, ou signaler.
 * Bêta 2 (`beta-bug`) : « Signaler un bug » sur chaque écran d'erreur, à la place du lien d'aide.
 */
export function ErrorScreen({ title, body, onRetry, onBack, supportContext }: {
  title: string;
  body?: string;
  onRetry?: () => void;
  onBack?: () => void;
  /** Contexte transmis à l'écran d'aide ; absent → pas de lien d'aide. */
  supportContext?: string;
}) {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const betaBug = useFlag(BETA_BUG_FLAG);
  return (
    <View
      testID="error-screen"
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: theme.spacing["2xl"],
        gap: theme.spacing.base,
        backgroundColor: theme.colors.surface.base,
      }}
    >
      <CatMark pose="cherche" size={128} />
      <Text
        accessibilityRole="alert"
        style={{ ...theme.typography.preset.h2, color: theme.colors.text.primary, textAlign: "center" }}
      >
        {title}
      </Text>
      {body ? (
        <Text
          style={{
            ...theme.typography.preset.body,
            color: theme.colors.text.secondary,
            textAlign: "center",
            maxWidth: 300,
          }}
        >
          {body}
        </Text>
      ) : null}
      <View style={{ alignSelf: "stretch", gap: theme.spacing.sm, marginTop: theme.spacing.base }}>
        {onRetry ? (
          <MotionPressable
            testID="error-screen-retry"
            accessibilityRole="button"
            accessibilityLabel={t("common.retry")}
            onPress={onRetry}
            style={({ pressed }) => ({
              minHeight: 52,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: theme.radius.full,
              backgroundColor: theme.colors.brand.accent,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Text style={{ ...theme.typography.preset.body, color: theme.colors.text.inverse }}>
              {t("common.retry")}
            </Text>
          </MotionPressable>
        ) : null}
        {onBack ? (
          <MotionPressable
            testID="error-screen-back"
            accessibilityRole="button"
            accessibilityLabel={t("common.back")}
            onPress={onBack}
            style={({ pressed }) => ({
              minHeight: 52,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: theme.radius.full,
              borderWidth: 1,
              borderColor: theme.colors.border.subtle,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Text style={{ ...theme.typography.preset.body, color: theme.colors.text.primary }}>
              {t("common.back")}
            </Text>
          </MotionPressable>
        ) : null}
        {betaBug ? (
          <BugReportButton variant="link" align="center" testID="error-screen-bug"
            {...(supportContext === "data_load" ? { context: "data_load" as const } : {})} />
        ) : supportContext ? (
          <MotionPressable
            accessibilityRole="button"
            onPress={() => router.push(`/support?context=${supportContext}` as never)}
            style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}
          >
            <Text style={{ ...theme.typography.preset.small, color: theme.colors.brand.accent }}>
              {t("support.error_link")}
            </Text>
          </MotionPressable>
        ) : null}
      </View>
    </View>
  );
}
