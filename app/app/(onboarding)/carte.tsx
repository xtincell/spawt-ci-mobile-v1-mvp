// Onboarding v2, étape 3 sur 4 : la carte de Spawter se remplit, une question à la fois.
// Prénom (repris de Google), commune en pastilles, date de naissance, genre, pays d'origine (facultatif).
// Mêmes champs du brouillon que l'écran Profil : `finalizeOnboarding` ne change pas.
import { MotionView } from "../../src/motion";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../src/theme/ThemeProvider";
import { useOnboardingDraft } from "../../src/store/onboarding-draft";
import { supabase } from "../../src/lib/supabase";
import { track } from "../../src/lib/analytics";
import { ageRangeFromDateOfBirth } from "../../src/lib/age-range";
import { hasMeuteCalibration } from "../../src/lib/meute-heritage";
import { avancee, ETAPES_CARTE, lireDate, prenomGoogle, TOTAL_ETAPES } from "../../src/lib/onboarding-v2";
import { BoutonV2, CarteV2, EnteteV2, PastilleV2 } from "../../src/components/onboarding/OnbV2";
import { CatMark } from "../../src/components/brand/CatMark";
import type { CountryCode, Gender } from "../../src/types/spawter";

// Mêmes listes que l'écran Profil (clés i18n `onboarding.commune.*`, `onboarding.country.*`).
const COMMUNES = ["cocody", "yopougon", "marcory", "plateau", "treichville", "koumassi", "abobo", "adjame", "port_bouet", "attecoube", "bingerville", "anyama", "songon", "autre"] as const;
const PAYS: CountryCode[] = ["CI", "CM", "SN", "BF", "ML", "GN", "TG", "BJ", "GH", "NG"];
const GENRES: Gender[] = ["femme", "homme", "autre", "non_renseigne"];

export default function CarteScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const draft = useOnboardingDraft((s) => s.draft);
  const setField = useOnboardingDraft((s) => s.setField);
  const [i, setI] = useState(0);
  // Un profil repris (compte sans Palais) garde sa date : « 1995-04-12 » se relit « 12/04/1995 ».
  const [dateTexte, setDateTexte] = useState(() => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(draft.date_of_birth ?? "");
    return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
  });
  const [deGoogle, setDeGoogle] = useState(false);
  const etape = ETAPES_CARTE[i] ?? "prenom";

  // Prénom proposé par Google, une seule fois, sans écraser ce que la personne a tapé.
  useEffect(() => {
    if (draft.display_name.trim()) return;
    void supabase.auth.getUser().then(({ data }) => {
      const p = prenomGoogle(data.user?.user_metadata as Record<string, unknown> | undefined);
      if (p && !useOnboardingDraft.getState().draft.display_name.trim()) {
        setField("display_name", p);
        setDeGoogle(true);
      }
    }).catch(() => undefined);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const prenomOk = draft.display_name.trim().length >= 2;
  const dateIso = lireDate(dateTexte).iso;
  const trancheAge = dateIso ? ageRangeFromDateOfBirth(dateIso) : null;
  const tropJeune = dateIso !== null && trancheAge === null;
  const pret = etape === "prenom" ? prenomOk
    : etape === "commune" ? draft.neighborhood.trim().length > 0
    : etape === "naissance" ? dateIso !== null && trancheAge !== null
    : etape === "genre" ? Boolean(draft.gender)
    : true;

  const suivante = () => {
    if (!pret) return;
    if (etape === "naissance" && dateIso) setField("date_of_birth", dateIso);
    if (i < ETAPES_CARTE.length - 1) { setI(i + 1); return; }
    track({ name: "onboarding_step_completed", properties: { step: "profile", step_index: 3 } });
    router.push(hasMeuteCalibration(useOnboardingDraft.getState().draft) ? "/(onboarding)/palais-reveal" : "/(onboarding)/palais");
  };
  const precedente = () => (i > 0 ? setI(i - 1) : router.back());

  const titre = t(`onboardingV2.${etape}_titre`);
  const aide = etape === "prenom" ? (deGoogle ? t("onboardingV2.prenom_google") : "")
    : etape === "naissance" ? t("onboardingV2.naissance_texte")
    : etape === "genre" ? t("onboardingV2.genre_texte")
    : etape === "origine" ? t("onboardingV2.origine_texte")
    : "";

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.base }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: theme.spacing.base, gap: theme.spacing.base }} keyboardShouldPersistTaps="handled">
          <EnteteV2 compteur={t("onboardingV2.etape_carte", { current: 3, total: TOTAL_ETAPES })} avancee={avancee(3, i, ETAPES_CARTE.length)} />
          <CarteV2 prenom={draft.display_name.trim()} commune={draft.neighborhood} avatar={<CatMark pose="salut" size={48} />} />
          <MotionView preset="fade" replayKey={etape} style={{ gap: theme.spacing.base }}>
            <Text style={{ ...theme.typography.preset.h1, color: theme.colors.text.primary }} accessibilityRole="header">{titre}</Text>
            {aide ? <Text style={{ ...theme.typography.preset.body, color: theme.colors.text.secondary }}>{aide}</Text> : null}

            {etape === "prenom" ? (
              <TextInput
                accessibilityLabel={titre}
                value={draft.display_name}
                onChangeText={(v) => { setDeGoogle(false); setField("display_name", v.slice(0, 40)); }}
                autoCapitalize="words"
                autoComplete="given-name"
                returnKeyType="next"
                onSubmitEditing={suivante}
                style={{ minHeight: 56, borderRadius: theme.radius.lg, borderWidth: 1, borderColor: theme.colors.border.strong, paddingHorizontal: theme.spacing.base, fontFamily: "Gotham-Book", fontSize: 18, color: theme.colors.text.primary }}
                testID="carte-prenom"
              />
            ) : null}
            {etape === "prenom" && draft.display_name.length > 0 && !prenomOk ? (
              <Text style={{ ...theme.typography.preset.small, color: theme.colors.state.danger }}>{t("onboardingV2.prenom_court")}</Text>
            ) : null}

            {etape === "commune" ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }} accessibilityRole="radiogroup">
                {COMMUNES.map((k) => {
                  const label = t(`onboarding.commune.${k}`);
                  return <PastilleV2 key={k} label={label} choisie={draft.neighborhood === label} onPress={() => setField("neighborhood", label)} testID={`carte-commune-${k}`} />;
                })}
              </View>
            ) : null}

            {etape === "naissance" ? (
              <>
                <TextInput
                  accessibilityLabel={titre}
                  value={dateTexte}
                  onChangeText={(v) => setDateTexte(lireDate(v).masque)}
                  placeholder={t("onboarding.dob_placeholder")}
                  placeholderTextColor={theme.colors.text.tertiary}
                  keyboardType="number-pad"
                  maxLength={10}
                  style={{ minHeight: 56, borderRadius: theme.radius.lg, borderWidth: 1, borderColor: tropJeune ? theme.colors.state.danger : theme.colors.border.strong, paddingHorizontal: theme.spacing.base, fontFamily: "Gotham-Book", fontSize: 18, color: theme.colors.text.primary }}
                  testID="carte-naissance"
                />
                {tropJeune ? <Text style={{ ...theme.typography.preset.small, color: theme.colors.state.danger }}>{t("onboarding.age_too_young")}</Text> : null}
              </>
            ) : null}

            {etape === "genre" ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }} accessibilityRole="radiogroup">
                {GENRES.map((g) => (
                  <PastilleV2 key={g} label={t(`onboarding.gender_${g}`)} choisie={draft.gender === g} onPress={() => setField("gender", g)} testID={`carte-genre-${g}`} />
                ))}
              </View>
            ) : null}

            {etape === "origine" ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }} accessibilityRole="radiogroup">
                {PAYS.map((c) => (
                  <PastilleV2 key={c} label={t(`onboarding.country.${c}`)} choisie={draft.origin_country_code === c} onPress={() => setField("origin_country_code", c)} testID={`carte-origine-${c}`} />
                ))}
              </View>
            ) : null}
          </MotionView>

          <View style={{ flex: 1 }} />
          <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
            {i > 0 ? (
              <View style={{ flex: 1 }}><BoutonV2 label={t("onboardingV2.retour")} onPress={precedente} variante="contour" /></View>
            ) : null}
            <View style={{ flex: 1 }}>
              {/* Origine facultative : un seul bouton, « Passer » tant que rien n'est choisi. */}
              <BoutonV2
                label={etape === "origine" && !draft.origin_country_code ? t("onboardingV2.passer") : t("onboardingV2.suivante")}
                onPress={suivante}
                disabled={!pret}
                testID="carte-suivante"
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
