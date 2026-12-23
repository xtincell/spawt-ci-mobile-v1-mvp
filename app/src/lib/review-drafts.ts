import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import * as Crypto from "expo-crypto";
import { isStarRating, type StarRating } from "./review-ratings";
import { REVIEW_TAGS, type ReviewTag } from "../types/spawt";
import type { AmbianceCode } from "./ambiances";
import { isStructuredEmpty, normalizeAmbiances, normalizeDish, pickStructured, type ReviewDish, type StructuredReviewFields } from "./review-structured";

export interface ReviewDraft {
  placeName?: string;
  /** Signaux réels du lieu déjà chargé, conservés pour l'avis hors réseau. */
  placeSignals?: string[];
  note_cuisine: StarRating | null;
  note_cadre: StarRating | null;
  note_service: StarRating | null;
  tags: ReviewTag[];
  text: string;
  photoUris: string[];
  /** Produit choisi ou recherche en cours. Absents des anciens brouillons. */
  dish?: ReviewDish | null;
  dishQuery?: string;
  /** Bêta : prix payé par personne, tel que tapé. */
  pricePaid?: string;
  /** Bêta (`beta-ambiances`) : trois ambiances au plus. */
  ambiances?: AmbianceCode[];
}

function draftKey(owner: string, spawtId: string): string {
  return `spawt:review-draft:${owner}:${spawtId}`;
}

/** La file peut déjà avoir enregistré la note locale. Le brouillon reste accessible. */
export async function reviewDraftIds(owner: string): Promise<Set<string>> {
  const prefix = draftKey(owner, "");
  const keys = await AsyncStorage.getAllKeys();
  return new Set(keys.filter(key => key.startsWith(prefix)).map(key => key.slice(prefix.length)));
}

export async function loadReviewDraft(owner: string, spawtId: string): Promise<ReviewDraft | null> {
  const raw = await AsyncStorage.getItem(draftKey(owner, spawtId));
  if (!raw) return null;
  const d = JSON.parse(raw) as ReviewDraft;
  if (!d || ![d.note_cuisine, d.note_cadre, d.note_service].every(n => n === null || isStarRating(n))
      || typeof d.text !== "string" || !Array.isArray(d.tags) || !Array.isArray(d.photoUris)) {
    throw new Error("review_draft_invalid");
  }
  const { placeSignals, dish, dishQuery, pricePaid, ambiances, ...values } = d;
  // Champs de la bêta : relus un à un. Une valeur abîmée est oubliée, jamais bloquante.
  const structured = {
    ...(dish !== undefined ? { dish: normalizeDish(dish) } : {}),
    ...(typeof dishQuery === "string" ? { dishQuery: dishQuery.slice(0, 80) } : {}),
    ...(typeof pricePaid === "string" ? { pricePaid: pricePaid.replace(/\D/g, "").slice(0, 7) } : {}),
    ...(ambiances !== undefined ? { ambiances: normalizeAmbiances(ambiances) } : {}),
  };
  return { ...values, text: d.text.slice(0, 500), tags: d.tags.filter(t => REVIEW_TAGS.includes(t)),
    ...(Array.isArray(placeSignals) && placeSignals.every(s => typeof s === "string") ? { placeSignals } : {}),
    photoUris: d.photoUris.filter(p => typeof p === "string").slice(0, 3), ...structured };
}

// Sérialisation : le dernier brouillon ne peut pas être remplacé par un ancien envoi.
let draftTail: Promise<unknown> = Promise.resolve();
export function saveReviewDraft(owner: string, spawtId: string, draft: ReviewDraft): Promise<void> {
  const result = draftTail.then(async () => {
    // Le formulaire écrit ses champs sans répéter le contexte du lieu.
    const placeSignals = draft.placeSignals ?? (await loadReviewDraft(owner, spawtId))?.placeSignals;
    await AsyncStorage.setItem(draftKey(owner, spawtId), JSON.stringify({
      ...draft, ...(placeSignals === undefined ? {} : { placeSignals }),
    }));
  });
  draftTail = result.catch(() => undefined);
  return result;
}

export function saveReviewPlaceSignals(owner: string, spawtId: string, signals: readonly string[]): Promise<void> {
  const result = draftTail.then(async () => {
    const previous = await loadReviewDraft(owner, spawtId);
    const draft: ReviewDraft = previous ?? { note_cuisine: null, note_cadre: null, note_service: null, tags: [], text: "", photoUris: [] };
    await AsyncStorage.setItem(draftKey(owner, spawtId), JSON.stringify({ ...draft, placeSignals: [...signals] }));
  });
  draftTail = result.catch(() => undefined);
  return result;
}

export async function clearReviewDraft(owner: string, spawtId: string): Promise<void> {
  await draftTail;
  await AsyncStorage.removeItem(draftKey(owner, spawtId));
}

/** Copie hors cache pour que les photos survivent à une fermeture de l'app. */
export async function persistDraftPhoto(uri: string, owner: string, spawtId: string): Promise<string> {
  if (Platform.OS === "web") return uri;
  const { Directory, File, Paths } = await import("expo-file-system");
  const dir = new Directory(Paths.document, "review-drafts", owner, spawtId);
  dir.create({ intermediates: true, idempotent: true });
  const file = new File(dir, `${Crypto.randomUUID()}.jpg`);
  new File(uri).copy(file);
  return file.uri;
}

// ── Champs structurés en attente du serveur (bêta) ───────────────────────────
// L'avis publié part sans le plat, le prix et les ambiances tant que la migration 0101
// n'est pas appliquée. Ils attendent ici, par compte et par spawt, puis repartent dès
// que le serveur les accepte (data-source.supabase.ts). Au-delà de 90 jours, ils sont
// oubliés : un prix aussi ancien ne dit plus rien de la fiche.

export interface PendingStructured { fields: StructuredReviewFields; saved_at: string }
const PENDING_TTL_MS = 90 * 86_400_000;
const pendingKey = (owner: string) => `spawt:review-structured-pending:${owner}`;

async function readPending(owner: string, now: number): Promise<Record<string, PendingStructured>> {
  const raw = await AsyncStorage.getItem(pendingKey(owner));
  if (!raw) return {};
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return {}; }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  const kept: Record<string, PendingStructured> = {};
  for (const [spawtId, entry] of Object.entries(parsed as Record<string, unknown>)) {
    if (!entry || typeof entry !== "object") continue;
    const { fields, saved_at } = entry as { fields?: unknown; saved_at?: unknown };
    const at = typeof saved_at === "string" ? Date.parse(saved_at) : NaN;
    if (!fields || typeof fields !== "object" || !Number.isFinite(at) || now - at > PENDING_TTL_MS) continue;
    const clean = pickStructured(fields);
    if (!isStructuredEmpty(clean)) kept[spawtId] = { fields: clean, saved_at: saved_at as string };
  }
  return kept;
}

let pendingTail: Promise<unknown> = Promise.resolve();
function withPending<T>(action: () => Promise<T>): Promise<T> {
  const result = pendingTail.then(action);
  pendingTail = result.catch(() => undefined);
  return result;
}

/** Garde les champs d'un avis parti sans eux ; le dernier envoi remplace le précédent. */
export function keepPendingStructured(owner: string, spawtId: string, fields: StructuredReviewFields, now = new Date()): Promise<void> {
  return withPending(async () => {
    const pending = await readPending(owner, now.getTime());
    const clean = pickStructured(fields);
    if (isStructuredEmpty(clean)) {
      // Rien à garder : on retire l'attente de ce spawt s'il y en avait une, sans rien écrire sinon.
      if (!pending[spawtId]) return;
      delete pending[spawtId];
    } else pending[spawtId] = { fields: clean, saved_at: now.toISOString() };
    if (Object.keys(pending).length) await AsyncStorage.setItem(pendingKey(owner), JSON.stringify(pending));
    else await AsyncStorage.removeItem(pendingKey(owner));
  });
}

export function loadPendingStructured(owner: string, now = new Date()): Promise<Record<string, PendingStructured>> {
  return withPending(() => readPending(owner, now.getTime()));
}

/** Retire une attente, sauf si un envoi plus récent l'a remplacée entre-temps. */
export function forgetPendingStructured(owner: string, spawtId: string, savedAt?: string): Promise<void> {
  return withPending(async () => {
    const pending = await readPending(owner, Date.now());
    if (!pending[spawtId] || (savedAt !== undefined && pending[spawtId]!.saved_at !== savedAt)) return;
    delete pending[spawtId];
    if (Object.keys(pending).length) await AsyncStorage.setItem(pendingKey(owner), JSON.stringify(pending));
    else await AsyncStorage.removeItem(pendingKey(owner));
  });
}

export async function removeDraftPhotos(uris: readonly string[]): Promise<void> {
  if (Platform.OS === "web") return;
  const { File } = await import("expo-file-system");
  for (const uri of uris) {
    if (!uri.includes("/review-drafts/")) continue;
    try { const file = new File(uri); if (file.exists) file.delete(); } catch { /* Nettoyage best effort. */ }
  }
}
