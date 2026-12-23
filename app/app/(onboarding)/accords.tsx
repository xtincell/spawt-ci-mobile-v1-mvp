// Onboarding v2, étape 1 sur 4 : deux accords en tuiles (règles de la bande, infos et position).
// Remplace le mur de texte de `consent` quand le drapeau `onboarding-v2` est allumé ; le texte complet
// s'ouvre dans une feuille, avec les pages légales du site. Mêmes consentements enregistrés que `consent`.
import { MotionModal, MotionPressable, MotionView } from "../../src/motion";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../src/theme/ThemeProvider";
import { useOnboardingDraft } from "../../src/store/onboarding-draft";
import { track } from "../../src/lib/analytics";
import { isGuetAvailableForBuild } from "../../src/lib/guet/guet-availability";
import { avancee, TOTAL_ETAPES } from "../../src/lib/onboarding-v2";
import { BoutonV2, EnteteV2, TuileAccord, VoixDuChat } from "../../src/components/onboarding/OnbV2";

type Accord = "regles" | "donnees";

export default function AccordsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const [regles, setRegles] = useState(false);
  const [donnees, setDonnees] = useState(false);
  const [lecture, setLecture] = useState<Accord | null>(null);

  useEffect(() => { track({ name: "consent_screen_viewed", properties: {} }); }, []);

  const continuer = () => {
    const now = new Date().toISOString();
    track({ name: "consent_recorded", properties: { kind: "cgv", decision: "accepted" } });
    track({ name: "consent_recorded", properties: { kind: "geoloc", decision: "accepted" } });
    track({ name: "onboarding_step_completed", properties: { step: "consent", step_index: 1 } });
    useOnboardingDraft.getState().setConsent("cgv", now);
    useOnboardingDraft.getState().setConsent("geoloc", now);
    router.push("/(onboarding)/numero");
  };

  const texteComplet = lecture === "regles"
    ? t("consent.cgv_body")
    : t(isGuetAvailableForBuild() ? "consent.geoloc_body" : "consent.geoloc_body_foreground");
  const lien = lecture === "regles" ? "https://spawt.online/legal/cgu" : "https://spawt.online/legal/confidentialite";

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.base }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: theme.spacing.base, gap: theme.spacing.base }}>
        <EnteteV2 compteur={t("onboardingV2.etape", { current: 1, total: TOTAL_ETAPES })} avancee={avancee(1)} />
        <Text style={{ ...theme.typography.preset.h1, color: theme.colors.text.primary }} accessibilityRole="header">{t("onboardingV2.accords_titre")}</Text>
        <TuileAccord
          icone="doc"
          titre={t("onboardingV2.accord_regles_titre")}
          texte={t("onboardingV2.accord_regles_texte")}
          lire={t("onboardingV2.accord_lire")}
          coche={regles}
          onToggle={() => setRegles((v) => !v)}
          onLire={() => setLecture("regles")}
          testID="accord-regles"
        />
        <TuileAccord
          icone="pin"
          titre={t("onboardingV2.accord_donnees_titre")}
          texte={t("onboardingV2.accord_donnees_texte")}
          lire={t("onboardingV2.accord_lire")}
          coche={donnees}
          onToggle={() => setDonnees((v) => !v)}
          onLire={() => setLecture("donnees")}
          testID="accord-donnees"
        />
        <VoixDuChat texte={t("onboardingV2.accords_chat")} />
        <View style={{ flex: 1 }} />
        <BoutonV2 label={t("onboardingV2.accords_cta")} onPress={continuer} disabled={!regles || !donnees} testID="accords-continuer" />
      </ScrollView>

      <MotionModal visible={lecture !== null} transparent animationType="fade" onRequestClose={() => setLecture(null)}>
        <Pressable accessibilityLabel={t("common.close")} style={{ flex: 1, backgroundColor: theme.colors.overlay.modal }} onPress={() => setLecture(null)} />
        <MotionView preset="rise" style={{ backgroundColor: theme.colors.surface.base, borderTopLeftRadius: theme.radius.card, borderTopRightRadius: theme.radius.card, padding: theme.spacing.base, gap: theme.spacing.md, paddingBottom: theme.spacing.xl }}>
          <Text style={{ ...theme.typography.preset.h2, color: theme.colors.text.primary }}>
            {lecture === "regles" ? t("onboardingV2.accord_regles_titre") : t("onboardingV2.accord_donnees_titre")}
          </Text>
          <Text style={{ ...theme.typography.preset.body, color: theme.colors.text.secondary }}>{texteComplet}</Text>
          <MotionPressable accessibilityRole="link" onPress={() => void Linking.openURL(lien)} style={{ minHeight: 44, justifyContent: "center" }}>
            <Text style={{ fontFamily: "Gotham-Medium", fontSize: 14, color: theme.colors.brand.deep, textDecorationLine: "underline" }}>
              {lecture === "regles" ? t("consent.terms_link") : t("consent.policy_link")}
            </Text>
          </MotionPressable>
          <BoutonV2 label={t("common.close")} onPress={() => setLecture(null)} variante="contour" />
        </MotionView>
      </MotionModal>
    </SafeAreaView>
  );
}
