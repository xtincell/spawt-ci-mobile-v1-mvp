// Connexion (onboarding v2) : numéro « à vérifier » et liaison d'un compte Google à un compte existant.
//
// - Le numéro donné après Google va dans `pending_phone_numbers` (migration 0109), jamais dans
//   `spawters.phone_e164` : il n'ouvre aucun compte et n'est pas unique.
// - Un compte créé par numéro ajoute Google depuis Réglages : `linkIdentity` avec le jeton d'identité
//   du sélecteur Google (GoTrue ≥ 2.169, liaison manuelle activée sur le serveur). Ensuite,
//   « Continuer avec Google » ouvre ce même compte.
import { supabase } from "./supabase";
import { googleWebClientId, obtenirJetonGoogle } from "./google-auth";
import { backendAnonKey, backendUrl } from "./backend-identity";

export { enregistrerNumeroAVerifier } from "./numero-a-verifier";

/** Liste fermée de messages. Aucune erreur brute du fournisseur n’est affichée. */
export async function erreurSms(resp: Response) {
  if (resp.status === 410) return "auth.error_sms_closed";
  if (resp.status === 429) return "auth.error_rate_limited";
  if (resp.status === 503) return "auth.error_sms_unavailable";
  if (resp.status >= 500) return "auth.error_server";
  try {
    const body = await resp.json();
    const code = typeof body?.error === "string" ? body.error : body?.error?.code;
    switch (code) {
      case "phone_login_closed": return "auth.error_sms_closed";
      case "phone_signup_closed": return "auth.error_signup_closed";
      case "ACCOUNT_BANNED": return "auth.error_account_suspended";
      case "invalid_phone": return "onboardingV2.numero_invalide";
      case "invalid_otp": return "auth.error_invalid_otp";
      case "no_pending_otp": return "auth.error_otp_expired";
      case "otp_already_used": return "auth.error_otp_already_used";
    }
  } catch { /* Réponse non JSON de la passerelle. */ }
  return "auth.error_server";
}

export type EnvoiCode =
  | { kind: "envoye" }
  | { kind: "erreur"; message: Awaited<ReturnType<typeof erreurSms>> | "auth.error_network" };

const ENVOI_TIMEOUT_MS = 30_000;

/** Demande initiale et renvoi passent par le même contrôle de disponibilité. */
export async function envoyerCode(phone_e164: string, signal?: AbortSignal): Promise<EnvoiCode> {
  if (signal?.aborted) return { kind: "erreur", message: "auth.error_network" };
  const abort = new AbortController();
  const relais = () => abort.abort();
  signal?.addEventListener("abort", relais);
  const minuterie = setTimeout(relais, ENVOI_TIMEOUT_MS);
  try {
    const cle = backendAnonKey.valeur;
    const resp = await fetch(`${backendUrl.valeur}/functions/v1/otp-send`, {
      method: "POST",
      headers: { "content-type": "application/json", apikey: cle, authorization: `Bearer ${cle}` },
      body: JSON.stringify({ phone_e164 }),
      signal: abort.signal,
    });
    if (!resp.ok) return { kind: "erreur", message: await erreurSms(resp) };
    // Un envoi simulé ou une réponse illisible ne justifie pas d’attendre un code.
    const corps = await resp.json().catch(() => null);
    if (corps?.success !== true || typeof corps.request_id !== "string" ||
        !corps.request_id.trim() || corps.request_id.startsWith("mock-")) {
      return { kind: "erreur", message: "auth.error_sms_unavailable" };
    }
    return { kind: "envoye" };
  } catch {
    return { kind: "erreur", message: "auth.error_network" };
  } finally {
    clearTimeout(minuterie);
    signal?.removeEventListener("abort", relais);
  }
}

export interface EtatConnexion {
  /** Numéro vérifié (compte par numéro) ou à vérifier (compte Google), masquable. */
  numero: { e164: string; verifie: boolean } | null;
  /** Adresse du compte Google lié, s'il y en a un. */
  google: { email: string } | null;
}

/** Ce que l'écran « Connexion » affiche. `phoneVerifie` vient du profil du Spawter. */
export async function lireConnexion(phoneVerifie: string | null): Promise<EtatConnexion> {
  let google: EtatConnexion["google"] = null;
  let aVerifier: string | null = null;
  try {
    const { data } = await supabase.auth.getUserIdentities();
    const g = data?.identities.find((i) => i.provider === "google");
    if (g) google = { email: String((g.identity_data as Record<string, unknown> | undefined)?.email ?? "") };
  } catch {
    google = null;
  }
  if (!phoneVerifie) {
    try {
      const r = await supabase.from("pending_phone_numbers").select("phone_e164").maybeSingle();
      aVerifier = (r.data as { phone_e164: string } | null)?.phone_e164 ?? null;
    } catch {
      aVerifier = null;
    }
  }
  const numero = phoneVerifie ? { e164: phoneVerifie, verifie: true } : aVerifier ? { e164: aVerifier, verifie: false } : null;
  return { numero, google };
}

export type IssueLiaison =
  | { kind: "lie"; email: string }
  | { kind: "annule" }
  | { kind: "erreur"; raison: "deja_pris" | "ferme" | "echec"; detail: string };

/** Classe le refus du serveur de connexion pour un message clair. */
export function classerLiaison(code: string, message: string): "deja_pris" | "ferme" | "echec" {
  const texte = `${code} ${message}`.toLowerCase();
  if (/identity_already_exists|already linked|already exists|identity is already/.test(texte)) return "deja_pris";
  if (/manual_linking_disabled|manual linking|linking.*disabled|provider_disabled/.test(texte)) return "ferme";
  return "echec";
}

/** Choix du compte Google, puis liaison au compte connecté. Ne lève jamais. */
export async function lierCompteGoogle(): Promise<IssueLiaison> {
  const webClientId = googleWebClientId();
  if (!webClientId) return { kind: "erreur", raison: "ferme", detail: "SANS_CLIENT" };
  const jeton = await obtenirJetonGoogle(webClientId);
  if (jeton.kind === "annule") return { kind: "annule" };
  if (jeton.kind !== "jeton") return { kind: "erreur", raison: "echec", detail: jeton.kind === "erreur" ? jeton.detail : "SANS_JETON" };
  try {
    const { data, error } = await supabase.auth.linkIdentity({ provider: "google", token: jeton.idToken });
    if (error) {
      const code = String((error as { code?: string }).code ?? "");
      return { kind: "erreur", raison: classerLiaison(code, error.message ?? ""), detail: `${code} ${error.message ?? ""}`.trim().slice(0, 120) };
    }
    const identite = (data as { user?: { identities?: { provider: string; identity_data?: Record<string, unknown> }[] } } | null)?.user?.identities?.find((i) => i.provider === "google");
    return { kind: "lie", email: String(identite?.identity_data?.email ?? "") };
  } catch (e) {
    return { kind: "erreur", raison: "echec", detail: e instanceof Error ? e.message.slice(0, 120) : "INCONNUE" };
  }
}
