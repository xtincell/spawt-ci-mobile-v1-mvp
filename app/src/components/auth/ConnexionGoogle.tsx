// Connexion Google en premier (bêta 2, drapeau `beta-google`), sur l'écran du numéro.
//
// Deux boutons : « Continuer avec Google », plein, puis « Continuer avec ton numéro », à contour,
// qui ouvre le flux OTP de la 63 sans rien y changer. Le numéro reste là pour le compte d'examen
// de Google Play, pour les comptes déjà ouverts par numéro et pour les téléphones sans Google.
//
// Grammaire : bouton plein de 48 aux coins pleins, bouton à contour de 2, cibles de 44 au moins,
// pression à 0,98 (mouvement réduit : le fond fonce, sans échelle), une action = un libellé.

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { useTheme } from "../../theme/ThemeProvider";
import { useReducedMotion } from "../GoutSheet";
import { track } from "../../lib/analytics";
import {
  compteSansNumeroPossible,
  connecterAvecGoogle,
  googleWebClientId,
  type RaisonGoogle,
} from "../../lib/google-auth";
import { supabase } from "../../lib/supabase";
import { useOnboardingDraft } from "../../store/onboarding-draft";
import { useSpawterStore } from "../../store/spawter-store";

const MESSAGES: Record<RaisonGoogle, string> = {
  services: "betaGoogle.error_services",
  reseau: "betaGoogle.error_network",
  fermee: "betaGoogle.error_closed",
  config: "betaGoogle.error_config",
  inconnue: "betaGoogle.error_unknown",
};

export type ConnexionGoogle = {
  busy: boolean;
  erreur: string | null;
  detail: string | null;
  lancer: () => Promise<void>;
  effacer: () => void;
};

/**
 * Le parcours après le toucher : choix du compte, session, puis la suite exacte de l'OTP
 * (`recoverAuthenticatedAccount`) : compte retrouvé → l'app ; compte neuf ou incomplet → le profil.
 * Onboarding v2 (`v2`) : compte neuf → les deux accords ; profil sans Palais → la carte de Spawter.
 * Annuler ne fait rien. Chaque erreur dit quoi faire, et propose le numéro.
 */
export function useConnexionGoogle({ v2 = false }: { v2?: boolean } = {}): ConnexionGoogle {
  const { t } = useTranslation();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const enCoursRef = useRef(false);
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

  const effacer = useCallback(() => {
    setErreur(null);
    setDetail(null);
  }, []);

  const lancer = useCallback(async () => {
    if (enCoursRef.current) return;
    const webClientId = googleWebClientId();
    if (!webClientId) return;
    enCoursRef.current = true;
    setBusy(true);
    setErreur(null);
    setDetail(null);
    abortRef.current?.abort();
    const abort = new AbortController();
    abortRef.current = abort;
    const encoreLa = () => mountedRef.current && !abort.signal.aborted;
    try {
      const issue = await connecterAvecGoogle(webClientId);
      if (!encoreLa() || issue.kind === "annule") return;
      if (issue.kind === "erreur") {
        setErreur(t(MESSAGES[issue.raison]));
        setDetail(`GOOGLE · ${issue.detail}`);
        return;
      }
      // Un numéro tapé plus tôt sur cet écran n'a pas été vérifié : il ne suit pas le compte Google.
      // Le consentement donné juste avant reste acquis (setField l'effacerait au changement de numéro).
      useOnboardingDraft.setState((state) => ({
        draft: { ...state.draft, phone_e164: "", meute_heritage: null },
      }));
      track({ name: "auth_signed_in", properties: { method: "google" } });
      track({ name: "onboarding_step_completed", properties: { step: "phone", step_index: 2 } });
      const compte = await useSpawterStore.getState().recoverAuthenticatedAccount(issue.owner, abort.signal);
      if (!encoreLa()) return;
      if (compte === "restored") {
        router.replace("/(tabs)");
        return;
      }
      if (compte === "new" && !(await compteSansNumeroPossible(abort.signal))) {
        // La base exige encore un numéro (migration 0107 pas appliquée) : refermer la session plutôt
        // que créer un profil que le serveur refusera.
        await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
        if (!encoreLa()) return;
        setErreur(t("betaGoogle.error_closed"));
        setDetail("GOOGLE · 0107");
        return;
      }
      if (!encoreLa()) return;
      if (v2) {
        router.push(compte === "resume" ? "/(onboarding)/carte" : "/(onboarding)/accords");
        return;
      }
      router.push("/(onboarding)/profile");
    } catch (failure) {
      if (!encoreLa()) return;
      const reason = failure instanceof Error && /^ACCOUNT_[A-Z_]+$/.test(failure.message) ? failure.message : "ACCOUNT_READ_FAILED";
      setErreur(t(reason === "ACCOUNT_INCOMPLETE" ? "auth.error_account_incomplete" : "betaGoogle.error_account"));
      setDetail(`GOOGLE · ${reason}`);
    } finally {
      if (abortRef.current === abort) abortRef.current = null;
      enCoursRef.current = false;
      if (mountedRef.current) setBusy(false);
    }
  }, [router, t, v2]);

  return { busy, erreur, detail, lancer, effacer };
}

type BoutonProps = {
  variante: "plein" | "contour";
  label: string;
  onPress: () => void;
  disabled?: boolean;
  testID: string;
};

/** Bouton plein (vert de l'action principale) ou à contour, 48 de haut, coins pleins. */
export function BoutonConnexion({ variante, label, onPress, disabled = false, testID }: BoutonProps) {
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const reduit = useReducedMotion();
  const plein = variante === "plein";
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy: disabled && plein }}
      style={({ pressed }) => ({
        minHeight: 48,
        paddingHorizontal: spacing.base,
        borderRadius: radius.full,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: plein ? 0 : 2,
        borderColor: colors.brand.accent,
        backgroundColor: plein
          ? pressed && reduit ? colors.brand.deep : colors.brand.accent
          : pressed && reduit ? colors.surface.subtle : colors.surface.raised,
        opacity: disabled ? 0.6 : 1,
        transform: [{ scale: pressed && !reduit && !disabled ? 0.98 : 1 }],
      })}
    >
      <Text
        maxFontSizeMultiplier={1.3}
        style={{ ...preset.body, fontFamily: "Gotham-Bold", textAlign: "center", color: plein ? colors.text.inverse : colors.brand.accent }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** Le message d'une erreur Google, et son code pour le diagnostic (lisible et sélectionnable). */
export function ErreurConnexion({ erreur, detail }: { erreur: string | null; detail: string | null }) {
  const { colors, spacing, typography: { preset } } = useTheme();
  if (!erreur) return null;
  return (
    <View style={{ marginTop: spacing.md, gap: spacing.xs }}>
      <Text testID="phone-google-error" style={{ ...preset.body, color: colors.state.danger, textAlign: "center" }}>
        {erreur}
      </Text>
      {detail ? (
        <Text selectable testID="phone-google-detail" style={{ ...preset.small, color: colors.text.secondary, textAlign: "center" }}>
          {detail}
        </Text>
      ) : null}
    </View>
  );
}

type ChoixProps = {
  google: ConnexionGoogle;
  onNumero: () => void;
  /** Le bouton Apple de la 63 (iOS seulement), placé sous les deux choix. */
  apple?: ReactNode;
};

/** L'écran d'arrivée : Google d'abord, le numéro en secours. */
export function ChoixConnexion({ google, onNumero, apple }: ChoixProps) {
  const { t } = useTranslation();
  const { colors, spacing, typography: { preset } } = useTheme();
  return (
    <View testID="phone-google-first" style={{ flex: 1, padding: spacing.lg, justifyContent: "center", backgroundColor: colors.surface.base }}>
      <Text accessibilityRole="header" style={{ ...preset.h1, color: colors.text.primary, marginBottom: spacing.sm }}>
        {t("betaGoogle.title")}
      </Text>
      <Text style={{ ...preset.body, color: colors.text.secondary, marginBottom: spacing.xl }}>
        {t("betaGoogle.body")}
      </Text>
      <View style={{ gap: spacing.md }}>
        <BoutonConnexion
          variante="plein"
          testID="phone-google"
          label={google.busy ? t("betaGoogle.busy") : t("auth.google")}
          disabled={google.busy}
          onPress={() => void google.lancer()}
        />
        <BoutonConnexion
          variante="contour"
          testID="phone-choose-number"
          label={t("betaGoogle.phone")}
          disabled={google.busy}
          onPress={() => {
            google.effacer();
            onNumero();
          }}
        />
      </View>
      <Text style={{ ...preset.small, color: colors.text.secondary, textAlign: "center", marginTop: spacing.sm }}>
        {t("betaGoogle.phone_hint")}
      </Text>
      {apple}
      <ErreurConnexion erreur={google.erreur} detail={google.detail} />
    </View>
  );
}
