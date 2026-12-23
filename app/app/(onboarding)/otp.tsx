// Vérification du code SMS à six chiffres. La démo exige un profil explicitement prévu pour cet usage.

import { MotionPressable } from "../../src/motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocalSearchParams, useRouter } from "expo-router";
import { doitEnvoyerLeCode } from "../../src/lib/otp-submit-guard";
import {
  Text,
  TextInput,
  View,
  KeyboardAvoidingView,
  Platform,
} from "react-native";

import { useTheme } from "../../src/theme/ThemeProvider";
import { useOnboardingDraft } from "../../src/store/onboarding-draft";
import { useSpawterStore } from "../../src/store/spawter-store";
import { track } from "../../src/lib/analytics";
import { isDemoMode, isSupabaseConfigured } from "../../src/lib/data-source";
import { backendAnonKey, backendUrl } from "../../src/lib/backend-identity";
import { envoyerCode, erreurSms } from "../../src/lib/connexion-v2";
import { supabase } from "../../src/lib/supabase";
import { parseMeuteHeritage } from "../../src/lib/meute-heritage";
import { BoutonV2 } from "../../src/components/onboarding/OnbV2";
import { Ico } from "../../src/components/primitives/Ico";

const CELL_COUNT = 6;
const RESEND_COOLDOWN_S = 30;
const DEMO_CODE = "123456";

// P11 — mask phone for analytics (`+225 XXXXXX 12` style) — pareil que phone.tsx.
// P-16 round 3 — Si le phone est trop court (deep-link malformé, troncation),
// on retourne `"REDACTED"` plutôt que le numéro en clair pour ne pas le leak
// dans les events analytics.
function maskPhone(p: string): string {
  if (p.length < 6) return "REDACTED";
  const head = p.slice(0, 4);
  const tail = p.slice(-2);
  return `${head} ${"X".repeat(Math.max(0, p.length - 6))} ${tail}`;
}

export default function OtpScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ phone?: string; demo?: string; anciens?: string }>();
  const phone = typeof params.phone === "string" ? params.phone : "";
  // D5 — gate strict : `?demo=1` n'est honoré QUE si le backend Supabase n'est
  // pas configuré. Empêche un deep-link prod de bypasser la session live.
  const demoMode = isDemoMode && params.demo === "1" && !isSupabaseConfigured;
  // Onboarding v2 : venu du chemin des anciens. Un numéro sans compte ne crée rien : la session est
  // refermée et l'écran renvoie vers Google, seule porte d'entrée des nouveaux.
  const anciens = params.anciens === "1";
  const [inconnu, setInconnu] = useState(false);
  const setDraftField = useOnboardingDraft((s) => s.setField);

  const refs = useRef<Array<TextInput | null>>([]);
  const [digits, setDigits] = useState<string[]>(() => Array(CELL_COUNT).fill(""));
  const [attempts, setAttempts] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [accountPending, setAccountPending] = useState(false);
  const authenticatedRef = useRef<{ owner: string | null } | null>(null);
  // Le verrou doit être SYNCHRONE. `submitting` est un état : il n'est visible
  // qu'au rendu suivant, donc deux appels partis dans le même tour le lisent
  // tous les deux à false. Une ref change tout de suite.
  const submittingRef = useRef(false);
  // Un code donné ne part qu'UNE fois. Sans ça, l'auto-envoi se rejoue dès que
  // le verrou retombe alors que les 6 chiffres sont toujours à l'écran.
  const codeDejaTenteRef = useRef<string | null>(null);

  const code = useMemo(() => digits.join(""), [digits]);
  const ready = code.length === CELL_COUNT;
  const friction = attempts >= 3;

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => setCooldown((c) => (c > 0 ? c - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  // ⚠️ Cet effet dépendait de `submitting`. À la fin d'une vérification, le
  // verrou retombe à false — l'effet se redéclenchait donc alors que les 6
  // chiffres étaient toujours saisis, et RENVOYAIT LE MÊME CODE.
  //
  // Vu sur la base : une seule ligne `otp_attempts` par demande, validée une
  // fois — et l'utilisateur voyait quand même « Aucun code en cours ». La
  // première requête consommait l'OTP et ouvrait la session ; la seconde ne
  // trouvait plus rien, et son erreur écrasait le succès à l'écran. Connexion
  // réussie côté serveur, échec affiché côté app.
  //
  // On ne dépend donc plus du verrou, et un code donné ne part qu'une fois.
  useEffect(() => {
    const feuVert = doitEnvoyerLeCode({
      complet: ready,
      friction,
      enCours: submittingRef.current,
      code,
      codeDejaTente: codeDejaTenteRef.current,
    });
    if (!feuVert) return;
    codeDejaTenteRef.current = code;
    void onSubmit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, friction, code]);

  const onChangeCell = (index: number, value: string) => {
    // P-16 — supporte le paste de N digits : si la value contient plusieurs
    // chiffres, on les distribue à partir de cell[0] (pas de l'index courant)
    // pour éviter de clobber les premiers digits quand iOS auto-fill SMS dump
    // arrive dans une cellule au milieu.
    const clean = value.replace(/\D/g, "");
    if (clean.length > 1) {
      const digitsPasted = clean.slice(0, CELL_COUNT).split("");
      setDigits((prev) => {
        const next = [...prev];
        for (let i = 0; i < digitsPasted.length && i < CELL_COUNT; i++) {
          const d = digitsPasted[i];
          if (typeof d === "string") next[i] = d;
        }
        return next;
      });
      const lastFilled = Math.min(digitsPasted.length - 1, CELL_COUNT - 1);
      refs.current[lastFilled]?.focus();
      return;
    }
    const ch = clean.slice(-1);
    setDigits((prev) => {
      const next = [...prev];
      next[index] = ch;
      return next;
    });
    if (ch && index < CELL_COUNT - 1) refs.current[index + 1]?.focus();
  };

  const onKeyPress = (
    index: number,
    e: { nativeEvent: { key: string } },
  ) => {
    if (e.nativeEvent.key === "Backspace" && !digits[index] && index > 0) {
      refs.current[index - 1]?.focus();
    }
  };

  const reset = () => {
    setDigits(Array(CELL_COUNT).fill(""));
    // Le champ est vidé : la prochaine saisie, même identique, doit repartir.
    codeDejaTenteRef.current = null;
    refs.current[0]?.focus();
  };

  // P-13 — flag d'unmount + AbortControllers stables pour annuler tout fetch
  // en cours quand le composant unmount.
  // P-13 round 3 — Séparer submit vs resend : un tap rapide submit → resend
  // tuait le fetch précédent et confondait l'UX (les 2 set des erreurs
  // différentes). Chaque flow a maintenant son propre controller.
  const mountedRef = useRef(true);
  const submitAbortRef = useRef<AbortController | null>(null);
  const resendAbortRef = useRef<AbortController | null>(null);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      submitAbortRef.current?.abort();
      submitAbortRef.current = null;
      resendAbortRef.current?.abort();
      resendAbortRef.current = null;
    };
  }, []);

  const recoverAccount = useCallback(async (abort: AbortController) => {
    const authenticated = authenticatedRef.current;
    if (!authenticated) return;
    try {
      const result = await useSpawterStore.getState().recoverAuthenticatedAccount(authenticated.owner, abort.signal);
      if (!mountedRef.current || abort.signal.aborted) return;
      if (result === "restored") router.replace("/(tabs)");
      else if (anciens && result === "new") {
        await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
        authenticatedRef.current = null;
        useOnboardingDraft.setState((state) => ({ draft: { ...state.draft, phone_e164: "", meute_heritage: null } }));
        if (mountedRef.current) setInconnu(true);
      } else if (anciens) router.push("/(onboarding)/carte");
      else router.push("/(onboarding)/profile");
    } catch (failure) {
      if (!mountedRef.current || abort.signal.aborted) return;
      const reason = failure instanceof Error && /^ACCOUNT_[A-Z_]+$/.test(failure.message)
        ? failure.message : "ACCOUNT_READ_FAILED";
      const message = reason === "ACCOUNT_INCOMPLETE" ? "auth.error_account_incomplete"
        : reason === "ACCOUNT_NO_SESSION" || reason === "ACCOUNT_SESSION_CHANGED"
          ? "auth.error_account_session" : "auth.error_account_recovery";
      setError(t(message));
    }
  }, [anciens, router, t]);

  const onSubmit = useCallback(async () => {
    if (submittingRef.current || resendAbortRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);

    // P-13 — abort un éventuel fetch submit précédent encore en vol.
    submitAbortRef.current?.abort();
    const abort = new AbortController();
    submitAbortRef.current = abort;

    try {
      // L'OTP a déjà été consommé : retenter uniquement la lecture du compte.
      if (authenticatedRef.current) {
        await recoverAccount(abort);
        return;
      }
      if (demoMode) {
        if (code !== DEMO_CODE) {
          // P-12 round 3 — `submitting` gate empêche le double-tap ; simple
          // read+set suffit, le functional setter alambiqué (P-19 round 2) est
          // remplacé par cette forme directe et lisible.
          const nextAttempts = attempts + 1;
          setAttempts(nextAttempts);
          if (mountedRef.current) setError(t("auth.error_invalid_otp"));
          track({
            name: "auth_otp_validated",
            properties: { method: "phone", success: false, attempts: nextAttempts, demo: true },
          });
          reset();
          return;
        }
        if (anciens) {
          // Mode démo : aucun compte n'existe, le chemin des anciens ne peut que renvoyer vers Google.
          setInconnu(true);
          return;
        }
        setDraftField("phone_e164", phone);
        track({
          name: "auth_otp_validated",
          properties: { method: "phone", demo: true, success: true },
        });
        track({ name: "auth_signed_in", properties: { method: "phone", demo: true } });
        track({
          name: "onboarding_step_completed",
          properties: { step: "phone", step_index: 2 },
        });
        router.push("/(onboarding)/profile");
        return;
      }

      const url = backendUrl.valeur;
      const anonKey = backendAnonKey.valeur;
      // ⚠️ Cet appel n'avait AUCUN délai d'attente — contrairement à l'envoi
      // du code, borné à 30 s. Sur une connexion mobile qui traîne, la requête
      // pouvait rester en vol indéfiniment : bouton figé, aucun retour.
      //
      // Et une coupure passagère suffisait à renvoyer la personne à la case
      // départ. L'app est faite pour Abidjan, en mobile : un réseau qui vacille
      // est le cas NORMAL, pas l'exception. On retente donc une fois, en
      // silence, avant de déclarer forfait.
      const VERIFY_TIMEOUT_MS = 30_000;
      const appelVerify = async (): Promise<Response> => {
        const minuterie = setTimeout(() => abort.abort(), VERIFY_TIMEOUT_MS);
        try {
          return await fetch(`${url}/functions/v1/otp-verify`, {
            method: "POST",
            headers: {
              "content-type": "application/json",
              apikey: anonKey,
              authorization: `Bearer ${anonKey}`,
            },
            body: JSON.stringify({ phone_e164: phone, otp_code: code }),
            signal: abort.signal,
          });
        } finally {
          clearTimeout(minuterie);
        }
      };

      let resp: Response;
      try {
        resp = await appelVerify();
      } catch (premierEchec) {
        // Un abort volontaire (démontage, nouvelle soumission) ne se retente
        // pas : seule une panne de transport mérite une seconde chance.
        if (abort.signal.aborted) throw premierEchec;
        if (!mountedRef.current) throw premierEchec;
        setError(t("auth.error_network_retry"));
        resp = await appelVerify();
      }

      if (!mountedRef.current) return;

      if (!resp.ok) {
        const message = await erreurSms(resp);
        if (!mountedRef.current || abort.signal.aborted) return;
        setError(t(message));
        if (message === "auth.error_invalid_otp" || message === "auth.error_otp_expired" ||
            message === "auth.error_otp_already_used") {
          const nextAttempts = attempts + 1;
          setAttempts(nextAttempts);
          track({
            name: "auth_otp_validated",
            properties: { method: "phone", success: false, attempts: nextAttempts },
          });
        }
        reset();
        return;
      }

      // Story 2.3a AC #3 — lit les tokens server-issued et ouvre la session
      // Supabase Auth côté SDK. Sans ça, `spawter-store.finalizeOnboarding`
      // throw FINALIZE_NO_AUTH_USER en mode live (review D2).
      const body = (await resp.json()) as {
        access_token?: string;
        refresh_token?: string;
        user_id?: string;
        // Chantier 13 archétypes — héritage quiz « La Meute » (claim par
        // téléphone côté Edge, migration 0033). Optionnel et ignorable.
        meute_heritage?: {
          claimed?: boolean;
          archetype?: string | null;
          pionnier_seq?: number | null;
          axes?: unknown;
          code?: string;
        } | null;
      };
      if (!mountedRef.current || abort.signal.aborted) return;
      if (!body?.access_token || !body.refresh_token) {
        setError(t("auth.error_no_tokens"));
        return;
      }
      // Le renouvellement peut réussir lorsque la validation de session échoue.
      let { error: sessionErr } = await supabase.auth.setSession({
        access_token: body.access_token,
        refresh_token: body.refresh_token,
      });
      if (sessionErr && mountedRef.current) {
        const { error: repliErr } = await supabase.auth.refreshSession({
          refresh_token: body.refresh_token,
        });
        if (!repliErr) sessionErr = null;
      }
      if (!mountedRef.current) return;
      if (sessionErr) {
        setError(t("auth.error_session_open"));
        return;
      }
      authenticatedRef.current = { owner: body.user_id ?? null };
      setAccountPending(true);

      setDraftField("phone_e164", phone);
      // Le preview avant création du profil et already_claimed sont valides.
      // Effacer aussi un ancien draft si ce téléphone n'a aucun héritage.
      setDraftField("meute_heritage", parseMeuteHeritage(body.meute_heritage));
      setDraftField("use_meute_axes", true);
      track({ name: "auth_otp_validated", properties: { method: "phone", success: true } });
      track({ name: "auth_signed_in", properties: { method: "phone" } });
      track({
        name: "onboarding_step_completed",
        properties: { step: "phone", step_index: 2 },
      });
      await recoverAccount(abort);
    } catch {
      // Un délai dépassé doit permettre une nouvelle saisie du même code.
      if (!mountedRef.current) return;
      setError(t("auth.error_network"));
      reset();
    } finally {
      // Ne pas reset l'abortRef si un autre call l'a déjà remplacé.
      if (submitAbortRef.current === abort) submitAbortRef.current = null;
      submittingRef.current = false;
      if (mountedRef.current) setSubmitting(false);
    }
  }, [anciens, attempts, code, demoMode, phone, recoverAccount, router, setDraftField, t]);

  const onResend = useCallback(async () => {
    if (cooldown > 0 || submittingRef.current || authenticatedRef.current || resendAbortRef.current) return;
    setError(null);
    const abort = new AbortController();
    resendAbortRef.current = abort;
    setSubmitting(true);
    try {
      if (!demoMode) {
        const issue = await envoyerCode(phone, abort.signal);
        if (!mountedRef.current || abort.signal.aborted) return;
        if (issue.kind === "erreur") {
          setError(t(issue.message));
          return;
        }
      }
      track({
        name: "auth_otp_sent",
        properties: { phone_masked: maskPhone(phone), resend: true, ...(demoMode ? { demo: true } : {}) },
      });
      setCooldown(RESEND_COOLDOWN_S);
      setAttempts(0);
      reset();
    } finally {
      if (resendAbortRef.current === abort) resendAbortRef.current = null;
      if (mountedRef.current) setSubmitting(false);
    }
  }, [cooldown, demoMode, phone, t]);

  if (inconnu) {
    return (
      <View testID="otp-anciens-inconnu" style={{ flex: 1, padding: theme.spacing.base, justifyContent: "center", gap: theme.spacing.base, backgroundColor: theme.colors.surface.base }}>
        <View style={{ borderRadius: theme.radius.lg, backgroundColor: theme.colors.surface.paper, padding: theme.spacing.md, flexDirection: "row", alignItems: "center", gap: theme.spacing.sm }}>
          <Ico name="user" size={20} color={theme.colors.text.secondary} />
          <Text style={{ flex: 1, ...theme.typography.preset.body, color: theme.colors.text.primary }}>{t("onboardingV2.anciens_inconnu")}</Text>
        </View>
        <BoutonV2 label={t("onboardingV2.anciens_retour_google")} onPress={() => router.replace("/")} testID="otp-anciens-google" />
      </View>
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
          {t("auth.otp_title")}
        </Text>
        <Text
          style={{
            ...theme.typography.preset.body,
            color: theme.colors.text.secondary,
            marginBottom: theme.spacing.xl,
          }}
        >
          {t("auth.otp_body")}
        </Text>

        <View style={{ flexDirection: "row", gap: theme.spacing.xs, justifyContent: "center" }}>
          {digits.map((d, i) => (
            <TextInput
              key={i}
              ref={(el) => {
                refs.current[i] = el;
              }}
              value={d}
              editable={!accountPending && !submitting}
              onChangeText={(v) => onChangeCell(i, v)}
              onKeyPress={(e) => onKeyPress(i, e)}
              keyboardType="number-pad"
              maxLength={1}
              autoFocus={i === 0}
              textContentType="oneTimeCode"
              autoComplete={Platform.OS === "android" ? "sms-otp" : undefined}
              testID={`otp-cell-${i}`}
              // 8 cases doivent tenir sur un écran 360dp : cases fluides
              // (flex) bornées à 44dp, au lieu d'une largeur fixe.
              // minWidth 0 : sur web, min-width:auto des flex items bloque le
              // rétrécissement des <input> → débordement ; sans effet sur Yoga.
              style={{
                flex: 1,
                minWidth: 0,
                maxWidth: 44,
                height: 52,
                borderWidth: 1,
                borderColor: theme.colors.border.subtle,
                borderRadius: theme.radius.md,
                backgroundColor: theme.colors.surface.raised,
                color: theme.colors.text.primary,
                fontSize: theme.typography.size.xl,
                textAlign: "center",
              }}
            />
          ))}
        </View>

        {demoMode ? (
          <Text
            style={{
              marginTop: theme.spacing.base,
              textAlign: "center",
              color: theme.colors.text.tertiary,
              fontSize: theme.typography.size.sm,
            }}
          >
            {t("auth.otp_demo_hint")}
          </Text>
        ) : null}

        {error ? (
          <Text
            style={{
              marginTop: theme.spacing.sm,
              textAlign: "center",
              color: theme.colors.state.danger,
              fontSize: theme.typography.size.sm,
            }}
          >
            {error}
          </Text>
        ) : null}

        {accountPending ? (
          <MotionPressable
            onPress={onSubmit}
            disabled={submitting}
            testID="otp-recover"
            accessibilityRole="button"
            accessibilityState={{ disabled: submitting }}
            style={{ marginTop: theme.spacing.lg, padding: theme.spacing.base }}
          >
            <Text style={{ ...theme.typography.preset.body, textAlign: "center", color: theme.colors.brand.accent }}>
              {t(submitting ? "auth.account_recovering" : "auth.account_retry")}
            </Text>
          </MotionPressable>
        ) : null}

        {/* AC #6 (Story 2.3a) — quand friction, Resend + Change phone sont
            rendus DANS le panneau pour matcher la spec Story 2.3 AC #2. */}
        {(() => {
          const actions = (
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                marginTop: theme.spacing.lg,
              }}
            >
              <MotionPressable
                onPress={onResend}
                disabled={cooldown > 0 || accountPending || submitting}
                testID="otp-resend"
                accessibilityRole="button"
                accessibilityState={{ disabled: cooldown > 0 || accountPending || submitting }}
              >
                <Text
                  style={{
                    ...theme.typography.preset.body,
                    color:
                      cooldown > 0 ? theme.colors.text.tertiary : theme.colors.brand.accent,
                    textDecorationLine: "underline",
                  }}
                >
                  {cooldown > 0
                    ? t("auth.otp_resend_cooldown", { seconds: cooldown })
                    : t("auth.otp_resend")}
                </Text>
              </MotionPressable>
              <MotionPressable
                onPress={() => router.back()}
                testID="otp-change-phone"
                accessibilityRole="button"
              >
                <Text
                  style={{
                    ...theme.typography.preset.body,
                    color: theme.colors.brand.accent,
                    textDecorationLine: "underline",
                  }}
                >
                  {t("auth.otp_change_phone")}
                </Text>
              </MotionPressable>
            </View>
          );

          if (friction) {
            return (
              <View
                testID="otp-friction"
                style={{
                  marginTop: theme.spacing.lg,
                  padding: theme.spacing.base,
                  backgroundColor: theme.colors.surface.subtle,
                  borderRadius: theme.radius.lg,
                }}
              >
                <Text
                  style={{
                    ...theme.typography.preset.h3,
                    color: theme.colors.text.primary,
                  }}
                >
                  {t("auth.otp_friction_title")}
                </Text>
                <Text
                  style={{
                    ...theme.typography.preset.body,
                    color: theme.colors.text.secondary,
                    marginTop: theme.spacing.xs,
                  }}
                >
                  {t("auth.otp_friction_body")}
                </Text>
                {actions}
              </View>
            );
          }

          return actions;
        })()}
      </View>
    </KeyboardAvoidingView>
  );
}
