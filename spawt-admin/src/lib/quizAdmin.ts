// Section Quiz — client du back-office du Quiz Palais (quiz.spawt.online).
//
// Aucun secret ici : la seule chose envoyée au serveur du quiz est le jeton de
// session de la personne connectée à cet admin. Le serveur du quiz le fait
// vérifier par le serveur d'identité (`current_staff()`), puis répond ou refuse.
// Voir `server/staff-bridge.mjs` dans le dépôt du quiz.

import { z } from "zod";
import { supabaseClient } from "../utility/supabaseClient";

function readQuizUrl(raw: string | undefined): string | null {
  const value = raw?.trim().replace(/\/+$/, "");
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin : null;
  } catch {
    return null;
  }
}

/** Adresse du quiz, figée au build (`VITE_QUIZ_ADMIN_URL`). `null` = section non configurée. */
export const quizAdminUrl = readQuizUrl(import.meta.env.VITE_QUIZ_ADMIN_URL as string | undefined);

/**
 * Pourquoi une demande n'a pas abouti — c'est ce que l'écran explique.
 * - `not_configured` : cet admin a été construit sans adresse du quiz ;
 * - `session` : pas de session, ou jeton refusé (expiré, révoqué) ;
 * - `forbidden` : membre de l'équipe, mais rôle non admis côté quiz ;
 * - `bridge_off` : le serveur du quiz n'a pas encore le pont activé ;
 * - `rate_limited` : trop de refus récents depuis cette adresse ;
 * - `unavailable` : le quiz ou le serveur d'identité ne répond pas correctement.
 */
export type QuizFailure = "not_configured" | "session" | "forbidden" | "bridge_off" | "rate_limited" | "unavailable";

export class QuizAdminError extends Error {
  constructor(readonly reason: QuizFailure) {
    super(reason);
    this.name = "QuizAdminError";
  }
}

export function quizFailure(error: unknown): QuizFailure {
  return error instanceof QuizAdminError ? error.reason : "unavailable";
}

async function quizFetch(path: string, init: RequestInit = {}): Promise<Response> {
  if (!quizAdminUrl) throw new QuizAdminError("not_configured");
  const { data } = await supabaseClient.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new QuizAdminError("session");

  let response: Response;
  try {
    response = await fetch(`${quizAdminUrl}${path}`, {
      ...init,
      // Jamais de cookie entre origines : le jeton en en-tête est la seule preuve.
      credentials: "omit",
      cache: "no-store",
      headers: { ...(init.headers as Record<string, string> | undefined), authorization: `Bearer ${token}` },
    });
  } catch {
    throw new QuizAdminError("unavailable");
  }
  if (response.ok) return response;

  let code = "";
  try {
    code = String(((await response.json()) as { error?: unknown }).error ?? "");
  } catch {
    // Réponse sans corps JSON : le statut suffit.
  }
  if (response.status === 401) throw new QuizAdminError("session");
  if (response.status === 403) throw new QuizAdminError("forbidden");
  if (response.status === 429) throw new QuizAdminError("rate_limited");
  if (code === "staff_bridge_not_configured") throw new QuizAdminError("bridge_off");
  throw new QuizAdminError("unavailable");
}

async function quizJson<T>(schema: z.ZodType<T>, path: string, init?: RequestInit): Promise<T> {
  const response = await quizFetch(path, init);
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new QuizAdminError("unavailable");
  }
  const parsed = schema.safeParse(body);
  // Une réponse d'une autre forme n'est jamais affichée comme des zéros.
  if (!parsed.success) throw new QuizAdminError("unavailable");
  return parsed.data;
}

const count = z.number().int().nonnegative();
const archetypeCount = z.object({ archetype_name: z.string().nullable(), n: count });

const accessSchema = z.object({ ok: z.literal(true), role: z.string(), name: z.string() });
export type QuizAccess = z.infer<typeof accessSchema>;

const statsSchema = z.object({
  total: count,
  via_parrainage: count,
  par_archetype: z.array(archetypeCount),
  recent: z.array(z.object({
    email: z.string().nullable(),
    archetype_name: z.string().nullable(),
    created_at: z.string().nullable(),
  })),
});
export type QuizStats = z.infer<typeof statsSchema>;

const leadsSchema = z.object({
  total: count,
  today: count,
  last7: count,
  via_parrainage: count,
  per_day: z.array(z.object({ day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), n: count })),
  by_source: z.array(z.object({ source: z.string().nullable(), n: count })),
  by_archetype: z.array(archetypeCount),
  top_parrains: z.array(z.object({
    referral_code: z.string(),
    archetype_name: z.string().nullable(),
    referral_count: count,
    pionnier: z.number(),
  })),
  brevo: z.object({
    configured: z.boolean(),
    list_id: z.number().nullable().optional(),
    last_ok: z.boolean().nullable().optional(),
    last_at: z.string().nullable().optional(),
    last_error: z.string().nullable().optional(),
    pushed: count,
    failed: count,
    queued: count,
  }),
  brand_observation: z.object({
    state: z.string(),
    verified: z.number().optional(),
    unknown: z.number().optional(),
    inconsistent: z.number().optional(),
    observed_at: z.string().nullable().optional(),
    last_received_at: z.string().nullable().optional(),
    pending: z.boolean().optional(),
  }).optional(),
});
export type QuizLeads = z.infer<typeof leadsSchema>;

const versionSchema = z.enum(["a", "b"]);
export type QuizTableVersion = z.infer<typeof versionSchema>;
const gallerySchema = z.object({ versions: z.record(versionSchema) });
export type QuizGalleryVersions = Record<string, QuizTableVersion>;

/** « Suis-je admis ? » — ne lit aucune donnée du quiz. */
export const checkQuizAccess = () => quizJson(accessSchema, "/api/admin/staff-session");
export const loadQuizStats = () => quizJson(statsSchema, "/api/admin/stats");
export const loadQuizLeads = () => quizJson(leadsSchema, "/api/admin/leads-dashboard");

export async function loadQuizGallery(): Promise<QuizGalleryVersions> {
  return (await quizJson(gallerySchema, "/api/admin/gallery")).versions;
}

export async function setQuizTableVersion(archetype: string, version: QuizTableVersion): Promise<QuizGalleryVersions> {
  const result = await quizJson(gallerySchema, "/api/admin/gallery", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ archetype, version }),
  });
  return result.versions;
}

/** Le fichier CSV complet, tel que le serveur du quiz le produit (UTF-8 avec BOM). */
export async function downloadQuizExport(): Promise<Blob> {
  const response = await quizFetch("/api/admin/export");
  try {
    return await response.blob();
  } catch {
    throw new QuizAdminError("unavailable");
  }
}

/** Les treize tables du quiz, dans l'ordre du back-office d'origine. */
export const QUIZ_ARCHETYPES = [
  ["omnivore", "L’Omnivore"],
  ["gardien", "Le Gardien"],
  ["ancre", "L’Ancre"],
  ["bouchedor", "La Bouche d’Or"],
  ["braise", "La Braise"],
  ["memoire", "La Mémoire"],
  ["pisteur", "Le Pisteur"],
  ["vent", "Le Vent"],
  ["fantome", "Le Fantôme"],
  ["murmure", "Le Murmure"],
  ["oeil", "L’Œil"],
  ["lame", "La Lame"],
  ["passeport", "Le Passeport"],
] as const;

/** Vignette d'une table (dérivé léger servi par le quiz, pas la souche de 7 Mo). */
export function quizTableImage(archetype: string, version: QuizTableVersion): string {
  return `${quizAdminUrl ?? ""}/uploads/thumb/table-${archetype}${version === "b" ? "-b" : ""}.webp`;
}
