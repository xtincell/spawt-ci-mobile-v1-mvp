// Story 4.2 — Modal "Premier Spawt".
// PRD §3.1 Feature 13 + cahier §5.5 — moment quasi-rituel, **pas** Duolingo
// (PRD §9.3, project-context §Voix du Chat). Pas de confettis, pas de son ding.

import { MotionModal, MotionPressable, MotionView } from "../motion";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { useTheme } from "../theme/ThemeProvider";

interface Props {
  visible: boolean;
  place_name?: string | undefined;
  onDismiss: () => void;
}

export function BadgePremierSpawt({ visible, place_name, onDismiss }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <MotionModal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onDismiss}
    >
      <View accessibilityViewIsModal style={{
          flex: 1,
          backgroundColor: theme.colors.surface.inverse,
          alignItems: "center",
          justifyContent: "center",
          padding: theme.spacing.xl,
        }}>
        <MotionView preset="pop"
          style={{
            width: 96,
            height: 96,
            borderRadius: 48,
            backgroundColor: theme.colors.brand.primary,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: theme.spacing.lg,
          }}
        >
          <Text
            style={{
              ...theme.typography.preset.display,
              color: theme.colors.text.onBrand,
            }}
          >
            ✦
          </Text>
        </MotionView>

        <Text
          style={{
            ...theme.typography.preset.display,
            color: theme.colors.text.inverse,
            textAlign: "center",
            marginBottom: theme.spacing.base,
          }}
        >
          {t("badge.premier_spawt_title")}
        </Text>

        <Text
          style={{
            ...theme.typography.preset.body,
            color: theme.colors.text.inverseSecondary,
            textAlign: "center",
            marginBottom: theme.spacing.xl,
          }}
        >
          {t("badge.premier_spawt_body", {
            place_name: place_name ?? "",
          })}
        </Text>

        <MotionPressable
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel={t("badge.premier_spawt_cta")}
          style={({ pressed }) => ({
            backgroundColor: theme.colors.brand.primary,
            paddingHorizontal: theme.spacing.xl,
            paddingVertical: theme.spacing.base,
            borderRadius: theme.radius.full,
            opacity: pressed ? 0.85 : 1,
            minHeight: 48,
            alignItems: "center",
            justifyContent: "center",
          })}
        >
          <Text
            style={{
              ...theme.typography.preset.h3,
              color: theme.colors.text.onBrand,
            }}
          >
            {t("badge.premier_spawt_cta")}
          </Text>
        </MotionPressable>
      </View>
    </MotionModal>
  );
}
