// Progression de la bêta 2 (drapeau `beta-progression` ; plan, items 6 et 16). Fonctions pures.
//
// - Ton stade : les cinq stades, leur seuil, leurs coups de cœur par mois. Un lieu compte une fois,
//   quand la visite est vérifiée. Les visites d'avant SPAWT (antérieures au compte) ne comptent pas.
//   Ni série ni pièce.
// - Tes titres : ceux du catalogue (badge_catalogue, migration 0036) qui disent ce qu'on a fait,
//   et les badges locaux du plan (« 10 maquis spawtés », « Yopougon by night »), attribués sur la
//   qualité : visite vérifiée ET avis complet (triple note). Ils se calculent sur le téléphone, à
//   partir des spawts et des lieux réels ; rien n'est écrit en base.
// - Ta commune : tes lieux vérifiés sur les lieux publiés de ta commune. Sans rang ni gain.
// - Ton mois : lieux, passages et quartiers d'un mois, attaché au coup de cœur de ce mois-là.

import type { SpawtCheckin } from "../types/spawt";
import type { CuisineCategory } from "../types/place";
import { STADES, STADE_DESCRIPTORS, type Stade } from "../types/stade";

/** Ce dont la progression a besoin d'un lieu. */
export interface ProgressPlace {
  id: string;
  name: string;
  cuisine: readonly CuisineCategory[];
  neighborhood: string;
  cover_photo_url: string | null;
  /** Avis publics de la communauté (FR-032) ; 0 = attend son premier avis. */
  total_reviews: number;
}

const time = (iso: string | null | undefined) => (iso ? Date.parse(iso) : NaN);

/** Une visite déclarée : ni amorce, ni annulée, ni passage passif ; et faite depuis l'ouverture du compte. */
export function isVisit(s: SpawtCheckin, accountCreatedAt: string | null): boolean {
  if (s.is_seed || s.is_cancelled || s.check_in_type === "passive" || s.checked_in_at === null) return false;
  const since = time(accountCreatedAt);
  return !Number.isFinite(since) || time(s.arrived_at) >= since;
}

/** Une visite qui compte pour le stade : déclarée depuis SPAWT, et vérifiée sur place. */
export function isStadeVisit(s: SpawtCheckin, accountCreatedAt: string | null): boolean {
  return s.is_verified && isVisit(s, accountCreatedAt);
}

export interface VerifiedPlace { place_id: string; first_at: string }

/** Les lieux vérifiés, chacun une fois, du plus ancien au plus récent. */
export function verifiedPlaces(spawts: readonly SpawtCheckin[], accountCreatedAt: string | null): VerifiedPlace[] {
  const first = new Map<string, string>();
  for (const s of spawts) {
    if (!isStadeVisit(s, accountCreatedAt)) continue;
    const seen = first.get(s.place_id);
    if (!seen || s.arrived_at < seen) first.set(s.place_id, s.arrived_at);
  }
  return [...first].map(([place_id, first_at]) => ({ place_id, first_at })).sort((a, b) => a.first_at.localeCompare(b.first_at));
}

export interface StadeRung {
  stade: Stade;
  min: number;
  /** Dernier lieu du stade (inclus) ; `null` pour Guide. */
  max: number | null;
  coeurs: number;
  state: "passe" | "ici" | "avenir";
  /** Lieux qui manquent, pour le stade qui suit le tien seulement. */
  remaining: number | null;
}

/** L'échelle des cinq stades. Le stade ne recule jamais : on part du stade enregistré. */
export function stadeLadder(stade: Stade, count: number): StadeRung[] {
  const here = STADES.indexOf(stade);
  return STADES.map((s, i) => {
    const d = STADE_DESCRIPTORS[s];
    return {
      stade: s, min: d.min, max: d.max === null ? null : d.max - 1, coeurs: d.coupsDeCoeurBase,
      state: i < here ? "passe" : i === here ? "ici" : "avenir",
      remaining: i === here + 1 ? Math.max(1, d.min - count) : null,
    };
  });
}

// ── Communes d'Abidjan ──────────────────────────────────────────────────────────────────────
// Les lieux portent un quartier. Zone 4 et Biétry comptent dans Marcory ; Riviera, II Plateaux,
// Angré, Golf et Danga, dans Cocody (lecture de la base du 09/12, rapport de la maquette).

export const ABIDJAN_COMMUNES = ["Abobo", "Adjamé", "Anyama", "Attécoubé", "Bingerville", "Cocody", "Koumassi", "Marcory",
  "Plateau", "Port-Bouët", "Songon", "Treichville", "Yopougon"] as const;

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const BY_NAME = new Map<string, string>(ABIDJAN_COMMUNES.map((c) => [fold(c), c]));
/** Quartier → commune, pour les quartiers qui ne portent pas le nom de leur commune. */
const QUARTIERS: readonly (readonly [RegExp, string])[] = [
  [/^zone ?4/, "Marcory"], [/^bietry/, "Marcory"], [/^marcory/, "Marcory"], [/^anoumabo/, "Marcory"],
  [/^riviera/, "Cocody"], [/^(ii|2|deux) plateaux/, "Cocody"], [/^angre/, "Cocody"], [/^golf/, "Cocody"], [/^danga/, "Cocody"],
  [/^blockhauss/, "Cocody"], [/^ambassades/, "Cocody"], [/^m ?pouto/, "Cocody"], [/^cocody/, "Cocody"],
  [/^vridi/, "Port-Bouët"], [/^gonzagueville/, "Port-Bouët"], [/^port bouet/, "Port-Bouët"],
  [/^niangon/, "Yopougon"], [/^yop/, "Yopougon"], [/^williamsville/, "Adjamé"], [/^adjame/, "Adjamé"],
];

/** La commune d'un quartier, ou `null` si on ne sait pas (« Abidjan », vide, inconnu). */
export function communeOf(neighborhood: string | null | undefined): string | null {
  if (!neighborhood) return null;
  const key = fold(neighborhood);
  if (!key) return null;
  const direct = BY_NAME.get(key);
  if (direct) return direct;
  for (const [pattern, commune] of QUARTIERS) if (pattern.test(key)) return commune;
  return null;
}

export interface CommuneLine { commune: string; spawted: number; total: number }

export interface CommuneSummary {
  commune: string;
  /** Lieux publiés de la commune. */
  total: number;
  /** Tes lieux vérifiés dans la commune, du plus récent au plus ancien. */
  mine: VerifiedPlace[];
  /** Lieux qui attendent leur premier avis, et leur nombre. */
  waiting: ProgressPlace[];
  waitingCount: number;
  /** Tes autres communes spawtées. */
  others: CommuneLine[];
  /** Communes publiées où tu n'as encore rien spawté, la plus fournie d'abord. */
  untouched: CommuneLine[];
}

/** « Marcory · 2 sur 38 » : à toi seul, sans rang ni gain. */
export function communeSummary({ commune, places, verified }: {
  commune: string; places: readonly ProgressPlace[]; verified: readonly VerifiedPlace[];
}): CommuneSummary {
  const totals = new Map<string, number>();
  const placeCommune = new Map<string, string>();
  for (const p of places) {
    const c = communeOf(p.neighborhood);
    if (!c) continue;
    placeCommune.set(p.id, c);
    totals.set(c, (totals.get(c) ?? 0) + 1);
  }
  const spawtedBy = new Map<string, number>();
  for (const v of verified) {
    const c = placeCommune.get(v.place_id);
    if (c) spawtedBy.set(c, (spawtedBy.get(c) ?? 0) + 1);
  }
  const mine = verified.filter((v) => placeCommune.get(v.place_id) === commune).slice().reverse();
  const mineIds = new Set(mine.map((v) => v.place_id));
  const waiting = places.filter((p) => placeCommune.get(p.id) === commune && p.total_reviews === 0 && !mineIds.has(p.id))
    .slice().sort((a, b) => Number(Boolean(b.cover_photo_url)) - Number(Boolean(a.cover_photo_url)) || a.name.localeCompare(b.name));
  const lines = [...totals].map(([c, total]) => ({ commune: c, total, spawted: spawtedBy.get(c) ?? 0 }));
  return {
    commune,
    total: totals.get(commune) ?? 0,
    mine,
    waiting,
    waitingCount: waiting.length,
    others: lines.filter((l) => l.commune !== commune && l.spawted > 0).sort((a, b) => b.spawted - a.spawted || b.total - a.total),
    untouched: lines.filter((l) => l.commune !== commune && l.spawted === 0).sort((a, b) => b.total - a.total || a.commune.localeCompare(b.commune)),
  };
}

/** La commune du Palais : celle du quartier déclaré, sinon celle où tu as le plus de lieux vérifiés. */
export function homeCommune(neighborhood: string | null | undefined, places: readonly ProgressPlace[], verified: readonly VerifiedPlace[]): string | null {
  const declared = communeOf(neighborhood);
  if (declared) return declared;
  const byId = new Map(places.map((p) => [p.id, p]));
  const count = new Map<string, number>();
  for (const v of verified) {
    const c = communeOf(byId.get(v.place_id)?.neighborhood);
    if (c) count.set(c, (count.get(c) ?? 0) + 1);
  }
  return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
}

// ── Titres ──────────────────────────────────────────────────────────────────────────────────

/** Une visite « de qualité » : vérifiée, depuis SPAWT, avec un avis complet (triple note). */
export function isQualityVisit(s: SpawtCheckin, accountCreatedAt: string | null): boolean {
  const n = [s.note_cuisine, s.note_cadre, s.note_service];
  return isStadeVisit(s, accountCreatedAt) && n.every((v) => typeof v === "number" && v >= 1 && v <= 5);
}

/** Les titres du catalogue que la progression montre : ce qu'on a fait, jamais le volume seul. */
export const CATALOGUE_TITLES = [
  { code: "premier_spawt", metric: "premier_spawt", threshold: 1 },
  { code: "palais_diversifie", metric: "types_cuisine", threshold: 5 },
  { code: "traversee", metric: "communes_distinctes", threshold: 5 },
  { code: "calibre", metric: "avis_total", threshold: 10 },
  { code: "chasseur_de_pepites", metric: "lieux_peu_avises", threshold: 5 },
] as const;
export type CatalogueMetric = (typeof CATALOGUE_TITLES)[number]["metric"];

/** Les métriques du catalogue, avec les définitions de `check_and_award_badges` (0036). */
export function catalogueMetrics(spawts: readonly SpawtCheckin[], placesById: ReadonlyMap<string, ProgressPlace>): Record<CatalogueMetric, number | null> {
  const verified = spawts.filter((s) => s.is_verified && !s.is_seed && !s.is_cancelled);
  const avis = spawts.filter((s) => s.note_etoiles !== null && !s.is_seed && !s.is_cancelled);
  const cuisines = new Set<string>();
  const quartiers = new Set<string>();
  const pepites = new Set<string>();
  let known = true;
  for (const s of verified) {
    const p = placesById.get(s.place_id);
    if (!p) { known = false; continue; }
    for (const c of p.cuisine) cuisines.add(c);
    if (p.neighborhood) quartiers.add(p.neighborhood);
    if (p.total_reviews <= 5) pepites.add(p.id);
  }
  return {
    premier_spawt: verified.length,
    avis_total: avis.length,
    // Un lieu pas encore lu rendrait le compte faux : on ne montre alors pas de progression.
    types_cuisine: known ? cuisines.size : null,
    communes_distinctes: known ? quartiers.size : null,
    lieux_peu_avises: known ? pepites.size : null,
  };
}

export const MAQUIS_THRESHOLD = 10;
export const NIGHT_THRESHOLD = 3;
/** Le soir à Abidjan (GMT+0) : de 21 h à 4 h. */
export const isNight = (iso: string) => { const h = new Date(iso).getUTCHours(); return h >= 21 || h < 4; };

export interface LocalBadge {
  code: "maquis" | "by_night";
  commune: string | null;
  current: number;
  threshold: number;
  /** Date de la visite qui l'a fait gagner. */
  earned_at: string | null;
}

/** Les badges locaux du plan, sur des visites de qualité seulement. */
export function localBadges({ spawts, accountCreatedAt, placesById, home }: {
  spawts: readonly SpawtCheckin[]; accountCreatedAt: string | null; placesById: ReadonlyMap<string, ProgressPlace>; home: string | null;
}): LocalBadge[] {
  const quality = spawts.filter((s) => isQualityVisit(s, accountCreatedAt)).slice().sort((a, b) => a.arrived_at.localeCompare(b.arrived_at));
  const maquis = new Map<string, string>();
  const nights = new Map<string, Map<string, string>>();
  for (const s of quality) {
    const p = placesById.get(s.place_id);
    if (!p) continue;
    if (p.cuisine.includes("ivoirienne") && !maquis.has(p.id)) maquis.set(p.id, s.arrived_at);
    const c = communeOf(p.neighborhood);
    if (c && isNight(s.arrived_at)) {
      const m = nights.get(c) ?? new Map<string, string>();
      if (!m.has(p.id)) m.set(p.id, s.arrived_at);
      nights.set(c, m);
    }
  }
  const earnedAt = (dates: Map<string, string>, threshold: number) => dates.size >= threshold ? [...dates.values()][threshold - 1] ?? null : null;
  const out: LocalBadge[] = [{ code: "maquis", commune: null, current: maquis.size, threshold: MAQUIS_THRESHOLD, earned_at: earnedAt(maquis, MAQUIS_THRESHOLD) }];
  const byNight = [...nights].map(([commune, dates]) => ({ code: "by_night" as const, commune, current: dates.size, threshold: NIGHT_THRESHOLD,
    earned_at: earnedAt(dates, NIGHT_THRESHOLD) }));
  const earned = byNight.filter((b) => b.earned_at);
  const best = byNight.filter((b) => !b.earned_at).sort((a, b) => b.current - a.current || a.commune.localeCompare(b.commune))[0];
  out.push(...earned);
  if (best) out.push(best);
  else if (!earned.length && home) out.push({ code: "by_night", commune: home, current: 0, threshold: NIGHT_THRESHOLD, earned_at: null });
  return out;
}

/** Un titre prêt à montrer. `current` null = progression qu'on ne sait pas calculer ici. */
export interface TitleView { key: string; earned: boolean; current: number | null; threshold: number }

/** « À portée de fourchette » : le titre pas encore gagné le plus proche, en proportion (un seul). */
export function closestTitle<T extends TitleView>(titles: readonly T[]): T | null {
  const open = titles.filter((t) => !t.earned && t.current !== null && t.current > 0 && t.threshold > 0);
  return open.sort((a, b) => b.current! / b.threshold - a.current! / a.threshold || a.threshold - b.threshold)[0] ?? null;
}

// ── Ton mois ────────────────────────────────────────────────────────────────────────────────

/** Le mois d'une date, au format des coups de cœur (« 2026-11 », heure d'Abidjan = UTC). */
export function monthKeyOf(iso: string): string {
  const d = new Date(iso);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function previousMonthKey(key: string): string {
  const [y, m] = key.split("-").map(Number) as [number, number];
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

export interface MonthSummary { lieux: number; passages: number; quartiers: number }

/** Lieux, passages et quartiers d'un mois : tes visites déclarées depuis SPAWT. */
export function monthSummary(spawts: readonly SpawtCheckin[], key: string, placesById: ReadonlyMap<string, ProgressPlace>, accountCreatedAt: string | null): MonthSummary {
  const visits = spawts.filter((s) => isVisit(s, accountCreatedAt) && monthKeyOf(s.arrived_at) === key);
  const quartiers = new Set<string>();
  for (const s of visits) { const q = placesById.get(s.place_id)?.neighborhood; if (q) quartiers.add(q); }
  return { lieux: new Set(visits.map((s) => s.place_id)).size, passages: visits.length, quartiers: quartiers.size };
}

/** Le premier mois du compte : rien à comparer. */
export function isFirstMonth(accountCreatedAt: string | null, key: string): boolean {
  if (!accountCreatedAt || !Number.isFinite(time(accountCreatedAt))) return false;
  return monthKeyOf(accountCreatedAt) >= key;
}

/** Les lieux spawtés d'un mois, le plus récent d'abord : à qui donner le coup de cœur. */
export function monthPlaces(spawts: readonly SpawtCheckin[], key: string, accountCreatedAt: string | null): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of spawts.filter((x) => isVisit(x, accountCreatedAt) && monthKeyOf(x.arrived_at) === key).sort((a, b) => b.arrived_at.localeCompare(a.arrived_at))) {
    if (!seen.has(s.place_id)) { seen.add(s.place_id); out.push(s.place_id); }
  }
  return out;
}

// ── Tes titres, assemblés ───────────────────────────────────────────────────────────────────

export interface TitleItem extends TitleView {
  code: string;
  kind: "catalogue" | "local";
  earned_at: string | null;
  commune: string | null;
}

/**
 * Les titres à montrer : ceux du catalogue (gagnés selon le serveur, ou dès que la métrique locale
 * atteint le seuil) et les badges locaux. Les gagnés d'abord, puis ceux à venir, dans leur ordre.
 */
export function buildTitles({ unlocked, catalogue, metrics, local }: {
  unlocked: readonly { badge_code: string; unlocked_at: string }[] | null;
  catalogue: readonly { code: string; threshold: number | null }[] | null;
  metrics: Record<CatalogueMetric, number | null>;
  local: readonly LocalBadge[];
}): TitleItem[] {
  const got = new Map((unlocked ?? []).map((u) => [u.badge_code, u.unlocked_at]));
  const thresholds = new Map((catalogue ?? []).map((c) => [c.code, c.threshold]));
  const items: TitleItem[] = CATALOGUE_TITLES.map((def) => {
    const threshold = thresholds.get(def.code) ?? def.threshold;
    const current = metrics[def.metric];
    const server = got.get(def.code) ?? null;
    return { key: def.code, code: def.code, kind: "catalogue", threshold, current, commune: null, earned_at: server,
      earned: server !== null || (current !== null && current >= threshold) };
  });
  for (const b of local) {
    items.push({ key: b.code === "by_night" ? `local:by_night:${b.commune ?? ""}` : `local:${b.code}`, code: b.code, kind: "local",
      threshold: b.threshold, current: b.current, commune: b.commune, earned_at: b.earned_at, earned: b.earned_at !== null });
  }
  return [...items.filter((i) => i.earned), ...items.filter((i) => !i.earned)];
}
