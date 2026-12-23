import { useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { MotionPressable, MotionModal } from "../../motion";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as Crypto from "expo-crypto";
import { useTheme } from "../../theme/ThemeProvider";
import { useSpawterStore } from "../../store/spawter-store";
import { mokaSays } from "../../lib/moka-says";
import { FRESHNESS_KINDS, submitFreshnessReport, type FreshnessKind } from "../../lib/place-freshness";
import { Ico } from "../primitives/Ico";
import { FicheIco } from "./FicheIco";

/*
 * « Quelque chose a changé ? » (maquette fiche-signaler, 09/12/2026) : un geste, trois réponses.
 * Chaque toucher envoie une ligne dans place_freshness_reports (migration 0103), vérifiée par l'équipe.
 * La bulle du Chat ne confirme qu'après l'accusé de réception du serveur ; un échec reste dans la feuille.
 */

const KIND_ICON: Record<FreshnessKind, (color: string) => ReactNode> = {
  ferme: (c) => <FicheIco name="door" size={32} color={c} />,
  horaires: (c) => <Ico name="clock" size={32} color={c} />,
  prix: (c) => <FicheIco name="bill" size={32} color={c} />,
};

export function FreshReportSheet({ visible, placeId, name, onClose }: { visible: boolean; placeId: string; name: string; onClose: () => void }) {
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const owner = useSpawterStore((s) => s.spawter?.id);
  const [busy, setBusy] = useState<FreshnessKind | null>(null);
  const [error, setError] = useState<"failed" | "limit" | null>(null);
  // Un identifiant par réponse, gardé jusqu'au succès : réessayer après une réponse perdue ne double rien.
  const ids = useRef(new Map<FreshnessKind, string>());

  const close = () => { if (busy) return; setError(null); onClose(); };
  const send = async (kind: FreshnessKind) => {
    if (!owner || busy) return;
    const id = ids.current.get(kind) ?? Crypto.randomUUID();
    ids.current.set(kind, id);
    setBusy(kind); setError(null);
    try {
      await submitFreshnessReport(id, placeId, kind);
      ids.current.delete(kind);
      setBusy(null);
      onClose();
      mokaSays(t(`betaFiche.report.done_${kind}`, { name }), "merci");
    } catch (e) {
      setBusy(null);
      setError(e instanceof Error && e.message.includes("report_rate_limit") ? "limit" : "failed");
    }
  };

  return (
    <MotionModal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <MotionPressable accessibilityRole="button" accessibilityLabel={t("common.close")} onPress={close} style={{ flex: 1, backgroundColor: colors.overlay.modal }} />
      <SafeAreaView edges={["bottom"]} testID="fiche-signaler" style={{ backgroundColor: colors.surface.raised, borderTopLeftRadius: radius.card,
        borderTopRightRadius: radius.card, paddingHorizontal: spacing.base, paddingTop: spacing.sm, paddingBottom: spacing.base, gap: spacing.md }}>
        <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: radius.full, backgroundColor: colors.border.hairline }} />
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.sm }}>
          <Text accessibilityRole="header" style={{ ...preset.h1, flex: 1, color: colors.brand.deep }}>{t("betaFiche.report.title", { name })}</Text>
          <MotionPressable testID="fiche-signaler-fermer" accessibilityRole="button" accessibilityLabel={t("common.close")} onPress={close}
            style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <Ico name="close" size={24} color={colors.text.secondary} />
          </MotionPressable>
        </View>
        <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("betaFiche.report.body")}</Text>
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          {FRESHNESS_KINDS.map((kind) => (
            <MotionPressable key={kind} testID={`fiche-signaler-${kind}`} accessibilityRole="button" disabled={!owner || busy !== null}
              accessibilityState={{ disabled: !owner || busy !== null, busy: busy === kind }}
              accessibilityLabel={t(`betaFiche.report.${kind}`)} onPress={() => void send(kind)}
              style={({ pressed }) => ({ flex: 1, minHeight: 112, alignItems: "center", justifyContent: "center", gap: spacing.sm,
                paddingVertical: spacing.md, paddingHorizontal: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border.hairline,
                backgroundColor: colors.surface.paper, opacity: !owner || (busy && busy !== kind) ? 0.5 : pressed ? 0.82 : 1 })}>
              {busy === kind ? <ActivityIndicator color={colors.brand.deep} /> : KIND_ICON[kind](colors.brand.deep)}
              <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", textAlign: "center", color: colors.brand.deep }}>{t(`betaFiche.report.${kind}`)}</Text>
            </MotionPressable>
          ))}
        </View>
        {!owner ? <Text testID="fiche-signaler-connexion" style={{ ...preset.body, color: colors.text.primary }}>{t("betaFiche.report.signin")}</Text> : null}
        {error ? <Text testID="fiche-signaler-erreur" accessibilityRole="alert" style={{ ...preset.body, color: colors.state.danger }}>{t(`betaFiche.report.${error}`)}</Text> : null}
      </SafeAreaView>
    </MotionModal>
  );
}
