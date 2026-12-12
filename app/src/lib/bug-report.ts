// Bêta 2 (`beta-bug`) : « Signaler un bug » en un toucher.
//
// - L'écran d'où l'on vient part dans le diagnostic (`screenContext`), réduit à sa route :
//   noms de route et identifiants seulement, tout autre segment (jeton de liste, texte) devient « * ».
// - Juste avant d'ouvrir le formulaire, l'écran est capturé (react-native-view-shot, déjà dans l'app) ;
//   le Spawter choisit ensuite de joindre cette capture, ou une image de sa galerie. Rien ne part sans lui.
// - Le retour part d'abord, seul (submit_app_feedback, 0082). La capture suit : dépôt privé dans le seau
//   `app-feedback`, puis rattachement (attach_app_feedback_capture, 0104). Sans la migration 0104, le
//   retour est reçu quand même, et l'écran dit que la capture n'est pas partie.

import { Platform } from "react-native";
import { isSupabaseConfigured } from "./data-source";
import { withReadTimeout } from "./data-read-error";
import { readUploadBody } from "./upload-body";

export const BETA_BUG_FLAG = "beta-bug";
export const FEEDBACK_CAPTURE_BUCKET = "app-feedback";
/** Même borne que le seau (0104). */
export const FEEDBACK_CAPTURE_MAX_BYTES = 3 * 1024 * 1024;
/** Largeur maximale d'une image envoyée : lisible par l'équipe, légère sur le réseau. */
const CAPTURE_MAX_WIDTH = 1440;
const CAPTURE_TTL_MS = 10 * 60_000;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const ROUTE_SEGMENT = /^[a-z][a-z0-9-]{0,31}$/;

/**
 * Route de l'écran, sans rien de personnel : les noms de route et les identifiants restent,
 * tout autre segment devient « * ». Au plus quatre segments et 120 caractères.
 */
export function screenContextFrom(pathname: unknown): string | null {
  if (typeof pathname !== "string" || !pathname.startsWith("/")) return null;
  const path = pathname.split(/[?#]/)[0] ?? "";
  const parts = path.split("/").filter(Boolean).slice(0, 4)
    .map((segment) => (UUID.test(segment) || ROUTE_SEGMENT.test(segment) ? segment : "*"));
  return `/${parts.join("/")}`.slice(0, 120);
}

export type ScreenLabel = "accueil" | "carte" | "bande" | "palais" | "fiche" | "recherche" | "envies" | "reglages" | "autre";

/** Nom de l'écran tel que le Spawter le connaît (clé `betaBug.screens.*`). */
export function screenLabel(screen: string | null): ScreenLabel {
  if (!screen) return "autre";
  const [first] = screen.split("/").filter(Boolean);
  switch (first) {
    case undefined: return "accueil";
    case "carte": return "carte";
    case "meute": return "bande";
    case "profile": return "palais";
    case "place":
    case "lieu": return "fiche";
    case "search": return "recherche";
    case "saved": return "envies";
    case "settings": return "reglages";
    default: return "autre";
  }
}

// La capture prise au toucher de « Signaler un bug » attend le formulaire ici : jamais dans
// l'adresse, jamais sur le disque au-delà du cache du système.
let pending: { uri: string; screen: string | null; at: number } | null = null;

/** La capture de l'écran d'où l'on vient, si elle est récente et prise sur ce même écran. */
export function readPendingCapture(screen: string | null, now = Date.now()): string | null {
  if (!pending || pending.screen !== screen || now - pending.at > CAPTURE_TTL_MS) return null;
  return pending.uri;
}

export function clearPendingCapture(): void {
  pending = null;
}

type CaptureScreenFn = (options?: { format?: "jpg" | "png"; quality?: number; result?: "tmpfile" }) => Promise<string>;

/** Capture de l'écran affiché ; `null` si le module manque, sur le web, ou après `timeoutMs`. */
export async function captureCurrentScreen(timeoutMs = 1500): Promise<string | null> {
  if (Platform.OS === "web") return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    // Chargé au toucher seulement (même schéma que share-card.ts).
    const viewShot = require("react-native-view-shot") as {
      captureScreen?: CaptureScreenFn;
      default?: { captureScreen?: CaptureScreenFn };
    };
    const capture = viewShot.captureScreen ?? viewShot.default?.captureScreen;
    if (!capture) return null;
    const timeout = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), timeoutMs); });
    const uri = await Promise.race([capture({ format: "jpg", quality: 0.8, result: "tmpfile" }), timeout]);
    return typeof uri === "string" && uri ? uri : null;
  } catch (err) {
    if (__DEV__) console.warn("[bug-report] captureCurrentScreen failed", err);
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Prépare l'ouverture de « Signaler un bug » depuis l'écran `pathname` : capture l'écran (au mieux)
 * et rend les paramètres de l'écran d'aide.
 */
export async function prepareBugReport(pathname: string | null, context?: "data_load"): Promise<Record<string, string>> {
  const screen = screenContextFrom(pathname);
  const uri = await captureCurrentScreen();
  pending = uri ? { uri, screen, at: Date.now() } : null;
  return { topic: "bug", ...(screen ? { screen } : {}), ...(context ? { context } : {}) };
}

/** JPEG d'au plus 1 440 px de large ; l'image d'origine si la conversion échoue. */
export async function prepareFeedbackCapture(uri: string): Promise<string> {
  try {
    const mod = await import("expo-image-manipulator");
    const ImageManipulator = mod.default ?? mod;
    const options = { compress: 0.8, format: ImageManipulator.SaveFormat?.JPEG ?? "jpeg" };
    // Une première passe convertit en JPEG et donne la largeur ; une capture d'écran n'est jamais agrandie.
    const first = await ImageManipulator.manipulateAsync(uri, [], options);
    if (!first.width || first.width <= CAPTURE_MAX_WIDTH) return first.uri;
    return (await ImageManipulator.manipulateAsync(first.uri, [{ resize: { width: CAPTURE_MAX_WIDTH } }], options)).uri;
  } catch (err) {
    if (__DEV__) console.warn("[bug-report] prepareFeedbackCapture failed", err);
    return uri;
  }
}

export type CaptureOutcome = "attached" | "unavailable" | "failed";

/** Le seau ou la fonction de 0104 n'existe pas encore sur le serveur. */
export function captureBackendMissing(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { message?: unknown; statusCode?: unknown; status?: unknown; code?: unknown };
  return /bucket not found/i.test(String(e.message ?? ""))
    || ["404", "NoSuchBucket"].includes(String(e.statusCode ?? ""))
    || e.status === 404
    || e.code === "PGRST202" || e.code === "42883";
}

const duplicate = (error: unknown) => {
  const e = error as { statusCode?: unknown; status?: unknown };
  return String(e.statusCode ?? "") === "409" || e.status === 409;
};

/**
 * Joint la capture `uri` au retour `feedbackId` déjà reçu. Ne lève jamais :
 * - « attached » : l'équipe la voit avec le retour ;
 * - « unavailable » : la migration 0104 n'est pas appliquée ; le retour est parti sans elle ;
 * - « failed » : réseau, taille ou refus ; le retour est parti sans elle.
 */
export async function sendFeedbackCapture(uri: string, owner: string, feedbackId: string): Promise<CaptureOutcome> {
  if (!isSupabaseConfigured) return "unavailable";
  try {
    const { supabase } = await import("./supabase");
    const path = `${owner}/${feedbackId}.jpg`;
    const body = await readUploadBody(await prepareFeedbackCapture(uri));
    if (!body.byteLength || body.byteLength > FEEDBACK_CAPTURE_MAX_BYTES) return "failed";
    const { error: uploadError } = await withReadTimeout("feedback_capture_upload", () =>
      supabase.storage.from(FEEDBACK_CAPTURE_BUCKET).upload(path, body, { contentType: "image/jpeg", upsert: false }));
    // Chemin immuable : après une réponse perdue, le fichier est déjà là et le rattachement suffit.
    if (uploadError && !duplicate(uploadError)) return captureBackendMissing(uploadError) ? "unavailable" : "failed";
    const { data, error } = await withReadTimeout("feedback_capture_attach", (signal) =>
      supabase.rpc("attach_app_feedback_capture", { p_id: feedbackId, p_path: path }).abortSignal(signal));
    if (error) return captureBackendMissing(error) ? "unavailable" : "failed";
    return data === path ? "attached" : "failed";
  } catch (err) {
    return captureBackendMissing(err) ? "unavailable" : "failed";
  }
}
