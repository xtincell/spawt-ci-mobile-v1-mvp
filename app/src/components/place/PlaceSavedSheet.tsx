import { useRef, useState } from "react";
import { Alert, Image, Text, View } from "react-native";
import { MotionPressable, MotionModal } from "../../motion";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { useOutingsStore } from "../../store/outings-store";
import { Ico } from "../primitives/Ico";

const MOKA = require("../../../assets/mascots/moka-coupdecoeur.png");

/**
 * Le favori d'une fiche (03/12/2026) : toucher le favori enregistre le lieu et ouvre cette feuille.
 * Elle remplace les trois liens nus du bas de l'Aperçu (« Enregistrer le lieu », « Dans une liste »,
 * « Choisir ce lieu ») : le lieu est enregistré, puis deux vrais boutons pour la suite.
 */
export function PlaceSavedSheet({ visible, placeId, name, onClose }: { visible: boolean; placeId: string; name: string; onClose: () => void }) {
  const theme = useTheme(); const { t } = useTranslation(); const router = useRouter();
  const { colors, spacing, radius, typography: { preset } } = theme;
  const perform = useOutingsStore(s => s.perform);
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const button = (filled: boolean) => ({ minHeight: 48, borderRadius: radius.full, alignItems: "center" as const, justifyContent: "center" as const,
    alignSelf: "stretch" as const, paddingHorizontal: spacing.base, borderWidth: 2, borderColor: colors.brand.deep,
    backgroundColor: filled ? colors.brand.deep : "transparent" });
  const choose = async () => {
    if (inFlight.current) return; inFlight.current = true; setBusy(true);
    try {
      await perform("choose", { place_id: placeId });
      const state = useOutingsStore.getState();
      onClose();
      Alert.alert(t(state.pending ? "outings.pending" : state.rejected ? "outings.rejected" : "outings.chosen"));
    } catch { Alert.alert(t("outings.failed")); } finally { inFlight.current = false; setBusy(false); }
  };
  return <MotionModal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <MotionPressable accessibilityRole="button" accessibilityLabel={t("common.close")} onPress={onClose} style={{ flex: 1, backgroundColor: colors.overlay.modal }} />
    <SafeAreaView edges={["bottom"]} testID="place-saved-sheet" style={{ backgroundColor: colors.surface.raised, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg,
      paddingHorizontal: spacing.base, paddingTop: spacing.lg, paddingBottom: spacing.base, alignItems: "center", gap: spacing.sm }}>
      <Image source={MOKA} accessible={false} style={{ width: 96, height: 96 }} resizeMode="contain" />
      <Text accessibilityRole="header" style={{ ...preset.display, fontSize: 26, lineHeight: 30, textAlign: "center", color: colors.brand.deep }}>{t("place.saved_sheet_title", { name })}</Text>
      <Text style={{ ...preset.body, textAlign: "center", color: colors.text.secondary }}>{t("place.saved_sheet_body")}</Text>
      <View accessible accessibilityLabel={t("outings.place_saved")} style={{ ...button(false), flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm,
        borderColor: colors.surface.subtle, backgroundColor: colors.surface.subtle }}>
        <Ico name="check" size={18} color={colors.brand.deep} />
        <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{t("outings.place_saved")}</Text>
      </View>
      <MotionPressable testID="place-saved-classify" accessibilityRole="button" disabled={busy}
        onPress={() => { onClose(); router.push({ pathname: "/saved", params: { addPlace: placeId } } as never); }}
        style={({ pressed }) => ({ ...button(false), opacity: pressed ? 0.7 : 1 })}>
        <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{t("outings.classify")}</Text>
      </MotionPressable>
      <MotionPressable testID="place-saved-choose" accessibilityRole="button" disabled={busy} accessibilityState={{ disabled: busy, busy }}
        onPress={() => void choose()} style={({ pressed }) => ({ ...button(false), opacity: busy ? 0.5 : pressed ? 0.7 : 1 })}>
        <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{t("outings.choose")}</Text>
      </MotionPressable>
    </SafeAreaView>
  </MotionModal>;
}
