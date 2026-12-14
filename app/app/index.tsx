// Splash / écran d'accueil (premier contact) — Story 2.2 (FR-040 + UX spec gr-night)
// Moment d'identité gr-night : fond LinearGradient (palette.black → bleu nuit).
//
// R23 (build 8) — l'animation d'ouverture (logo carte qui se trace → Moka)
// vit désormais dans <AppOpening /> au Root layout et joue à CHAQUE lancement.
// Cet écran ne rejoue plus sa propre séquence logo→Moka (le « truc étrange au
// premier lancement » du build 7 : double animation enchaînée) : il rend
// directement Moka « salut » + wordmark + tagline + CTA.
// CTA « Rejoindre la bande » → émet onboarding_started avant nav.
//
// Onboarding v2 (drapeau `onboarding-v2`, Google possible) : un seul bouton, « Continuer avec Google ».
// Le numéro reste pour les comptes déjà créés, en lien discret ; « Reprendre avec un code » ne bouge pas.

import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { ActivityIndicator, Platform, Pressable, Text, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../src/theme/ThemeProvider";
import { gradient } from "../src/theme/tokens";
import { CatMark } from "../src/components/brand/CatMark";
import { track } from "../src/lib/analytics";
import { useOnboardingDraft } from "../src/store/onboarding-draft";
import { useFlag } from "../src/store/feature-flags";
import { connexionGooglePossible } from "../src/lib/google-auth";
import { useConnexionGoogle } from "../src/components/auth/ConnexionGoogle";
import { LogoGoogle } from "../src/components/auth/LogoGoogle";

const ART_SIZE = 200;

export default function SplashScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const v2 = useFlag("onboarding-v2") && connexionGooglePossible();
  const google = useConnexionGoogle({ v2: true });

  const demarrer = () => {
    // P18 — idempotent : ne pas écraser un started_at déjà posé si l'utilisateur
    // re-tape le CTA (ex: back depuis consent puis re-Splash).
    const draftState = useOnboardingDraft.getState();
    if (draftState.draft.started_at === null) {
      draftState.setField("started_at", Date.now());
    }
    track({ name: "onboarding_started", properties: {} });
  };

  const onStart = () => {
    demarrer();
    router.push("/(onboarding)/consent");
  };

  const onGoogle = () => {
    demarrer();
    void google.lancer();
  };

  return (
    <LinearGradient colors={gradient.night} style={styles.root}>
      <View style={styles.content}>
        <CatMark
          pose="salut"
          size={ART_SIZE}
          style={{ marginBottom: theme.spacing.lg }}
        />

        <Text
          style={[
            styles.brand,
            {
              ...theme.typography.preset.display,
              color: theme.colors.brand.primary,
              marginBottom: theme.spacing.md,
            },
          ]}
        >
          SPAWT
        </Text>
        <Text
          style={[
            styles.tagline,
            {
              color: theme.colors.text.inverseSecondary,
              fontSize: theme.typography.size.lg,
              lineHeight: theme.typography.size.lg * theme.typography.lineHeight.normal,
            },
          ]}
        >
          {t("splash.tagline")}
        </Text>
      </View>

      <View
        style={[
          styles.cta,
          {
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: theme.spacing.xl,
          },
        ]}
      >
        {v2 ? (
          <View style={{ gap: theme.spacing.sm }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("onboardingV2.google")}
              accessibilityState={{ disabled: google.busy, busy: google.busy }}
              disabled={google.busy}
              onPress={onGoogle}
              testID="accueil-google"
              style={({ pressed }) => ({
                minHeight: 48,
                borderRadius: theme.radius.full,
                backgroundColor: theme.colors.text.inverse,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: theme.spacing.sm,
                paddingHorizontal: theme.spacing.lg,
                opacity: google.busy ? 0.8 : 1,
                transform: [{ scale: pressed && !google.busy ? 0.98 : 1 }],
              })}
            >
              {google.busy ? <ActivityIndicator color={theme.colors.text.primary} /> : <LogoGoogle size={20} />}
              <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: "Gotham-Bold", fontSize: 14, lineHeight: 18, color: theme.colors.text.primary }}>
                {google.busy ? t("onboardingV2.google_busy") : t("onboardingV2.google")}
              </Text>
            </Pressable>
            {google.erreur ? (
              <View style={{ borderRadius: theme.radius.lg, backgroundColor: theme.colors.surface.paper, padding: theme.spacing.md, gap: 4 }}>
                <Text testID="accueil-google-erreur" style={{ ...theme.typography.preset.body, color: theme.colors.state.danger, textAlign: "center" }}>
                  {google.erreur}
                </Text>
                {google.detail ? (
                  <Text selectable style={{ ...theme.typography.preset.small, color: theme.colors.text.secondary, textAlign: "center" }}>
                    {google.detail}
                  </Text>
                ) : null}
              </View>
            ) : null}
            <Pressable
              accessibilityRole="link"
              disabled={google.busy}
              onPress={() => {
                google.effacer();
                router.push("/(onboarding)/anciens");
              }}
              testID="accueil-anciens"
              style={{ minHeight: 44, justifyContent: "center" }}
            >
              <Text style={{ fontFamily: "Gotham-Bold", fontSize: 14, lineHeight: 18, color: theme.colors.text.inverse, textAlign: "center", textDecorationLine: "underline" }}>
                {t("onboardingV2.anciens_lien")}
              </Text>
            </Pressable>
            {Platform.OS === "android" ? (
              <Pressable accessibilityRole="link" onPress={() => router.push("/reprendre")} testID="pilot-enter-code" style={{ minHeight: 44, justifyContent: "center" }}>
                <Text style={{ fontFamily: "Gotham-Medium", fontSize: 12, lineHeight: 16, color: theme.colors.brand.primary, textAlign: "center" }}>
                  {t("pilot.title")}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : (<>
        <Pressable
          accessibilityRole="button"
          onPress={onStart}
          testID="splash-start"
          style={({ pressed }) => [
            {
              backgroundColor: theme.colors.brand.primary,
              paddingVertical: theme.spacing.base,
              borderRadius: theme.radius.lg,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Text
            style={{
              color: theme.colors.text.onBrand,
              fontSize: theme.typography.size.lg,
              fontWeight: theme.typography.weight.semibold,
              textAlign: "center",
            }}
          >
            {t("splash.cta_start")}
          </Text>
        </Pressable>
        {Platform.OS === "android" && <Pressable accessibilityRole="button" onPress={() => router.push("/reprendre")} testID="pilot-enter-code" style={{padding:12}}>
          <Text style={{textAlign:"center",color:theme.colors.text.inverseSecondary}}>{t("pilot.title")}</Text>
        </Pressable>}
        </>)}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "space-between" },
  content: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 32 },
  brand: { letterSpacing: 4 },
  tagline: { textAlign: "center", maxWidth: 320 },
  cta: {},
});
