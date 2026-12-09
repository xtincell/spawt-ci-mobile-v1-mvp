// Fiche fraîche (bêta 1) : lectures et envoi, chacun isolé.
//
// L'app tourne contre le schéma de production tant que la migration 0103 n'est pas appliquée :
// - `places.hours_confirmed_at` / `hours_source` sont lus par une requête à part, jamais ajoutés
//   à la lecture existante du lieu. Colonne absente = `null` : la ligne « Horaires vus… » se cache ;
// - la table `place_freshness_reports` est sondée avant de proposer « Changé ? ». Absente ou
//   illisible = la tuile se cache ;
// - le tracé ne vient que d'un service compatible OSRM dont l'adresse est `EXPO_PUBLIC_ROUTING_URL`.
//   Sans elle, ou en cas d'échec, pas de tracé.

import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { isSupabaseConfigured } from "./data-source";
import { withReadTimeout } from "./data-read-error";
import { HOURS_SOURCES, parseRoute, routeRequestUrl, type HoursSource, type LatLng, type RouteLine } from "./fiche-fraiche";

export interface HoursFreshness { confirmedAt: string; source: HoursSource }

const HOURS_TTL_MS = 5 * 60_000;
const hoursCache = new Map<string, { at: number; value: HoursFreshness | null }>();

/** La date à laquelle les horaires ont été vus, et par qui. `null` si inconnue ou illisible. */
export async function readHoursFreshness(placeId: string): Promise<HoursFreshness | null> {
  if (!isSupabaseConfigured || !placeId) return null;
  const cached = hoursCache.get(placeId);
  if (cached && Date.now() - cached.at < HOURS_TTL_MS) return cached.value;
  try {
    const { data, error } = await withReadTimeout("hours_freshness", (signal) => supabase
      .from("places").select("hours_confirmed_at,hours_source").eq("id", placeId).abortSignal(signal).maybeSingle());
    if (error || !data) return null;
    const row = data as { hours_confirmed_at?: unknown; hours_source?: unknown };
    const value = typeof row.hours_confirmed_at === "string" && HOURS_SOURCES.includes(row.hours_source as HoursSource)
      ? { confirmedAt: row.hours_confirmed_at, source: row.hours_source as HoursSource }
      : null;
    hoursCache.set(placeId, { at: Date.now(), value });
    return value;
  } catch {
    return null;
  }
}

let reportsOpen = false;

/** Le signalement est-il ouvert sur cette base (migration 0103 appliquée, compte connecté) ? */
export async function freshnessReportsAvailable(): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  if (reportsOpen) return true;
  try {
    const { error } = await withReadTimeout("freshness_reports", (signal) => supabase
      .from("place_freshness_reports").select("id", { head: true }).limit(1).abortSignal(signal));
    reportsOpen = !error;
    return reportsOpen;
  } catch {
    return false;
  }
}

export type FreshnessKind = "ferme" | "horaires" | "prix";
export const FRESHNESS_KINDS: readonly FreshnessKind[] = ["ferme", "horaires", "prix"];

/** Envoie le signalement ; ne rend la main qu'avec l'accusé de réception du serveur. */
export async function submitFreshnessReport(id: string, placeId: string, kind: FreshnessKind): Promise<string> {
  if (!isSupabaseConfigured) throw new Error("backend_unconfigured");
  const { data, error } = await withReadTimeout("freshness_report_send", (signal) => supabase
    .rpc("report_place_freshness", { p_id: id, p_place_id: placeId, p_kind: kind }).abortSignal(signal));
  if (error) throw new Error(String((error as { message?: unknown }).message ?? "report_failed"));
  if (typeof data !== "string") throw new Error("missing_receipt");
  return data;
}

/** L'adresse du service d'itinéraire, lue au build (`EXPO_PUBLIC_ROUTING_URL`). */
export function routingServiceUrl(): string | null {
  const value = process.env.EXPO_PUBLIC_ROUTING_URL;
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Le tracé entre ta position et le lieu, ou `null` : sans service, sans réponse valable, pas de trait. */
export async function fetchRoute(from: LatLng, to: LatLng, base: string | null = routingServiceUrl(), timeoutMs = 8000): Promise<RouteLine | null> {
  const url = routeRequestUrl(base, from, to);
  if (!url) return null;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: abort.signal, headers: { Accept: "application/json" } });
    if (!response.ok) return null;
    return parseRoute(await response.json());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Ce que la fiche sait de la fraîcheur d'un lieu : horaires datés et signalement ouvert. */
export function usePlaceFreshness(placeId: string, enabled = true): { hours: HoursFreshness | null; canReport: boolean } {
  const [state, setState] = useState<{ id: string; hours: HoursFreshness | null; canReport: boolean }>({ id: placeId, hours: null, canReport: false });
  useEffect(() => {
    if (!enabled || !placeId) return;
    let cancelled = false;
    void Promise.all([readHoursFreshness(placeId), freshnessReportsAvailable()]).then(([hours, canReport]) => {
      // Rien de connu : l'état par défaut dit déjà « pas de date, pas de signalement ».
      if (!cancelled && (hours || canReport)) setState({ id: placeId, hours, canReport });
    });
    return () => { cancelled = true; };
  }, [placeId, enabled]);
  return state.id === placeId ? { hours: state.hours, canReport: state.canReport } : { hours: null, canReport: false };
}

/** Pour les tests : oublie ce que la session a appris. */
export function resetFreshnessCacheForTest(): void {
  hoursCache.clear();
  reportsOpen = false;
}
