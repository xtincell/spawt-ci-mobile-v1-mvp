// Onboarding v2, étape 2 sur 4 : le numéro, obligatoire, « à vérifier ».
// Il est rangé à part (`pending_phone_numbers`, migration 0109) : il ne sert jamais à se connecter
// et n'est pas unique. Quand Termii sera branché, un code par SMS le confirmera.
//
// Ouvert depuis Paramètres › Connexion (`depuisReglages`, route `/connexion/numero`) : même écran sans
// compteur ni barre, pour un compte Google qui n'a pas encore donné de numéro ; « Continuer » ramène à
// Connexion. Route à part : la garde des routes renvoie un compte complet hors de `(onboarding)`.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../theme/ThemeProvider";
import { useOnboardingDraft } from "../../store/onboarding-draft";
import { track } from "../../lib/analytics";
import { avancee, formaterSaisie, normaliserNumero, TOTAL_ETAPES } from "../../lib/onboarding-v2";
import { enregistrerNumeroAVerifier } from "../../lib/numero-a-verifier";
import { BoutonV2, EnteteV2 } from "./OnbV2";
import { ChampNumero } from "./ChampNumero";
import { Ico } from "../primitives/Ico";
import type { CountryCode } from "../../types/spawter";

export function EcranNumero({ depuisReglages }: { depuisReglages: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const draft = useOnboardingDraft((s) => s.draft);
  const setField = useOnboardingDraft((s) => s.setField);
  const [pays, setPays] = useState<CountryCode>(draft.country_code ?? "CI");
  const [saisie, setSaisie] = useState(() =>
    !depuisReglages && draft.phone_a_verifier ? formaterSaisie(draft.phone_a_verifier.replace(/^\+\d{3}/, "")) : "",
  );
  const [occupe, setOccupe] = useState(false);
  const [echec, setEchec] = useState(false);
  const e164 = normaliserNumero(pays, saisie);
  const chiffres = saisie.replace(/\D/g, "");
  const montrerErreur = chiffres.length >= 8 && !e164;

  const continuer = async () => {
    if (!e164 || occupe) return;
    setOccupe(true);
    setEchec(false);
    if (depuisReglages) {
      // Hors onboarding, rien ne rattrape l'écriture plus tard : l'écran le dit et on reste.
      const ok = await enregistrerNumeroAVerifier(e164);
      setOccupe(false);
      if (!ok) {
        setEchec(true);
        return;
      }
      router.back();
      return;
    }
    setField("phone_a_verifier", e164);
    // Écrit tout de suite (la session Google est ouverte) ; repris à la fin de l'onboarding si le réseau manque.
    await enregistrerNumeroAVerifier(e164);
    track({ name: "onboarding_step_completed", properties: { step: "phone", step_index: 2 } });
    setOccupe(false);
    router.push("/(onboarding)/carte");
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.base }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: theme.spacing.base, gap: theme.spacing.base }} keyboardShouldPersistTaps="handled">
          {depuisReglages ? (
            <EnteteV2 compteur={t("onboardingV2.connexion_titre")} />
          ) : (
            <EnteteV2 compteur={t("onboardingV2.etape", { current: 2, total: TOTAL_ETAPES })} avancee={avancee(2)} />
          )}
          <Text style={{ ...theme.typography.preset.h1, color: theme.colors.text.primary }} accessibilityRole="header">{t("onboardingV2.numero_titre")}</Text>
          <Text style={{ ...theme.typography.preset.body, color: theme.colors.text.secondary }}>{t("onboardingV2.numero_texte")}</Text>
          <ChampNumero
            pays={pays}
            onPays={setPays}
            saisie={saisie}
            onSaisie={setSaisie}
            erreur={montrerErreur}
            libelle={t("onboardingV2.numero_titre")}
            testID="numero-saisie"
          />
          {montrerErreur ? <Text style={{ ...theme.typography.preset.small, color: theme.colors.state.danger }}>{t("onboardingV2.numero_invalide")}</Text> : null}
          <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
            <Rassurance icone="lock" texte={t("onboardingV2.numero_jamais_affiche")} />
            <Rassurance icone="send" texte={t("onboardingV2.numero_verifie_bientot")} />
          </View>
          {echec ? <Text style={{ ...theme.typography.preset.small, color: theme.colors.state.danger }}>{t("onboardingV2.numero_echec")}</Text> : null}
          <View style={{ flex: 1 }} />
          <BoutonV2 label={t("onboardingV2.continuer")} onPress={() => void continuer()} disabled={!e164} busy={occupe} testID="numero-continuer" />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Rassurance({ icone, texte }: { icone: "lock" | "send"; texte: string }) {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, borderRadius: theme.radius.lg, backgroundColor: theme.colors.surface.paper, padding: theme.spacing.md, flexDirection: "row", alignItems: "center", gap: theme.spacing.sm }}>
      <Ico name={icone} size={20} color={theme.colors.text.secondary} />
      <Text style={{ flex: 1, fontFamily: "Gotham-Medium", fontSize: 12, lineHeight: 16.8, color: theme.colors.text.secondary }}>{texte}</Text>
    </View>
  );
}
