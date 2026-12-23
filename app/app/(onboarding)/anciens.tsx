// Onboarding v2 : le chemin des anciens. Le code SMS reste, mais seulement pour un compte déjà créé
// par numéro. Un numéro inconnu ne crée rien : l'écran du code ferme la session et renvoie vers Google
// (`otp.tsx`, paramètre `anciens`).
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../src/theme/ThemeProvider";
import { useOnboardingDraft } from "../../src/store/onboarding-draft";
import { track } from "../../src/lib/analytics";
import { isDemoMode, isSupabaseConfigured } from "../../src/lib/data-source";
import { numeroPourConnexion, saisirNumeroConnexion, type NumeroConnexion } from "../../src/lib/numero-connexion";
import { envoyerCode } from "../../src/lib/connexion-v2";
import { BoutonV2, EnteteV2 } from "../../src/components/onboarding/OnbV2";
import { ChampNumero } from "../../src/components/onboarding/ChampNumero";
import { Ico } from "../../src/components/primitives/Ico";

// Même masque que l'écran du numéro de la 63 : jamais le numéro en clair dans les mesures.
function masquer(p: string): string {
  if (p.length < 6) return "REDACTED";
  return `${p.slice(0, 4)} ${"X".repeat(p.length - 6)} ${p.slice(-2)}`;
}

export default function AnciensScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const [numero, setNumero] = useState<NumeroConnexion>({ pays: "CI", saisie: "" });
  const { pays, saisie } = numero;
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const e164 = numeroPourConnexion(numero);
  const changerPays = (choix: NumeroConnexion["pays"]) => {
    if (choix !== pays) setNumero({ pays: choix, saisie: "" });
    setErreur(null);
  };
  const montrerErreur = saisie.replace(/\D/g, "").length >= 8 && !e164;

  const mountedRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const recevoir = async () => {
    if (!e164 || occupe || abortRef.current) return;
    setOccupe(true);
    setErreur(null);
    // Le numéro suit le code ; un ancien n'a pas de numéro « à vérifier » à garder.
    useOnboardingDraft.setState((state) => ({ draft: { ...state.draft, phone_e164: e164, phone_a_verifier: "" } }));
    if (!isSupabaseConfigured) {
      if (!isDemoMode) {
        setErreur(t("auth.error_sms_unavailable"));
        setOccupe(false);
        return;
      }
      track({ name: "auth_otp_sent", properties: { phone_masked: masquer(e164), demo: true } });
      router.push({ pathname: "/(onboarding)/otp", params: { phone: e164, demo: "1", anciens: "1" } });
      setOccupe(false);
      return;
    }
    const abort = new AbortController();
    abortRef.current = abort;
    const issue = await envoyerCode(e164, abort.signal);
    if (!mountedRef.current || abort.signal.aborted) return;
    abortRef.current = null;
    setOccupe(false);
    if (issue.kind !== "envoye") {
      setErreur(t(issue.message));
      return;
    }
    track({ name: "auth_otp_sent", properties: { phone_masked: masquer(e164) } });
    router.push({
      pathname: "/(onboarding)/otp",
      params: { phone: e164, anciens: "1" },
    });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.base }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: theme.spacing.base, gap: theme.spacing.base }} keyboardShouldPersistTaps="handled">
          <EnteteV2 compteur="" />
          <Text style={{ ...theme.typography.preset.h1, color: theme.colors.text.primary }} accessibilityRole="header">{t("onboardingV2.anciens_titre")}</Text>
          <Text style={{ ...theme.typography.preset.body, color: theme.colors.text.secondary }}>{t("onboardingV2.anciens_texte")}</Text>
          <ChampNumero
            pays={pays}
            onPays={changerPays}
            onAutreIndicatif={() => changerPays("autre")}
            occupe={occupe}
            saisie={saisie}
            onSaisie={(v) => {
              setErreur(null);
              setNumero(saisirNumeroConnexion(pays, v));
            }}
            erreur={montrerErreur}
            libelle={t(pays === "autre" ? "onboardingV2.numero_international" : "onboardingV2.anciens_titre")}
            autoFocus
            testID="anciens-saisie"
          />
          {pays === "autre" ? (
            <Text accessibilityLiveRegion="polite" style={{ ...theme.typography.preset.small, color: theme.colors.text.secondary }}>
              {t("onboardingV2.numero_international_aide")}
            </Text>
          ) : null}
          {montrerErreur ? <Text style={{ ...theme.typography.preset.small, color: theme.colors.state.danger }}>{t("onboardingV2.numero_invalide")}</Text> : null}
          <BoutonV2 label={t("onboardingV2.anciens_cta")} onPress={() => void recevoir()} disabled={!e164} busy={occupe} testID="anciens-recevoir" />
          {erreur ? <Text testID="anciens-erreur" style={{ ...theme.typography.preset.small, color: theme.colors.state.danger, textAlign: "center" }}>{erreur}</Text> : null}
          <View style={{ borderRadius: theme.radius.lg, backgroundColor: theme.colors.surface.paper, padding: theme.spacing.md, flexDirection: "row", alignItems: "center", gap: theme.spacing.sm }}>
            <Ico name="user" size={20} color={theme.colors.text.secondary} />
            <Text style={{ flex: 1, ...theme.typography.preset.small, color: theme.colors.text.secondary }}>{t("onboardingV2.anciens_inconnu")}</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
