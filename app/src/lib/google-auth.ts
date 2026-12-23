// Connexion Google native (bêta 2, drapeau `beta-google`).
//
// Le sélecteur de compte d'Android rend un jeton d'identité Google (`idToken`), que GoTrue échange
// contre une session SPAWT : `supabase.auth.signInWithIdToken({ provider: "google", token })`.
// Pas de nonce : la bibliothèque gratuite n'en demande pas, le jeton d'Android n'en porte donc pas,
// et GoTrue n'en exige que si le jeton en contient un.
//
// Trois garde-fous, pour que l'écran de connexion reste celui de la 63 tant que rien n'est prêt :
//  - sans identifiant client web valable (`extra.googleWebClientId`, sinon
//    `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`), Google ne s'affiche pas ;
//  - le module natif n'est chargé qu'au toucher : une app sans lui (Expo Go, web, tests) ne casse pas ;
//  - un compte neuf n'est ouvert que si la base accepte un Spawter sans numéro (migration 0107).
//    Sinon la session Google est refermée et l'écran le dit : aucun compte à moitié créé.

import Constants from "expo-constants";
import { Platform } from "react-native";
import { isSupabaseConfigured } from "./data-source";
import { supabase } from "./supabase";

type ModuleGoogle = typeof import("@react-native-google-signin/google-signin");

/** Pourquoi la connexion Google n'a pas abouti. Chaque raison a son message. */
export type RaisonGoogle =
  | "services" // services Google absents ou trop anciens sur le téléphone
  | "reseau" // pas de réseau, vers Google ou vers SPAWT
  | "fermee" // Google pas encore ouvert côté serveur (fournisseur éteint, base pas prête)
  | "config" // identifiants qui ne correspondent pas (client, empreinte SHA-1, audience)
  | "inconnue";

export type IssueGoogle =
  | { kind: "connecte"; owner: string }
  | { kind: "annule" }
  | { kind: "erreur"; raison: RaisonGoogle; detail: string };

const SUFFIXE_CLIENT = ".apps.googleusercontent.com";

/**
 * L'identifiant client web, lu d'abord dans le manifeste puis dans la variable de build.
 *
 * Le manifeste fait autorité dès qu'il porte la clé, même vide : `pin-backend-in-manifest.mjs` y
 * recopie ce que le profil EAS déclare, et une valeur vide veut dire « pas de Google », pas
 * « va voir ailleurs ». Une valeur qui n'a pas la forme d'un identifiant Google est refusée.
 */
export function lireWebClientId(extra: Record<string, unknown> | undefined, env: string | undefined): string | null {
  const brut = typeof extra?.googleWebClientId === "string" ? extra.googleWebClientId : env;
  const valeur = typeof brut === "string" ? brut.trim() : "";
  return valeur.length > SUFFIXE_CLIENT.length && valeur.endsWith(SUFFIXE_CLIENT) ? valeur : null;
}

export function googleWebClientId(): string | null {
  return lireWebClientId(
    Constants.expoConfig?.extra as Record<string, unknown> | undefined,
    // Accès littéral : Expo ne remplace `process.env.EXPO_PUBLIC_*` que sous cette forme.
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  );
}

/**
 * Google peut-il s'afficher sur cet écran ? Android seulement : l'iPhone demandera un client iOS,
 * son schéma d'URL et la connexion Apple. Le mode démo n'a pas de serveur pour échanger le jeton.
 */
export function connexionGooglePossible(): boolean {
  return isSupabaseConfigured && Platform.OS === "android" && googleWebClientId() !== null;
}

function chargerModule(): ModuleGoogle | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("@react-native-google-signin/google-signin") as ModuleGoogle;
  } catch {
    return null;
  }
}

function codeDe(erreur: unknown): string {
  if (erreur && typeof erreur === "object" && "code" in erreur) {
    const code = (erreur as { code?: unknown }).code;
    if (typeof code === "string" || typeof code === "number") return String(code);
  }
  return "";
}

function messageDe(erreur: unknown): string {
  if (erreur instanceof Error) return erreur.message;
  if (erreur && typeof erreur === "object" && "message" in erreur) return String((erreur as { message?: unknown }).message ?? "");
  return String(erreur ?? "");
}

/**
 * Range une erreur du sélecteur Google (Android) ou de GoTrue. Pure, pour être testée seule.
 * Codes d'Android : 7 = réseau, 10 = DEVELOPER_ERROR (client ou empreinte SHA-1 qui ne correspond pas),
 * 12500 = échec de la connexion (souvent la même cause). GoTrue : `provider_disabled` quand Google
 * n'est pas allumé, `signup_disabled` quand les inscriptions sont fermées.
 */
export function classerErreurGoogle(erreur: unknown, codesModule?: { PLAY_SERVICES_NOT_AVAILABLE?: string }): RaisonGoogle {
  const code = codeDe(erreur);
  const message = messageDe(erreur);
  const nom = erreur && typeof erreur === "object" && "name" in erreur ? String((erreur as { name?: unknown }).name) : "";
  if (code === "PLAY_SERVICES_NOT_AVAILABLE" || (codesModule?.PLAY_SERVICES_NOT_AVAILABLE && code === codesModule.PLAY_SERVICES_NOT_AVAILABLE)) return "services";
  if (erreur && typeof erreur === "object" && "status" in erreur &&
      typeof erreur.status === "number" && erreur.status >= 500) return "fermee";
  if (code === "7" || nom === "AuthRetryableFetchError" || /network request failed|failed to fetch|network ?error|timeout|timed out/i.test(message)) return "reseau";
  if (code === "provider_disabled" || code === "signup_disabled" || /provider.*not enabled|unsupported provider|signups? not allowed/i.test(message)) return "fermee";
  if (code === "10" || code === "12500" || /developer_error|audience|bad_jwt|invalid.*id.?token/i.test(`${code} ${message}`)) return "config";
  return "inconnue";
}

function detailDe(erreur: unknown): string {
  const code = codeDe(erreur);
  return `${code ? `${code} · ` : ""}${messageDe(erreur)}`.slice(0, 120);
}

/** Ouvre le sélecteur de compte Google et rend son jeton d'identité, ou ce qui l'en a empêché. */
export async function obtenirJetonGoogle(webClientId: string): Promise<{ kind: "jeton"; idToken: string } | Exclude<IssueGoogle, { kind: "connecte" }>> {
  const module = chargerModule();
  if (!module) return { kind: "erreur", raison: "config", detail: "MODULE_ABSENT" };
  const { GoogleSignin, statusCodes } = module;
  try {
    GoogleSignin.configure({ webClientId });
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const reponse = await GoogleSignin.signIn();
    if (reponse.type === "cancelled") return { kind: "annule" };
    const idToken = reponse.data?.idToken;
    // La session Google du téléphone ne sert qu'à obtenir ce jeton : on la referme pour que la
    // prochaine connexion propose à nouveau le choix du compte.
    void GoogleSignin.signOut().catch(() => undefined);
    if (typeof idToken !== "string" || !idToken.trim()) return { kind: "erreur", raison: "config", detail: "SANS_JETON" };
    return { kind: "jeton", idToken };
  } catch (erreur) {
    const code = codeDe(erreur);
    if (code === statusCodes.SIGN_IN_CANCELLED || code === statusCodes.IN_PROGRESS) return { kind: "annule" };
    return { kind: "erreur", raison: classerErreurGoogle(erreur, statusCodes), detail: detailDe(erreur) };
  }
}

/** Choix du compte Google, puis ouverture de la session SPAWT. Ne lève jamais. */
export async function connecterAvecGoogle(webClientId: string): Promise<IssueGoogle> {
  const jeton = await obtenirJetonGoogle(webClientId);
  if (jeton.kind !== "jeton") return jeton;
  try {
    const { data, error } = await supabase.auth.signInWithIdToken({ provider: "google", token: jeton.idToken });
    if (error) return { kind: "erreur", raison: classerErreurGoogle(error), detail: "ECHANGE_REFUSE" };
    // Une identité sans session ne permet pas de charger le compte.
    const owner = data?.session?.user?.id;
    if (!owner || (data.user?.id && data.user.id !== owner)) {
      return { kind: "erreur", raison: "inconnue", detail: "SANS_SESSION" };
    }
    return { kind: "connecte", owner };
  } catch (erreur) {
    return { kind: "erreur", raison: classerErreurGoogle(erreur), detail: "ECHANGE_REFUSE" };
  }
}

/**
 * La base accepte-t-elle un Spawter sans numéro ? `spawters.phone_e164` est NOT NULL en production
 * tant que la migration 0107 n'est pas appliquée ; elle ajoute aussi cette fonction, qui lit l'état
 * réel de la colonne. Fonction absente, erreur ou délai dépassé : non.
 */
export async function compteSansNumeroPossible(signal?: AbortSignal): Promise<boolean> {
  const abort = new AbortController();
  const stop = () => abort.abort();
  if (signal?.aborted) abort.abort();
  signal?.addEventListener("abort", stop);
  const minuterie = setTimeout(stop, 15_000);
  try {
    const { data, error } = await supabase.rpc("spawter_phone_optional").abortSignal(abort.signal);
    return !error && data === true;
  } catch {
    return false;
  } finally {
    clearTimeout(minuterie);
    signal?.removeEventListener("abort", stop);
  }
}

/**
 * Lier Google à un compte déjà ouvert par numéro (proposition, sans écran pour l'instant) :
 * ensuite, « Continuer avec Google » ouvre ce même compte. GoTrue doit avoir
 * `GOTRUE_SECURITY_MANUAL_LINKING_ENABLED=true`, sinon il refuse.
 */
export async function lierGoogleAuCompte(webClientId: string): Promise<IssueGoogle> {
  const jeton = await obtenirJetonGoogle(webClientId);
  if (jeton.kind !== "jeton") return jeton;
  try {
    const { data, error } = await supabase.auth.linkIdentity({ provider: "google", token: jeton.idToken });
    if (error) return { kind: "erreur", raison: classerErreurGoogle(error), detail: detailDe(error) };
    const owner = data.user?.id ?? data.session?.user.id;
    if (!owner) return { kind: "erreur", raison: "inconnue", detail: "SANS_SESSION" };
    return { kind: "connecte", owner };
  } catch (erreur) {
    return { kind: "erreur", raison: classerErreurGoogle(erreur), detail: detailDe(erreur) };
  }
}
