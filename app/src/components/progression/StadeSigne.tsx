// Le moment signé d'un nouveau stade (bêta 2, `beta-progression`). Maquette : `palais-stade-signe`.
// Moka, le stade puis les repères se dévoilent ensemble. Les actions restent disponibles.
// Ni confettis ni son : « Ton nouveau stade », ce qu'il change, et la suite.

import { MotionModal, MotionPressable, MotionView } from "../../motion";
import { Image, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { QR, Tile, TileRow } from "./ProgressionUi";
import { STADES, STADE_DESCRIPTORS, type Stade } from "../../types/stade";

const MOKA = require("../../../assets/mascots/moka-recommande.png");
export function StadeSigne({ visible, to_stade, unique_spots, onDismiss, onSeePalais }: {
  visible: boolean; to_stade?: Stade | undefined; unique_spots?: number | undefined; onDismiss: () => void; onSeePalais: () => void;
}) {
  const { t } = useTranslation();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  if (!visible || !to_stade) return null;
  const index = STADES.indexOf(to_stade);
  const next = STADES[index + 1];
  const label = STADE_DESCRIPTORS[to_stade].label;
  return <MotionModal visible transparent animationType="fade" onRequestClose={onDismiss} statusBarTranslucent>
    <View testID="stade-signe" accessibilityViewIsModal accessibilityLabel={t("betaProgression.signe.aria", { stade: label })}
      style={{ flex: 1, backgroundColor: colors.brand.deep }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ flex: 1, justifyContent: "center", padding: spacing.lg, gap: spacing.lg }}>
          <MotionView preset="pop" replayKey={to_stade} style={{ alignItems: "center" }}>
            <Image testID="stade-signe-moka" source={MOKA} accessible={false} resizeMode="contain" style={{ width: 128, height: 128 }} />
          </MotionView>
          <MotionView preset="rise" replayKey={to_stade} delay={35}><QR q={t("betaProgression.signe.q")} a={label} inverse big /></MotionView>
          <MotionView preset="fade" replayKey={to_stade} delay={70} style={{ gap: spacing.md }}>
            <Text style={{ ...preset.body, fontSize: 16, lineHeight: 20, color: colors.text.inverse }}>{t("betaProgression.signe.body")}</Text>
            <TileRow>
              <Tile icon="pin" label={t("betaProgression.signe.tile_lieux")} value={unique_spots !== undefined ? String(unique_spots) : null} />
              <Tile icon="arrow-right" label={t("betaProgression.signe.tile_next")}
                value={next ? t("betaProgression.signe.next_val", { stade: STADE_DESCRIPTORS[next].label, count: STADE_DESCRIPTORS[next].min }) : t("betaProgression.signe.next_top")} />
            </TileRow>
          </MotionView>
          <View style={{ gap: spacing.sm }}>
            <MotionPressable testID="stade-signe-palais" accessibilityRole="button" accessibilityLabel={t("betaProgression.signe.cta")}
              onPress={() => { onDismiss(); onSeePalais(); }}
              style={({ pressed }) => ({ minHeight: 48, borderRadius: radius.full, alignItems: "center", justifyContent: "center",
                backgroundColor: colors.surface.raised, opacity: pressed ? 0.88 : 1 })}>
              <Text style={{ ...preset.body, fontSize: 16, lineHeight: 20, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{t("betaProgression.signe.cta")}</Text>
            </MotionPressable>
            <MotionPressable testID="stade-signe-fermer" accessibilityRole="button" accessibilityLabel={t("betaProgression.signe.close")} onPress={onDismiss}
              style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ ...preset.body, fontSize: 16, lineHeight: 20, fontFamily: "Gotham-Bold", color: colors.text.inverse }}>{t("betaProgression.signe.close")}</Text>
            </MotionPressable>
          </View>
        </View>
      </SafeAreaView>
    </View>
  </MotionModal>;
}
