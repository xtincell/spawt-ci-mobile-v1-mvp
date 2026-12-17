// Avis structurés de la bêta 1 (drapeaux `beta-avis-structure` et `beta-ambiances`).
//
// Trois champs facultatifs sous la triple note : le plat pris, le prix payé par personne,
// les ambiances (trois au plus). La phrase reste `texte_avis`. Colonnes : migration 0101.
//
// Tant que 0101 n'est pas appliquée, le serveur refuse ces colonnes (PGRST204 ou 42703) :
// l'avis repart sans elles, et elles attendent sur le téléphone (review-drafts.ts) que le
// serveur les accepte. Rien de facultatif ne bloque jamais la publication.

import { AMBIANCES_MAX_PAR_AVIS, AMBIANCES_VOTABLES, type AmbianceCode } from "./ambiances";
import { normalizedMenuText, type CatalogDish } from "./place-menu-catalog";

/** Bornes du prix payé par personne, en F CFA (contrainte de 0101). */
export const PRICE_PAID_MIN_XOF = 100;
export const PRICE_PAID_MAX_XOF = 500_000;
/** Nom d'un plat, tel que choisi ou tapé (contrainte de 0101). */
export const DISH_NAME_MAX = 80;
/** « Une phrase » : un champ court. `texte_avis` en accepte 500 (anciens avis). */
export const PHRASE_MAX = 140;
export const MAX_SERVICE_MINUTES = 180;

export function parseServiceMinutes(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d{1,3}$/.test(trimmed)) return null;
  const minutes = Number(trimmed);
  return minutes >= 1 && minutes <= MAX_SERVICE_MINUTES ? minutes : null;
}

/** Le plat de l'avis. `id` n'existe que pour un plat publié dans `menu_items`. */
export interface ReviewDish {
  id: string | null;
  name: string;
  /** Prix lu sur la carte, s'il est connu. */
  price: number | null;
  /** Tapé par le Spawter : le plat n'est pas sur la carte du lieu. */
  offMenu: boolean;
}

/** Colonnes de 0101 sur `spawt_checkin`. Une clé absente n'est pas envoyée. */
export interface StructuredReviewFields {
  dish_id?: string | null;
  dish_name?: string | null;
  price_paid_xof?: number | null;
  service_wait_minutes?: number;
  ambiances?: AmbianceCode[];
}

export const STRUCTURED_REVIEW_KEYS = ["dish_id", "dish_name", "price_paid_xof", "ambiances", "service_wait_minutes"] as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Saisie du clavier numérique → montant entier, ou null si rien n'est tapé. */
export function parsePricePaid(text: string): number | null {
  const digits = text.replace(/\D/g, "");
  if (!digits) return null;
  return Number.parseInt(digits.slice(0, 7), 10);
}

export function isPricePaidValid(value: number | null): value is number {
  return value !== null && Number.isInteger(value) && value >= PRICE_PAID_MIN_XOF && value <= PRICE_PAID_MAX_XOF;
}

/** Ambiances votables seulement, sans doublon, trois au plus, dans l'ordre donné. */
export function normalizeAmbiances(values: unknown): AmbianceCode[] {
  if (!Array.isArray(values)) return [];
  const kept: AmbianceCode[] = [];
  for (const value of values) {
    if (typeof value !== "string" || !AMBIANCES_VOTABLES.includes(value as AmbianceCode)) continue;
    if (kept.includes(value as AmbianceCode)) continue;
    kept.push(value as AmbianceCode);
    if (kept.length === AMBIANCES_MAX_PAR_AVIS) break;
  }
  return kept;
}

/** Coche ou décoche une ambiance ; une quatrième est refusée, sans rien retirer. */
export function toggleAmbiance(current: readonly AmbianceCode[], code: AmbianceCode): AmbianceCode[] {
  if (current.includes(code)) return current.filter(c => c !== code);
  if (current.length >= AMBIANCES_MAX_PAR_AVIS || !AMBIANCES_VOTABLES.includes(code)) return [...current];
  return [...current, code];
}

export function cleanDishName(name: string): string {
  return name.replace(/\s+/g, " ").trim().slice(0, DISH_NAME_MAX);
}

/** Relit un plat de brouillon ; une valeur abîmée est oubliée plutôt que d'abîmer l'avis. */
export function normalizeDish(value: unknown): ReviewDish | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const name = typeof v.name === "string" ? cleanDishName(v.name) : "";
  if (!name) return null;
  const id = typeof v.id === "string" && UUID.test(v.id) ? v.id : null;
  const price = typeof v.price === "number" && Number.isInteger(v.price) && v.price >= 0 ? v.price : null;
  return { id, name, price, offMenu: v.offMenu === true && id === null };
}

/** Un plat de la carte du lieu ; seul un plat publié en base porte un identifiant. */
export function dishFromMenu(dish: CatalogDish): ReviewDish {
  return { id: dish.published?.id ?? null, name: cleanDishName(dish.name), price: dish.price, offMenu: false };
}

export function dishOffMenu(name: string): ReviewDish | null {
  const clean = cleanDishName(name);
  return clean ? { id: null, name: clean, price: null, offMenu: true } : null;
}

/** Recherche dans la carte du lieu : tous les mots, sans accents. Liste finie. */
export function searchMenuDishes(dishes: readonly CatalogDish[], query: string, limit = 6): CatalogDish[] {
  const words = normalizedMenuText(query).split(/\s+/).filter(Boolean);
  const found = words.length
    ? dishes.filter(dish => {
      const haystack = normalizedMenuText([dish.name, dish.family, dish.section, ...dish.choices].join(" "));
      return words.every(word => haystack.includes(word));
    })
    : dishes;
  return found.slice(0, limit);
}

/** Le texte tapé ne correspond à aucun plat de la carte par son nom exact. */
export function isTypedDishNew(dishes: readonly CatalogDish[], query: string): boolean {
  const typed = normalizedMenuText(cleanDishName(query));
  return typed.length > 0 && !dishes.some(dish => normalizedMenuText(dish.name) === typed);
}

export interface StructuredInput {
  dish: ReviewDish | null;
  /** Saisie brute du prix. */
  pricePaid: string;
  serviceMinutes?: string;
  ambiances: readonly string[];
}

/**
 * Champs envoyés avec l'avis, selon les drapeaux. Drapeaux éteints → undefined : l'avis
 * reste exactement celui de la 63. Un prix hors bornes n'est pas envoyé (il ne bloque pas).
 */
export function buildStructuredFields(input: StructuredInput, flags: { structure: boolean; ambiances: boolean }): StructuredReviewFields | undefined {
  if (!flags.structure && !flags.ambiances) return undefined;
  const fields: StructuredReviewFields = {};
  if (flags.structure) {
    const dish = input.dish ? normalizeDish(input.dish) : null;
    const price = parsePricePaid(input.pricePaid);
    fields.dish_id = dish?.id ?? null;
    fields.dish_name = dish?.name ?? null;
    fields.price_paid_xof = isPricePaidValid(price) ? price : null;
  }
  const wait = parseServiceMinutes(input.serviceMinutes ?? "");
  if (flags.structure && wait !== null) fields.service_wait_minutes = wait;
  if (flags.ambiances) fields.ambiances = normalizeAmbiances(input.ambiances);
  return fields;
}

export function hasStructuredKeys(row: object): boolean {
  return STRUCTURED_REVIEW_KEYS.some(key => key in row);
}

/** La même ligne, sans les colonnes de 0101 : ce que le serveur d'avant accepte. */
export function withoutStructured<T extends object>(row: T): T {
  const copy = { ...row } as Record<string, unknown>;
  for (const key of STRUCTURED_REVIEW_KEYS) delete copy[key];
  return copy as T;
}

export function pickStructured(row: object): StructuredReviewFields {
  const source = row as Record<string, unknown>;
  const fields: StructuredReviewFields = {};
  if ("dish_id" in source) fields.dish_id = typeof source.dish_id === "string" && UUID.test(source.dish_id) ? source.dish_id : null;
  if ("dish_name" in source) fields.dish_name = typeof source.dish_name === "string" && cleanDishName(source.dish_name) ? cleanDishName(source.dish_name) : null;
  if ("price_paid_xof" in source) {
    const price = typeof source.price_paid_xof === "number" ? source.price_paid_xof : null;
    fields.price_paid_xof = isPricePaidValid(price) ? price : null;
  }
  if (typeof source.service_wait_minutes === "number") {
    const minutes = parseServiceMinutes(String(source.service_wait_minutes));
    if (minutes !== null) fields.service_wait_minutes = minutes;
  }
  if ("ambiances" in source) fields.ambiances = normalizeAmbiances(source.ambiances);
  return fields;
}

/** Rien de rempli : inutile de garder ces champs pour un renvoi. */
export function isStructuredEmpty(fields: StructuredReviewFields): boolean {
  return !fields.dish_id && !fields.dish_name && fields.price_paid_xof == null && fields.service_wait_minutes == null && !fields.ambiances?.length;
}

/** Colonne inconnue du serveur : migration 0101 pas appliquée, ou cache de PostgREST pas rechargé. */
export function isMissingColumnError(error: { code?: string | null; message?: string | null } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === "PGRST204" || error.code === "42703") return true;
  return /column .*(does not exist|schema cache)/i.test(error.message ?? "");
}

/** Montant lisible : « 8 500 ». */
export function formatXof(value: number): string {
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/** Jour de la visite : aujourd'hui, hier, ou la date courte. */
export function visitDay(arrivedAt: string, now: Date = new Date()): { kind: "today" } | { kind: "yesterday" } | { kind: "date"; date: Date } | null {
  const at = new Date(arrivedAt);
  if (Number.isNaN(at.getTime())) return null;
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((day(now) - day(at)) / 86_400_000);
  if (diff === 0) return { kind: "today" };
  if (diff === 1) return { kind: "yesterday" };
  return { kind: "date", date: at };
}
