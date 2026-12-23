import { MotionPressable } from "../motion";
import { ActivityIndicator, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { useRouter } from "expo-router";
import { useFlag } from "../store/feature-flags";
import { BETA_BUG_FLAG } from "../lib/bug-report";
import { BugReportButton } from "./BugReportButton";

export function DataLoadNotice({ loading, failed, onRetry }: {
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  // Bêta 2 (`beta-bug`) : « Signaler un bug » à la place du lien d'aide.
  const betaBug = useFlag(BETA_BUG_FLAG);
  if (!loading && !failed) return null;
  return (
    <View style={loading ? { padding: theme.spacing.lg, gap: theme.spacing.sm } : {
      margin: theme.spacing.base, padding: theme.spacing.base, gap: theme.spacing.sm,
      borderRadius: theme.radius.card, borderWidth: 1, borderColor: theme.colors.border.subtle,
      backgroundColor: theme.colors.surface.subtle,
    }}>
      {loading ? <ActivityIndicator accessibilityLabel={t("common.loading")} color={theme.colors.brand.primary} /> : (
        <>
          <Text accessibilityRole="alert" style={{ ...theme.typography.preset.body, color: theme.colors.text.primary }}>
            {t("common.data_read_error")}
          </Text>
          <MotionPressable accessibilityRole="button" accessibilityLabel={t("common.retry")} onPress={onRetry}
            style={{ minHeight: 44, alignSelf: "flex-start", justifyContent: "center", paddingHorizontal: theme.spacing.lg,
              borderRadius: theme.radius.full, backgroundColor: theme.colors.brand.accent }}>
            <Text style={{ ...theme.typography.preset.body, color: theme.colors.text.inverse }}>{t("common.retry")}</Text>
          </MotionPressable>
          {betaBug ? <BugReportButton variant="link" context="data_load" testID="data-load-bug" /> : (
            <MotionPressable accessibilityRole="button" onPress={() => router.push("/support?context=data_load")}
              style={{ minHeight: 44, justifyContent: "center" }}>
              <Text style={{ ...theme.typography.preset.body, color: theme.colors.brand.accent }}>{t("support.error_link")}</Text>
            </MotionPressable>
          )}
        </>
      )}
    </View>
  );
}
