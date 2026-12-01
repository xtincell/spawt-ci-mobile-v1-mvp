// Espaces Pro — lecture des espaces SPAWT Pro par l'équipe, en lecture seule.
//
// Passe par deux fonctions SQL réservées aux membres actifs de l'équipe
// (spawt-pro/deploy/staff-read.sql) : la table `pro_workspaces` reste lisible
// par son seul propriétaire. Aucune écriture n'est possible d'ici.

import { supabaseClient } from "../utility/supabaseClient";
import { readWorkspaceData, type ProWorkspaceData } from "../pages/pro/logic";

/**
 * - `not_enabled` : les fonctions de lecture ne sont pas installées sur la base ;
 * - `forbidden` : le compte n'est pas un membre actif de l'équipe ;
 * - `not_found` : l'espace demandé n'existe pas (ou plus) ;
 * - `unavailable` : la base ne répond pas correctement.
 */
export type ProFailure = "not_enabled" | "forbidden" | "not_found" | "unavailable";

export class ProReadError extends Error {
  constructor(readonly reason: ProFailure) {
    super(reason);
    this.name = "ProReadError";
  }
}

export const proFailure = (error: unknown): ProFailure => (error instanceof ProReadError ? error.reason : "unavailable");

function failureOf(error: { code?: string | null; message?: string | null }): ProFailure {
  // PostgREST : fonction absente du schéma (staff-read.sql pas encore appliqué).
  if (error.code === "PGRST202" || error.code === "42883" || /could not find the function/i.test(error.message ?? "")) return "not_enabled";
  if (error.code === "42501" || /staff access required|permission denied/i.test(error.message ?? "")) return "forbidden";
  return "unavailable";
}

export interface ProWorkspaceSummary {
  id: string;
  slug: string;
  isDemo: boolean;
  placeName: string;
  neighborhood: string;
  version: number;
  updatedAt: string;
}
export interface ProWorkspace extends ProWorkspaceSummary { data: ProWorkspaceData }

const str = (v: unknown) => (typeof v === "string" ? v : "");
function summaryOf(row: Record<string, unknown>): ProWorkspaceSummary {
  return {
    id: str(row.id),
    slug: str(row.slug),
    isDemo: row.is_demo !== false,
    placeName: str(row.place_name) || str((row.data as { place?: { name?: unknown } } | undefined)?.place?.name),
    neighborhood: str(row.neighborhood) || str((row.data as { place?: { neighborhood?: unknown } } | undefined)?.place?.neighborhood),
    version: Number(row.version) || 0,
    updatedAt: str(row.updated_at),
  };
}

async function call(name: string, args?: Record<string, unknown>): Promise<Record<string, unknown>[]> {
  let result: { data: unknown; error: { code?: string | null; message?: string | null } | null };
  try {
    result = await supabaseClient.rpc(name, args);
  } catch {
    throw new ProReadError("unavailable");
  }
  if (result.error) throw new ProReadError(failureOf(result.error));
  if (!Array.isArray(result.data)) throw new ProReadError("unavailable");
  return result.data.filter((row): row is Record<string, unknown> => typeof row === "object" && row !== null);
}

/** Tous les espaces, sans leur contenu. */
export async function listProWorkspaces(): Promise<ProWorkspaceSummary[]> {
  return (await call("staff_pro_workspaces")).map(summaryOf).filter((w) => w.id);
}

/** Un espace, tel que son propriétaire le voit. */
export async function getProWorkspace(id: string): Promise<ProWorkspace> {
  const [row] = await call("staff_pro_workspace", { p_id: id });
  if (!row) throw new ProReadError("not_found");
  return { ...summaryOf(row), data: readWorkspaceData(row.data) };
}

function readProUrl(raw: string | undefined): string {
  try {
    const url = new URL((raw ?? "").trim() || "https://pro.spawt.online");
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin : "https://pro.spawt.online";
  } catch {
    return "https://pro.spawt.online";
  }
}
/** Adresse publique de SPAWT Pro, pour ses images et le lien « Ouvrir SPAWT Pro ». */
export const proUrl = readProUrl(import.meta.env.VITE_PRO_URL as string | undefined);

/**
 * Adresses à essayer, dans l'ordre, pour une image de Pro (nom de fichier d'un
 * plat ou d'un programme, ou photo du lieu) : la vignette légère de
 * `/brand/thumb/` (environ 30 Ko), puis la photo complète (environ 400 Ko)
 * si la vignette manque. Une photo importée par le restaurateur (data:) est
 * déjà dans l'espace. Toute autre adresse est refusée.
 */
export function proImageSources(value: string): string[] {
  if (!value) return [];
  if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(value)) return [value];
  const name = /^\/brand\/([a-z0-9-]+)\.webp$/i.exec(value)?.[1] ?? (/^[a-z0-9-]+$/i.test(value) ? value : null);
  return name ? [`${proUrl}/brand/thumb/${name}.webp`, `${proUrl}/brand/${name}.webp`] : [];
}
