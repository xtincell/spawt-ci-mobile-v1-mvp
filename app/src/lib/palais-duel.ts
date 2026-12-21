// Duel du Palais (bêta 2, drapeau `beta-progression` ; plan, item 5). Fonctions pures, sans I/O.
//
// Après un avis, « Tu préfères lequel ? » : le lieu qu'on vient de noter contre un lieu du même
// genre déjà spawté. Aucune nouvelle question de note : la catégorie (Lourd, Ça va, Bof) vient de
// la triple note de l'avis. Le lieu prend sa place dans le top personnel par insertion
// dichotomique, en un à quatre duels, parmi les lieux de même catégorie et de même genre.
// « Trop dur à dire » et « Passer » arrêtent les duels sans exprimer de préférence.
//
// Le top est l'ordre des lieux : catégorie d'abord (Lourd, puis Ça va, puis Bof), puis l'ordre
// des duels. Il ne montre jamais de note.
//
// Le gagnant pousse le Palais vers l'ADN de son lieu, par les relations `W` du mode Rapide
// (`relationPull`, matching.ts), avec un petit poids. Un duel sans visite vérifiée compte moitié.

import { dominantAxes, updateAxis } from "./palais-engine";
import { PALAIS_AXIS_KEYS, relationPull } from "./matching";
import { SWIPE_ADN_THRESHOLD } from "./rapide-signals";
import type { UserPalais } from "../types/palais";
import type { CuisineCategory, PlaceAdn } from "../types/place";

export type DuelCategory = "lourd" | "ca_va" | "bof";
export const DUEL_CATEGORIES: readonly DuelCategory[] = ["lourd", "ca_va", "bof"];
/** Au plus quatre duels par avis (plan, item 5). */
export const MAX_DUELS = 4;
/** Poids d'un duel gagné : celui d'un swipe « garder », moitié du signal d'avis faible (0,02). */
export const DUEL_WEIGHT = 0.01;
/** Sans visite vérifiée, le duel compte moitié. */
export const DUEL_WEIGHT_UNVERIFIED = DUEL_WEIGHT / 2;

type Note = number | null | undefined;
export interface DuelNotes { note_cuisine?: Note; note_cadre?: Note; note_service?: Note; note_etoiles?: Note }

const isNote = (n: Note): n is number => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 5;

/**
 * La catégorie d'un avis, tirée de sa triple note (moyenne des trois) :
 * 3,5 et plus = Lourd (Bon, Lourd !) ; de 2,5 à 3,5 = Ça va ; sous 2,5 = Bof (Bof, Pas fou).
 * Un avis de la 63 à note unique garde sa note. Sans note : pas de catégorie, pas de duel.
 */
export function duelCategory(notes: DuelNotes): DuelCategory | null {
  const triple = [notes.note_cuisine, notes.note_cadre, notes.note_service];
  let mean: number;
  if (triple.every(isNote)) mean = (triple as number[]).reduce((s, n) => s + n, 0) / 3;
  else if (isNote(notes.note_etoiles)) mean = notes.note_etoiles;
  else return null;
  if (mean >= 3.5) return "lourd";
  if (mean >= 2.5) return "ca_va";
  return "bof";
}

/** Le premier genre que deux lieux partagent, dans l'ordre du premier ; « autre » ne fait pas un genre. */
export function sharedGenre(a: readonly CuisineCategory[], b: readonly CuisineCategory[]): CuisineCategory | null {
  for (const genre of a) if (genre !== "autre" && b.includes(genre)) return genre;
  return null;
}

/** Une ligne du top : un lieu, sa catégorie. L'ordre du tableau est l'ordre du top. */
export interface TopEntry { place_id: string; category: DuelCategory }

/** Un lieu déjà spawté et noté, candidat à un duel. */
export interface DuelPlace {
  place_id: string;
  cuisine: readonly CuisineCategory[];
  category: DuelCategory | null;
  /** Dernier passage noté (ISO) : le plus récent sert d'adversaire au tout premier duel d'un genre. */
  at: string;
}

export type DuelOutcome = "won" | "lost" | "tie" | "pass";
export interface PlayedDuel { opponent: string; outcome: "won" | "lost" }

export interface DuelPlan {
  place_id: string;
  category: DuelCategory;
  genre: CuisineCategory;
  /** Lieux du top de même catégorie et de même genre, du meilleur au moins bon. */
  pool: string[];
  /** Tout premier duel du genre : un lieu noté mais pas encore dans le top. */
  seed: string | null;
  lo: number;
  hi: number;
  played: PlayedDuel[];
  /** Nombre de duels annoncé (« Duel 1 sur 2 ») : la borne haute de la recherche. */
  total: number;
  done: boolean;
}

const steps = (n: number) => Math.min(MAX_DUELS, Math.max(1, Math.ceil(Math.log2(n + 1))));

/**
 * Le plan des duels d'un lieu tout juste noté, ou `null` s'il n'y a personne à affronter :
 * aucun autre lieu spawté du même genre, dans la même catégorie.
 */
export function planDuels({ place, top, spawted }: { place: DuelPlace; top: readonly TopEntry[]; spawted: readonly DuelPlace[] }): DuelPlan | null {
  if (!place.category) return null;
  const byId = new Map(spawted.map((p) => [p.place_id, p]));
  const genreWith = (other: DuelPlace | undefined) => (other ? sharedGenre(place.cuisine, other.cuisine) : null);
  const pool = top.filter((e) => e.place_id !== place.place_id && e.category === place.category && genreWith(byId.get(e.place_id)))
    .map((e) => e.place_id);
  if (pool.length) {
    const genre = pool.map((id) => genreWith(byId.get(id))).find(Boolean)!;
    return { place_id: place.place_id, category: place.category, genre, pool, seed: null, lo: 0, hi: pool.length, played: [], total: steps(pool.length), done: false };
  }
  const ranked = new Set(top.map((e) => e.place_id));
  const seed = spawted
    .filter((p) => p.place_id !== place.place_id && !ranked.has(p.place_id) && p.category === place.category && genreWith(p))
    .sort((a, b) => b.at.localeCompare(a.at))[0];
  if (!seed) return null;
  return { place_id: place.place_id, category: place.category, genre: genreWith(seed)!, pool: [], seed: seed.place_id, lo: 0, hi: 0, played: [], total: 1, done: false };
}

/** L'adversaire du duel en cours, ou `null` quand c'est fini. */
export function currentOpponent(plan: DuelPlan): string | null {
  if (plan.done) return null;
  if (plan.seed) return plan.played.length ? null : plan.seed;
  if (plan.lo >= plan.hi) return null;
  return plan.pool[Math.floor((plan.lo + plan.hi) / 2)] ?? null;
}

/** Une abstention termine la série sans modifier les bornes ni enregistrer un duel. */
export function playDuel(plan: DuelPlan, outcome: DuelOutcome): DuelPlan {
  const opponent = currentOpponent(plan);
  if (!opponent) return plan.done ? plan : { ...plan, done: true };
  if (outcome === "pass" || outcome === "tie") return { ...plan, done: true };
  const played: PlayedDuel[] = [...plan.played, { opponent, outcome }];
  if (plan.seed) return { ...plan, played, done: true };
  const mid = Math.floor((plan.lo + plan.hi) / 2);
  let { lo, hi } = plan;
  if (outcome === "won") hi = mid;
  else lo = mid + 1;
  return { ...plan, lo, hi, played, done: lo >= hi || played.length >= MAX_DUELS };
}

/** Insère une ligne juste avant `before`, ou à la fin de sa catégorie. */
function insertInTop(top: TopEntry[], entry: TopEntry, before: string | null, after: string | null = null): TopEntry[] {
  const out = top.filter((e) => e.place_id !== entry.place_id);
  let at = before ? out.findIndex((e) => e.place_id === before) : -1;
  if (at < 0 && after) {
    const i = out.findIndex((e) => e.place_id === after);
    if (i >= 0) at = i + 1;
  }
  if (at < 0) {
    const rank = DUEL_CATEGORIES.indexOf(entry.category);
    const next = out.findIndex((e) => DUEL_CATEGORIES.indexOf(e.category) > rank);
    at = next < 0 ? out.length : next;
  }
  out.splice(at, 0, entry);
  return out;
}

/** Un lieu noté sans adversaire possible entre dans le top, à la fin de sa catégorie. */
export function enterTop(top: readonly TopEntry[], entry: TopEntry): TopEntry[] {
  return insertInTop([...top], entry, null);
}

/**
 * Sans préférence, le top reste intact, y compris pour un lieu déjà classé.
 * Seuls les choix explicites peuvent imposer un changement de rang.
 */
export function topAfterDuels(top: readonly TopEntry[], plan: DuelPlan): TopEntry[] {
  const entry: TopEntry = { place_id: plan.place_id, category: plan.category };
  const first = plan.played[0];
  if (!first) return [...top];
  const previous = top.findIndex(e => e.place_id === plan.place_id && e.category === plan.category);
  if (previous >= 0 && !plan.seed) {
    const ahead = new Set(top.slice(0, previous).map(e => e.place_id));
    const rank = plan.pool.filter(id => ahead.has(id)).length;
    if (rank >= plan.lo && rank <= plan.hi) return [...top];
  }
  if (plan.seed) {
    const seedEntry: TopEntry = { place_id: plan.seed, category: plan.category };
    const withSeed = insertInTop([...top], seedEntry, null);
    return first.outcome === "won" ? insertInTop(withSeed, entry, plan.seed) : insertInTop(withSeed, entry, null, plan.seed);
  }
  const k = plan.hi;
  if (k < plan.pool.length) return insertInTop([...top], entry, plan.pool[k]!);
  return insertInTop([...top], entry, null, plan.pool[plan.pool.length - 1] ?? null);
}

/** Le poids d'un duel gagné. */
export function duelWeight(verified: boolean): number {
  return verified ? DUEL_WEIGHT : DUEL_WEIGHT_UNVERIFIED;
}

/** Le gagnant pousse le Palais vers l'ADN de son lieu. Un ADN trop neutre ne pousse rien. */
export function applyDuelToPalais({ current, unique_spots, winnerAdn, verified }: {
  current: UserPalais; unique_spots: number; winnerAdn: PlaceAdn; verified: boolean;
}): { palais: UserPalais; didUpdate: boolean } {
  const weight = duelWeight(verified);
  const axes = {
    axe_racines_horizons: current.axe_racines_horizons,
    axe_taniere_nomade: current.axe_taniere_nomade,
    axe_exigeant_enthousiaste: current.axe_exigeant_enthousiaste,
    axe_foule_secret: current.axe_foule_secret,
    axe_maquis_table: current.axe_maquis_table,
  };
  let touched = false;
  const pull = relationPull(winnerAdn);
  for (const key of PALAIS_AXIS_KEYS) {
    const value = pull[key];
    if (!Number.isFinite(value) || Math.abs(value) < SWIPE_ADN_THRESHOLD) continue;
    touched = true;
    axes[key] = updateAxis(axes[key], Math.sign(value) * weight, unique_spots);
  }
  if (!touched) return { palais: current, didUpdate: false };
  return { palais: { ...current, ...axes, dominant_axes: dominantAxes(axes), updated_at: new Date().toISOString() }, didUpdate: true };
}

/** Un duel joué, tel qu'il est gardé et envoyé (table `palais_duels`, migration 0105). */
export interface DuelRecord {
  id: string;
  spawt_id: string | null;
  place_a: string;
  place_b: string;
  /** Les anciens duels avec abstention ont un gagnant nul. */
  winner: string | null;
  category: DuelCategory;
  genre: CuisineCategory;
  verified: boolean;
  weight: number;
  created_at: string;
}

/** Les duels joués d'un plan, prêts à garder. `ids` fournit un identifiant par duel. */
export function duelRecords(plan: DuelPlan, { spawtId, verified, now, ids }: {
  spawtId: string | null; verified: (opponent: string) => boolean; now: Date; ids: () => string;
}): DuelRecord[] {
  return plan.played.map((d, i) => ({
    id: ids(),
    spawt_id: spawtId,
    place_a: plan.place_id,
    place_b: d.opponent,
    winner: d.outcome === "won" ? plan.place_id : d.opponent,
    category: plan.category,
    genre: plan.genre,
    verified: verified(d.opponent),
    weight: duelWeight(verified(d.opponent)),
    created_at: new Date(now.getTime() + i).toISOString(),
  }));
}

/** Ce qu'une ligne du top dit d'elle, d'après le dernier duel qui la concerne : devant, ou derrière. */
export type TopNote = { kind: "devant" | "derriere"; other: string } | null;
export function topNotes(top: readonly TopEntry[], duels: readonly DuelRecord[]): Record<string, TopNote> {
  const out: Record<string, TopNote> = {};
  const recent = [...duels].sort((a, b) => b.created_at.localeCompare(a.created_at));
  for (const { place_id } of top) {
    const d = recent.find((r) => r.winner && (r.place_a === place_id || r.place_b === place_id));
    if (!d) { out[place_id] = null; continue; }
    const other = d.place_a === place_id ? d.place_b : d.place_a;
    out[place_id] = { kind: d.winner === place_id ? "devant" : "derriere", other };
  }
  return out;
}
