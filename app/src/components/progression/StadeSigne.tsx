// Le moment signé d'un nouveau stade (bêta 2, `beta-progression`). Maquette : `palais-stade-signe`.
// Grammaire, §3 bis : le fond se pose (220 ms), puis Moka, le stade et les mots montent en fondu
// (révélation, 600 ms, 30 ms d'écart, courbe de la DA). Mouvement réduit : un fondu de 120 ms.
// Ni confettis ni son : « Ton nouveau stade », ce qu'il change, et la suite.

import { useEffect, useRef } from "react";
import { Animated, Easing, Image, Modal, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { useReducedMotion } from "../GoutSheet";
import { QR, Tile, TileRow } from "./ProgressionUi";
import { STADES, STADE_DESCRIPTORS, type Stade } from "../../types/stade";

const MOKA = require("../../../assets/mascots/moka-recommande.png");
export const SIGNE_FOND_MS = 220;
export const SIGNE_REVELATION_MS = 600;
export const SIGNE_ECART_MS = 30;
export const SIGNE_REDUIT_MS = 120;
const COURBE = Easing.bezier(0.4, 0.2, 0.2, 1);

export function StadeSigne({ visible, to_stade, unique_spots, onDismiss, onSeePalais }: {
  visible: boolean; to_stade?: Stade | undefined; unique_spots?: number | undefined; onDismiss: () => void; onSeePalais: () => void;
}) {
  const { t } = useTranslation();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const reduced = useReducedMotion();
  const fond = useRef(new Animated.Value(0)).current;
  const parts = useRef([0, 1, 2, 3].map(() => new Animated.Value(0))).current;

  useEffect(() => {
    if (!visible || !to_stade) return;
    fond.setValue(0);
    parts.forEach((p) => p.setValue(0));
    const anim = reduced
      ? Animated.timing(fond, { toValue: 1, duration: SIGNE_REDUIT_MS, easing: COURBE, useNativeDriver: true })
      : Animated.sequence([
        Animated.timing(fond, { toValue: 1, duration: SIGNE_FOND_MS, easing: COURBE, useNativeDriver: true }),
        Animated.stagger(SIGNE_ECART_MS, parts.map((p) => Animated.timing(p, { toValue: 1, duration: SIGNE_REVELATION_MS, easing: COURBE, useNativeDriver: true }))),
      ]);
    if (reduced) parts.forEach((p) => p.setValue(1));
    anim.start();
    return () => anim.stop();
  }, [visible, to_stade, reduced, fond, parts]);

  if (!visible || !to_stade) return null;
  const index = STADES.indexOf(to_stade);
  const next = STADES[index + 1];
  const label = STADE_DESCRIPTORS[to_stade].label;
  const rise = (i: number) => reduced ? {} : { opacity: parts[i]!, transform: [{ translateY: parts[i]!.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] };
  return <Modal visible transparent animationType="none" onRequestClose={onDismiss} statusBarTranslucent>
    <Animated.View testID="stade-signe" accessibilityViewIsModal accessibilityLabel={t("betaProgression.signe.aria", { stade: label })}
      style={{ flex: 1, opacity: fond, backgroundColor: colors.brand.deep }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ flex: 1, justifyContent: "center", padding: spacing.lg, gap: spacing.lg }}>
          <Animated.View style={[{ alignItems: "center" }, rise(0)]}>
            <Image testID="stade-signe-moka" source={MOKA} accessible={false} resizeMode="contain" style={{ width: 128, height: 128 }} />
          </Animated.View>
          <Animated.View style={rise(1)}><QR q={t("betaProgression.signe.q")} a={label} inverse big /></Animated.View>
          <Animated.View style={[{ gap: spacing.md }, rise(2)]}>
            <Text style={{ ...preset.body, fontSize: 16, lineHeight: 20, color: colors.text.inverse }}>{t("betaProgression.signe.body")}</Text>
            <TileRow>
              <Tile icon="pin" label={t("betaProgression.signe.tile_lieux")} value={unique_spots !== undefined ? String(unique_spots) : null} />
              <Tile icon="arrow-right" label={t("betaProgression.signe.tile_next")}
                value={next ? t("betaProgression.signe.next_val", { stade: STADE_DESCRIPTORS[next].label, count: STADE_DESCRIPTORS[next].min }) : t("betaProgression.signe.next_top")} />
            </TileRow>
          </Animated.View>
          <Animated.View style={[{ gap: spacing.sm }, rise(3)]}>
            <Pressable testID="stade-signe-palais" accessibilityRole="button" accessibilityLabel={t("betaProgression.signe.cta")}
              onPress={() => { onDismiss(); onSeePalais(); }}
              style={({ pressed }) => ({ minHeight: 48, borderRadius: radius.full, alignItems: "center", justifyContent: "center",
                backgroundColor: colors.surface.raised, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
              <Text style={{ ...preset.body, fontSize: 16, lineHeight: 20, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{t("betaProgression.signe.cta")}</Text>
            </Pressable>
            <Pressable testID="stade-signe-fermer" accessibilityRole="button" accessibilityLabel={t("betaProgression.signe.close")} onPress={onDismiss}
              style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ ...preset.body, fontSize: 16, lineHeight: 20, fontFamily: "Gotham-Bold", color: colors.text.inverse }}>{t("betaProgression.signe.close")}</Text>
            </Pressable>
          </Animated.View>
        </View>
      </SafeAreaView>
    </Animated.View>
  </Modal>;
}
