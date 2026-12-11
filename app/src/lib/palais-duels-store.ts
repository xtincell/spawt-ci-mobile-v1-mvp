// Duels et top personnel (bêta 2, `beta-progression`) : gardés sur le téléphone, envoyés quand le
// serveur sait les recevoir (tables `palais_duels` et `spawter_place_rank`, migration 0105).
//
// Tant que 0105 n'est pas appliquée, le serveur répond « table inconnue » (42P01 ou PGRST205) :
// rien ne casse, les duels et le top restent ici, comme un brouillon, et repartent à la prochaine
// ouverture (même chemin que les champs de l'avis structuré, review-drafts.ts). Chaque compte a
// ses clés : un téléphone partagé ne mêle jamais deux tops.

import AsyncStorage from "@react-native-async-storage/async-storage";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DUEL_CATEGORIES, type DuelCategory, type DuelRecord, type TopEntry } from "./palais-duel";

export interface LocalTop { entries: TopEntry[]; updated_at: string | null; synced: boolean }
export interface StoredDuel extends DuelRecord { synced: boolean }

/** Au-delà, les duels les plus anciens déjà envoyés sont oubliés du téléphone. */
const DUELS_KEPT = 200;
const topKey = (owner: string) => `spawt:palais-top:${owner}`;
const duelsKey = (owner: string) => `spawt:palais-duels:${owner}`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isCategory = (v: unknown): v is DuelCategory => typeof v === "string" && (DUEL_CATEGORIES as readonly string[]).includes(v);

function cleanEntries(value: unknown): TopEntry[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: TopEntry[] = [];
  for (const e of value) {
    if (!e || typeof e !== "object") continue;
    const { place_id, category } = e as Record<string, unknown>;
    if (typeof place_id !== "string" || seen.has(place_id) || !isCategory(category)) continue;
    seen.add(place_id);
    out.push({ place_id, category });
  }
  // L'ordre des catégories tient toujours, même après une lecture abîmée.
  return out.sort((a, b) => DUEL_CATEGORIES.indexOf(a.category) - DUEL_CATEGORIES.indexOf(b.category));
}

function cleanDuel(value: unknown): StoredDuel | null {
  if (!value || typeof value !== "object") return null;
  const d = value as Record<string, unknown>;
  if (typeof d.id !== "string" || typeof d.place_a !== "string" || typeof d.place_b !== "string" || d.place_a === d.place_b) return null;
  if (d.winner !== null && d.winner !== d.place_a && d.winner !== d.place_b) return null;
  if (!isCategory(d.category) || typeof d.genre !== "string" || typeof d.created_at !== "string" || typeof d.weight !== "number") return null;
  return {
    id: d.id, spawt_id: typeof d.spawt_id === "string" ? d.spawt_id : null, place_a: d.place_a, place_b: d.place_b,
    winner: (d.winner as string | null) ?? null, category: d.category, genre: d.genre as DuelRecord["genre"],
    verified: d.verified === true, weight: d.weight, created_at: d.created_at, synced: d.synced === true,
  };
}

let tail: Promise<unknown> = Promise.resolve();
function serial<T>(action: () => Promise<T>): Promise<T> {
  const result = tail.then(action);
  tail = result.catch(() => undefined);
  return result;
}

async function readJson(key: string): Promise<unknown> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

async function readTop(owner: string): Promise<LocalTop> {
  const v = (await readJson(topKey(owner))) as Record<string, unknown> | null;
  if (!v || typeof v !== "object") return { entries: [], updated_at: null, synced: true };
  return { entries: cleanEntries(v.entries), updated_at: typeof v.updated_at === "string" ? v.updated_at : null, synced: v.synced !== false };
}

async function readDuels(owner: string): Promise<StoredDuel[]> {
  const v = await readJson(duelsKey(owner));
  return Array.isArray(v) ? v.map(cleanDuel).filter((d): d is StoredDuel => d !== null) : [];
}

export function loadTop(owner: string): Promise<LocalTop> {
  return serial(() => readTop(owner));
}

export function loadDuels(owner: string): Promise<StoredDuel[]> {
  return serial(() => readDuels(owner));
}

/** Le nouveau top, en brouillon jusqu'à ce que le serveur l'accepte. */
export function saveTop(owner: string, entries: readonly TopEntry[], now = new Date()): Promise<void> {
  return serial(() => AsyncStorage.setItem(topKey(owner), JSON.stringify({ entries: cleanEntries(entries), updated_at: now.toISOString(), synced: false })));
}

/** Garde des duels joués, à envoyer. */
export function addDuels(owner: string, records: readonly DuelRecord[]): Promise<void> {
  return serial(async () => {
    const current = await readDuels(owner);
    const known = new Set(current.map((d) => d.id));
    const next = [...current, ...records.filter((r) => !known.has(r.id)).map((r) => ({ ...r, synced: false }))];
    // On n'oublie jamais un duel qui attend le serveur ; seulement les plus anciens déjà envoyés.
    while (next.length > DUELS_KEPT) {
      const i = next.findIndex((d) => d.synced);
      if (i < 0) break;
      next.splice(i, 1);
    }
    await AsyncStorage.setItem(duelsKey(owner), JSON.stringify(next));
  });
}

/** Table inconnue du serveur : 0105 pas appliquée, ou cache de PostgREST pas rechargé. */
export function isMissingTableError(error: { code?: string | null; message?: string | null } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  return /relation .* does not exist|could not find the table/i.test(error.message ?? "");
}

export type SyncResult = "synced" | "pending" | "missing" | "idle";

type Client = Pick<SupabaseClient, "from">;

async function client(): Promise<Client | null> {
  const { isSupabaseConfigured } = await import("./data-source");
  if (!isSupabaseConfigured) return null;
  const { supabase } = await import("./supabase");
  return supabase;
}

const flights = new Map<string, Promise<SyncResult>>();

/**
 * Envoie ce qui attend : les duels (une fois chacun, par identifiant), puis le top entier.
 * « missing » : 0105 n'est pas là, tout reste sur le téléphone. « pending » : réseau ou refus,
 * on réessaiera. Sans top local, relit celui du serveur (autre téléphone, réinstallation).
 */
export function syncProgression(owner: string, api?: Client | null): Promise<SyncResult> {
  const flight = flights.get(owner);
  if (flight) return flight;
  const work = (async (): Promise<SyncResult> => {
    const db = api === undefined ? await client() : api;
    if (!db) return "idle";
    const duels = await loadDuels(owner);
    const waiting = duels.filter((d) => !d.synced && UUID.test(d.id));
    if (waiting.length) {
      const rows = waiting.map(({ synced: _s, ...d }) => ({ ...d, spawter_id: owner }));
      const { error } = await db.from("palais_duels").upsert(rows, { onConflict: "id", ignoreDuplicates: true });
      if (error) return isMissingTableError(error) ? "missing" : "pending";
      const sent = new Set(waiting.map((d) => d.id));
      await serial(async () => {
        const now = await readDuels(owner);
        await AsyncStorage.setItem(duelsKey(owner), JSON.stringify(now.map((d) => (sent.has(d.id) ? { ...d, synced: true } : d))));
      });
    }
    const top = await loadTop(owner);
    if (!top.synced) {
      const ids = top.entries.map((e) => e.place_id);
      const at = top.updated_at ?? new Date().toISOString();
      if (ids.length) {
        const rows = top.entries.map((e, i) => ({ spawter_id: owner, place_id: e.place_id, category: e.category, position: i + 1, updated_at: at }));
        const { error } = await db.from("spawter_place_rank").upsert(rows, { onConflict: "spawter_id,place_id" });
        if (error) return isMissingTableError(error) ? "missing" : "pending";
      }
      const del = db.from("spawter_place_rank").delete().eq("spawter_id", owner);
      const { error } = ids.length ? await del.not("place_id", "in", `(${ids.join(",")})`) : await del;
      if (error) return isMissingTableError(error) ? "missing" : "pending";
      await serial(async () => {
        const now = await readTop(owner);
        // Un top réécrit pendant l'envoi reste à envoyer.
        if (now.updated_at === top.updated_at) await AsyncStorage.setItem(topKey(owner), JSON.stringify({ ...now, synced: true }));
      });
    } else if (!top.entries.length) {
      const { data, error } = await db.from("spawter_place_rank").select("place_id,category,position").eq("spawter_id", owner).order("position", { ascending: true });
      if (error) return isMissingTableError(error) ? "missing" : "pending";
      const entries = cleanEntries(data ?? []);
      if (entries.length) {
        await serial(async () => {
          const now = await readTop(owner);
          if (!now.entries.length && now.synced) await AsyncStorage.setItem(topKey(owner), JSON.stringify({ entries, updated_at: new Date().toISOString(), synced: true }));
        });
      }
    }
    return "synced";
  })().catch((err) => {
    if (__DEV__) console.warn("[palais-duels] sync skipped", err);
    return "pending" as const;
  }).finally(() => flights.delete(owner));
  flights.set(owner, work);
  return work;
}
