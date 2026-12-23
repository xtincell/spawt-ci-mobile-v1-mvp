// Onboarding v2, étape 4 sur 4 : le Palais en cinq questions, deux grandes tuiles et « Pas d'avis ».
// Même échelle que le calibrage actuel (-0,4 / +0,4 / null) et mêmes questions (`calibration.q_<axe>`),
// puis la révélation du Palais existante.
import { useState } from "react";
import { MotionView } from "../../src/motion";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../src/theme/ThemeProvider";
import { useOnboardingDraft } from "../../src/store/onboarding-draft";
import { track } from "../../src/lib/analytics";
import { avancee, PALAIS_V2, TOTAL_ETAPES, valeurPalais } from "../../src/lib/onboarding-v2";
import { BoutonV2, EnteteV2, PastilleV2, TuileChoix } from "../../src/components/onboarding/OnbV2";
import type { IconName } from "../../src/components/primitives/Ico";

type Choix = "neg" | "pos" | "aucun";

export default function PalaisScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const setCalibration = useOnboardingDraft((s) => s.setCalibration);
  const [i, setI] = useState(0);
  const [choix, setChoix] = useState<Record<string, Choix>>({});
  const q = PALAIS_V2[i] ?? PALAIS_V2[0]!;
  const courant = choix[q.axis];
  const derniere = i === PALAIS_V2.length - 1;

  const choisir = (c: Choix) => {
    setChoix((s) => ({ ...s, [q.axis]: c }));
    setCalibration(q.axis, valeurPalais(c === "aucun" ? null : c));
  };

  const suivante = () => {
    if (!courant) return;
    if (!derniere) { setI(i + 1); return; }
    track({ name: "onboarding_step_completed", properties: { step: "calibration", step_index: 4 } });
    router.push("/(onboarding)/palais-reveal");
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.base }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: theme.spacing.base, gap: theme.spacing.base }}>
        <EnteteV2
          compteur={t("onboardingV2.etape_palais", { current: 4, total: TOTAL_ETAPES, q: i + 1, qtotal: PALAIS_V2.length })}
          avancee={avancee(4, i, PALAIS_V2.length)}
        />
        <MotionView replayKey={q.axis} preset="slide" style={{ gap: theme.spacing.base }}>
          <Text style={{ ...theme.typography.preset.h1, color: theme.colors.text.primary }} accessibilityRole="header">
            {t(`calibration.q_${q.axis}.question`)}
          </Text>
          <View style={{ gap: theme.spacing.md }} accessibilityRole="radiogroup">
            <TuileChoix
              icone={q.neg as IconName}
              titre={t(`onboardingV2.q.${q.axis}.neg_titre`)}
              texte={t(`onboardingV2.q.${q.axis}.neg_texte`)}
              choisie={courant === "neg"}
              onPress={() => choisir("neg")}
              testID={`palais-${q.axis}-neg`}
            />
            <TuileChoix
              icone={q.pos as IconName}
              titre={t(`onboardingV2.q.${q.axis}.pos_titre`)}
              texte={t(`onboardingV2.q.${q.axis}.pos_texte`)}
              choisie={courant === "pos"}
              onPress={() => choisir("pos")}
              testID={`palais-${q.axis}-pos`}
            />
            <View style={{ alignItems: "center" }}>
              <PastilleV2 label={t("onboardingV2.palais_pas_avis")} choisie={courant === "aucun"} onPress={() => choisir("aucun")} testID={`palais-${q.axis}-aucun`} />
            </View>
          </View>
        </MotionView>
        <View style={{ flex: 1 }} />
        <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
          {i > 0 ? (
            <View style={{ flex: 1 }}><BoutonV2 label={t("onboardingV2.retour")} onPress={() => setI(i - 1)} variante="contour" /></View>
          ) : null}
          <View style={{ flex: 1 }}>
            <BoutonV2
              label={derniere ? t("onboardingV2.palais_voir") : t("onboardingV2.palais_suivante")}
              onPress={suivante}
              disabled={!courant}
              testID="palais-suivante"
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
