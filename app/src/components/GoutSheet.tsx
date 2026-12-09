// Feuille du bas des écrans du goût (bêta, `beta-gout`) : « Pourquoi ? » sur la fiche, un axe du
// Palais. Monte du bas sur un voile (feuille du système, comme les autres feuilles de l'app) ;
// mouvement réduit = fondu. Coins de 20, poignée, bouton Fermer de 44.

import { useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, Modal, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { Ico } from "./primitives/Ico";

/** Le réglage « réduire les animations » du téléphone (faux tant qu'il n'est pas lu). */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let active = true;
    const subscription = AccessibilityInfo.addEventListener?.("reduceMotionChanged", (value: boolean) => { if (active) setReduced(value); });
    void AccessibilityInfo.isReduceMotionEnabled?.().then((value) => { if (active) setReduced(value); }, () => undefined);
    return () => { active = false; subscription?.remove?.(); };
  }, []);
  return reduced;
}

export function GoutSheet({ visible, onClose, children, testID }: { visible: boolean; onClose: () => void; children: ReactNode; testID?: string }) {
  const { t } = useTranslation();
  const { colors, spacing, radius } = useTheme();
  const reduced = useReducedMotion();
  return <Modal visible={visible} transparent animationType={reduced ? "fade" : "slide"} onRequestClose={onClose}>
    <Pressable accessibilityRole="button" accessibilityLabel={t("common.close")} onPress={onClose} style={{ flex: 1, backgroundColor: colors.overlay.modal }} />
    <SafeAreaView edges={["bottom"]} style={{ maxHeight: "86%", backgroundColor: colors.surface.raised,
      borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card }}>
      <View style={{ alignItems: "center", paddingTop: spacing.sm }}>
        <View style={{ width: 40, height: 4, borderRadius: radius.full, backgroundColor: colors.border.hairline }} />
      </View>
      <Pressable testID={testID ? `${testID}-close` : undefined} accessibilityRole="button" accessibilityLabel={t("common.close")} onPress={onClose}
        hitSlop={4} style={({ pressed }) => ({ position: "absolute", right: spacing.sm, top: spacing.sm, zIndex: 1, width: 44, height: 44,
          alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
        <Ico name="close" size={20} color={colors.text.secondary} />
      </Pressable>
      <ScrollView testID={testID} contentContainerStyle={{ paddingHorizontal: spacing.base, paddingTop: spacing.base, paddingBottom: spacing.lg, gap: spacing.md }}>
        {children}
      </ScrollView>
    </SafeAreaView>
  </Modal>;
}
