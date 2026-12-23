// Feuille du bas des écrans du goût (bêta, `beta-gout`) : « Pourquoi ? » sur la fiche, un axe du
// Palais. Monte du bas sur un voile (feuille du système, comme les autres feuilles de l'app) ;
// mouvement réduit = ouverture immédiate. Coins de 20, poignée, bouton Fermer de 44.

import type { ReactNode } from "react";
import { ScrollView, View, Pressable } from "react-native";
import { MotionModal, MotionPressable } from "../motion";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { Ico } from "./primitives/Ico";

export { useReducedMotion } from "../motion";

export function GoutSheet({ visible, onClose, children, testID }: { visible: boolean; onClose: () => void; children: ReactNode; testID?: string }) {
  const { t } = useTranslation();
  const { colors, spacing, radius } = useTheme();
  return <MotionModal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <Pressable accessibilityRole="button" accessibilityLabel={t("common.close")} onPress={onClose} style={{ flex: 1, backgroundColor: colors.overlay.modal }} />
    <SafeAreaView edges={["bottom"]} style={{ maxHeight: "86%", backgroundColor: colors.surface.raised,
      borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card }}>
      <View style={{ alignItems: "center", paddingTop: spacing.sm }}>
        <View style={{ width: 40, height: 4, borderRadius: radius.full, backgroundColor: colors.border.hairline }} />
      </View>
      <MotionPressable testID={testID ? `${testID}-close` : undefined} accessibilityRole="button" accessibilityLabel={t("common.close")} onPress={onClose}
        hitSlop={4} style={({ pressed }) => ({ position: "absolute", right: spacing.sm, top: spacing.sm, zIndex: 1, width: 44, height: 44,
          alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
        <Ico name="close" size={20} color={colors.text.secondary} />
      </MotionPressable>
      <ScrollView testID={testID} contentContainerStyle={{ paddingHorizontal: spacing.base, paddingTop: spacing.base, paddingBottom: spacing.lg, gap: spacing.md }}>
        {children}
      </ScrollView>
    </SafeAreaView>
  </MotionModal>;
}
