// Onboarding v2, étape 2 sur 4 : le numéro, obligatoire, « à vérifier ».
// Il est rangé à part (`pending_phone_numbers`, migration 0109) : il ne sert jamais à se connecter
// et n'est pas unique. Quand Termii sera branché, un code par SMS le confirmera.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../src/theme/ThemeProvider";
import { useOnboardingDraft } from "../../src/store/onboarding-draft";
import { track } from "../../src/lib/analytics";
import { avancee, formaterSaisie, INDICATIFS, normaliserNumero, TOTAL_ETAPES } from "../../src/lib/onboarding-v2";
import { enregistrerNumeroAVerifier } from "../../src/lib/connexion-v2";
import { BoutonV2, EnteteV2 } from "../../src/components/onboarding/OnbV2";
import { Ico } from "../../src/components/primitives/Ico";
import type { CountryCode } from "../../src/types/spawter";

export default function NumeroScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const draft = useOnboardingDraft((s) => s.draft);
  const setField = useOnboardingDraft((s) => s.setField);
  const [pays, setPays] = useState<CountryCode>(draft.country_code ?? "CI");
  const [saisie, setSaisie] = useState(() => (draft.phone_a_verifier ? formaterSaisie(draft.phone_a_verifier.replace(/^\+\d{3}/, "")) : ""));
  const [liste, setListe] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const e164 = normaliserNumero(pays, saisie);
  const chiffres = saisie.replace(/\D/g, "");
  const montrerErreur = chiffres.length >= 8 && !e164;
  const indicatif = INDICATIFS.find((i) => i.pays === pays)?.indicatif ?? "225";

  const continuer = async () => {
    if (!e164 || occupe) return;
    setOccupe(true);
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
          <EnteteV2 compteur={t("onboardingV2.etape", { current: 2, total: TOTAL_ETAPES })} avancee={avancee(2)} />
          <Text style={{ ...theme.typography.preset.h1, color: theme.colors.text.primary }} accessibilityRole="header">{t("onboardingV2.numero_titre")}</Text>
          <Text style={{ ...theme.typography.preset.body, color: theme.colors.text.secondary }}>{t("onboardingV2.numero_texte")}</Text>
          <View style={{ minHeight: 56, borderRadius: theme.radius.lg, borderWidth: 1, borderColor: montrerErreur ? theme.colors.state.danger : theme.colors.border.strong, flexDirection: "row", alignItems: "center", gap: theme.spacing.sm, paddingHorizontal: theme.spacing.md }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("onboardingV2.numero_pays")}
              onPress={() => setListe(true)}
              style={{ minHeight: 44, borderRadius: theme.radius.full, backgroundColor: theme.colors.surface.subtle, paddingHorizontal: theme.spacing.md, flexDirection: "row", alignItems: "center", gap: 4 }}
            >
              <Text style={{ fontFamily: "Gotham-Medium", fontSize: 14, color: theme.colors.text.primary }}>{pays} +{indicatif}</Text>
              <Ico name="chevron-down" size={16} />
            </Pressable>
            <TextInput
              accessibilityLabel={t("onboardingV2.numero_titre")}
              value={saisie}
              onChangeText={(v) => setSaisie(formaterSaisie(v))}
              placeholder={t("onboardingV2.numero_placeholder")}
              placeholderTextColor={theme.colors.text.tertiary}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              maxLength={16}
              style={{ flex: 1, fontFamily: "Gotham-Book", fontSize: 18, color: theme.colors.text.primary, minHeight: 48 }}
              testID="numero-saisie"
            />
          </View>
          {montrerErreur ? <Text style={{ ...theme.typography.preset.small, color: theme.colors.state.danger }}>{t("onboardingV2.numero_invalide")}</Text> : null}
          <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
            <Rassurance icone="lock" texte={t("onboardingV2.numero_jamais_affiche")} />
            <Rassurance icone="send" texte={t("onboardingV2.numero_verifie_bientot")} />
          </View>
          <View style={{ flex: 1 }} />
          <BoutonV2 label={t("onboardingV2.continuer")} onPress={() => void continuer()} disabled={!e164} busy={occupe} testID="numero-continuer" />
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={liste} transparent animationType="slide" onRequestClose={() => setListe(false)}>
        <Pressable accessibilityLabel={t("common.close")} style={{ flex: 1, backgroundColor: theme.colors.overlay.modal }} onPress={() => setListe(false)} />
        <View style={{ backgroundColor: theme.colors.surface.base, borderTopLeftRadius: theme.radius.card, borderTopRightRadius: theme.radius.card, padding: theme.spacing.base, paddingBottom: theme.spacing.xl }}>
          {INDICATIFS.map((i) => (
            <Pressable
              key={i.pays}
              accessibilityRole="radio"
              accessibilityState={{ selected: i.pays === pays }}
              onPress={() => { setPays(i.pays); setListe(false); }}
              style={{ minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: theme.colors.border.hairline }}
            >
              <Text style={{ ...theme.typography.preset.body, color: theme.colors.text.primary }}>{t(`onboarding.country.${i.pays}`)} · +{i.indicatif}</Text>
              {i.pays === pays ? <Ico name="check" size={20} color={theme.colors.brand.accent} /> : null}
            </Pressable>
          ))}
        </View>
      </Modal>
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
