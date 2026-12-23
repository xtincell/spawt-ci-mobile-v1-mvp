// Étape Phone — Story 2.3 (FR-001) + Story 2.3a (Google/Apple Sign-In)
// Envoie un OTP via Edge Function `otp-send` puis navigue vers /otp.
// Mode démo : pas d'appel réseau, navigation directe avec params.demo="1".
//
// Méthodes secondaires Google + Apple : rendues sous le bouton OTP primaire
// (Story 2.3a AC #1+#2). Apple iOS only via `isAvailableAsync()`.
//
// Bêta 2 (`beta-google`) : quand la connexion Google native est possible, l'écran s'ouvre sur
// « Continuer avec Google », puis « Continuer avec ton numéro », qui montre le flux OTP ci-dessous,
// inchangé. Drapeau éteint ou Google impossible : l'écran de la 63, à l'identique.

import { MotionPressable } from "../../src/motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import {
  Text,
  TextInput,
  View,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useTheme } from "../../src/theme/ThemeProvider";
import { useOnboardingDraft } from "../../src/store/onboarding-draft";
import { track } from "../../src/lib/analytics";
import { isDemoMode, isSupabaseConfigured } from "../../src/lib/data-source";
import { envoyerCode } from "../../src/lib/connexion-v2";
import { GoogleButton, googleSignInAvailable } from "../../src/components/auth/GoogleButton";
import { AppleButton } from "../../src/components/auth/AppleButton";
import {
  BoutonConnexion,
  ChoixConnexion,
  ErreurConnexion,
  useConnexionGoogle,
} from "../../src/components/auth/ConnexionGoogle";
import { connexionGooglePossible } from "../../src/lib/google-auth";
import { useFlag } from "../../src/store/feature-flags";

// P7 — CIV mobile numbers (post-2022 renumbering, ARTCI). Tous les opérateurs :
//   Orange : 07, 08, 09 ; MTN : 04, 05, 06 ; Moov : 01, 02, 03 — prefix `0[1-9]`.
//   `2X` : landlines Abidjan / autres zones (reste valide).
const CIV_MOBILE_RE = /^\+225(0[1-9]\d{8}|2\d{8})$/;
const FALLBACK_RE = /^\+\d{10,15}$/;

// P-16 round 3 — Phone trop court → REDACTED plutôt que clear en analytics.
function maskPhone(p: string): string {
  if (p.length < 6) return "REDACTED";
  const head = p.slice(0, 4);
  const tail = p.slice(-2);
  return `${head} ${"X".repeat(p.length - 6)} ${tail}`;
}

export default function PhoneScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const setDraftField = useOnboardingDraft((s) => s.setField);
  const initial = useOnboardingDraft((s) => s.draft.phone_e164);
  const [phone, setPhone] = useState<string>(initial && initial.length > 0 ? initial : "+225");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [oauthError, setOauthError] = useState<string | null>(null);
  // Bêta 2 — Google d'abord. `mode` ne sert que drapeau allumé.
  const googleDabord = useFlag("beta-google") && connexionGooglePossible();
  const [mode, setMode] = useState<"choix" | "numero">("choix");
  const google = useConnexionGoogle();

  const mountedRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, []);

  const onOauthError = useCallback((key: string) => setOauthError(t(key)), [t]);

  const valid = CIV_MOBILE_RE.test(phone) || FALLBACK_RE.test(phone);

  const onSubmit = async () => {
    if (!valid || sending || abortRef.current || google.busy) return;
    setError(null);
    // P-18 — reset oauthError pour ne pas garder une erreur Google/Apple
    // périmée affichée pendant le flow OTP.
    setOauthError(null);
    google.effacer();
    const previousPhone = useOnboardingDraft.getState().draft.phone_e164;
    setDraftField("phone_e164", phone);
    if (previousPhone && previousPhone !== phone) {
      router.replace("/(onboarding)/consent");
      return;
    }

    if (!isSupabaseConfigured) {
      if (!isDemoMode) {
        setError(t("auth.error_sms_unavailable"));
        return;
      }
      // P-18 round 3 — gate via `sending` pour éviter le double-tap qui pousse
      // 2× vers /otp dans la même milliseconde.
      setSending(true);
      track({
        name: "auth_otp_sent",
        properties: { phone_masked: maskPhone(phone), demo: true },
      });
      router.push({
        pathname: "/(onboarding)/otp",
        params: { phone, demo: "1" },
      });
      // `setSending(false)` non nécessaire — composant unmount à la nav.
      return;
    }

    setSending(true);
    const abort = new AbortController();
    abortRef.current = abort;
    try {
      const issue = await envoyerCode(phone, abort.signal);
      if (!mountedRef.current || abort.signal.aborted) return;
      if (issue.kind === "erreur") {
        setError(t(issue.message));
        return;
      }
      track({ name: "auth_otp_sent", properties: { phone_masked: maskPhone(phone) } });
      router.push({ pathname: "/(onboarding)/otp", params: { phone } });
    } finally {
      if (abortRef.current === abort) abortRef.current = null;
      if (mountedRef.current) setSending(false);
    }
  };

  if (googleDabord && mode === "choix") {
    return (
      <ChoixConnexion
        google={google}
        onNumero={() => setMode("numero")}
        apple={<AppleButton onError={onOauthError} />}
      />
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: theme.colors.surface.base }}
    >
      <View style={{ flex: 1, padding: theme.spacing.lg, justifyContent: "center" }}>
        <Text
          style={{
            ...theme.typography.preset.h1,
            color: theme.colors.text.primary,
            marginBottom: theme.spacing.sm,
          }}
        >
          {t("auth.phone_title")}
        </Text>
        <Text
          style={{
            ...theme.typography.preset.body,
            color: theme.colors.text.secondary,
            marginBottom: theme.spacing.xl,
          }}
        >
          {t("auth.phone_body")}
        </Text>

        <TextInput
          value={phone}
          editable={!sending && !google.busy}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          autoFocus
          placeholder={t("auth.phone_placeholder")}
          placeholderTextColor={theme.colors.text.tertiary}
          testID="phone-input"
          style={{
            borderWidth: 1,
            borderColor: theme.colors.border.subtle,
            borderRadius: theme.radius.lg,
            padding: theme.spacing.base,
            color: theme.colors.text.primary,
            fontSize: theme.typography.size.lg,
            backgroundColor: theme.colors.surface.raised,
          }}
        />

        {error ? (
          <Text
            style={{
              marginTop: theme.spacing.sm,
              color: theme.colors.state.danger,
              fontSize: theme.typography.size.sm,
            }}
          >
            {error}
          </Text>
        ) : null}

        <MotionPressable
          disabled={!valid || sending || google.busy}
          onPress={() => void onSubmit()}
          testID="phone-send"
          accessibilityRole="button"
          accessibilityState={{ disabled: !valid || sending || google.busy }}
          style={({ pressed }) => ({
            marginTop: theme.spacing.xl,
            backgroundColor:
              valid && !sending ? theme.colors.brand.accent : theme.colors.border.subtle,
            paddingVertical: theme.spacing.base,
            borderRadius: theme.radius.lg,
            opacity: valid && !sending && pressed ? 0.85 : 1,
          })}
        >
          <Text
            style={{
              color:
                valid && !sending ? theme.colors.text.inverse : theme.colors.text.tertiary,
              fontSize: theme.typography.size.lg,
              fontWeight: theme.typography.weight.semibold,
              textAlign: "center",
            }}
          >
            {t("auth.send_otp")}
          </Text>
        </MotionPressable>

        {/* Story 2.3a AC #1+#2 — séparateur "Or" + méthodes secondaires.
            Google : tous OS via expo-auth-session (Expo Go compat).
            Apple  : iOS only, masqué sur Android par AppleButton interne. */}
        {googleDabord || googleSignInAvailable() || Platform.OS === "ios" ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginTop: theme.spacing.xl,
              gap: theme.spacing.sm,
            }}
          >
            <View style={{ flex: 1, height: 1, backgroundColor: theme.colors.border.subtle }} />
            <Text
              style={{
                color: theme.colors.text.tertiary,
                fontSize: theme.typography.size.sm,
              }}
            >
              {t("auth.or_separator")}
            </Text>
            <View style={{ flex: 1, height: 1, backgroundColor: theme.colors.border.subtle }} />
          </View>
        ) : null}

        {googleDabord ? (
          <View style={{ marginTop: theme.spacing.base }}>
            <BoutonConnexion
              variante="contour"
              testID="phone-google"
              label={google.busy ? t("betaGoogle.busy") : t("auth.google")}
              disabled={google.busy || sending}
              onPress={() => {
                setError(null);
                setOauthError(null);
                void google.lancer();
              }}
            />
          </View>
        ) : (
          <GoogleButton onError={onOauthError} />
        )}
        <AppleButton onError={onOauthError} />

        {oauthError ? (
          <Text
            testID="phone-oauth-error"
            style={{
              marginTop: theme.spacing.sm,
              color: theme.colors.state.danger,
              fontSize: theme.typography.size.sm,
              textAlign: "center",
            }}
          >
            {oauthError}
          </Text>
        ) : null}
        {googleDabord ? <ErreurConnexion erreur={google.erreur} /> : null}
      </View>
    </KeyboardAvoidingView>
  );
}
