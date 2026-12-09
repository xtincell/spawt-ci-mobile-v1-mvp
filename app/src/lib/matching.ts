// Score de matching composite — PRD §8.1, §8.2, §8.3 et §20.6
// Score brut = 0.15·cos + 0.30·dist + 0.30·note + 0.10·rec + 0.15·nov
// Affichage borné [50%, 99%] : `50 + score_final * 49` (PRD §8.3)
// Bonus favori +0.05 capped (Story 3.6 — signal FR-004).
//
// Moteur pur, total (no throw), sans I/O — cible #1 des tests unit
// (project-context §Testing Rules).

import type { Place, PlaceAdn } from "../types/place";
import type { UserPalais } from "../types/palais";

/** Poids canoniques figés — PRD §8.1. Modifier nécessite review tech lead + Kidam. */
export const WEIGHTS = {
  cosine: 0.15,
  distance: 0.30,
  note: 0.30,
  recency: 0.10,
  novelty: 0.15,
} as const;

/** Bonus favori — Story 3.6 FR-004. Capped sur [0, 1] dans computeRawScore. */
export const FAVORITE_BONUS = 0.05;

/**
 * « prd » : la formule §20.6, à la lettre (par défaut).
 * « v2 » : le modèle validé par Alexandre le 07/12/2026, derrière le drapeau `matching-v2` :
 * toutes les relations entre axes sont fonctionnelles, avec un effet composé. Même structure,
 * mêmes poids, même affichage que le PRD ; un Palais neutre redonne exactement le PRD.
 */
export type MatchingModel = "prd" | "v2";

export interface MatchingContext {
  spawter_palais: UserPalais;
  spawter_lat: number;
  spawter_lng: number;
  /** Set des place_id déjà visités (PRD §8.2 novelty) */
  visited_place_ids: Set<string>;
  /** Set des place_id sauvegardés en favori (Story 3.6 FR-004) */
  saved_place_ids: Set<string>;
  now: Date;
  /** Modèle de score ; absent = « prd ». */
  model?: MatchingModel;
  /** v2 — lieux déjà faits ET aimés (note ≥ 4, « À refaire ») : la Tanière y revient volontiers. */
  loved_place_ids?: Set<string>;
  /** v2 — note moyenne de la ville, vers laquelle l'Exigeant ramène les notes peu votées. */
  mean_rating?: number;
}

export interface PlaceWithSignals {
  place: Place;
  adn: PlaceAdn;
  /** Date du dernier spawt validé sur le lieu (PRD §8.2 recency) */
  last_spawt_at: Date | null;
}

/** Raccorde la date vérifiée du serveur, sans emprunter la date de la fiche. */
export function toPlaceWithSignals(place: Place & { adn: PlaceAdn }): PlaceWithSignals {
  const date = place.last_spawt_at ? new Date(place.last_spawt_at) : null;
  return {
    place,
    adn: place.adn,
    last_spawt_at: date && Number.isFinite(date.getTime()) ? date : null,
  };
}

export interface PlaceWithScore {
  place: Place;
  adn: PlaceAdn;
  /** Score brut [0, 1] */
  raw_score: number;
  /** Score affiché [50, 99] (PRD §8.3) */
  match_score: number;
  /** Distance spawter → lieu en km (haversine) */
  distance_km: number;
}

/**
 * Calcule le score brut [0, 1] avant conversion en %.
 * Story 3.6 — ajoute `FAVORITE_BONUS` si le lieu est sauvegardé.
 */
export function computeRawScore(
  ctx: MatchingContext,
  candidate: PlaceWithSignals,
): number {
  if (ctx.model === "v2") return computeRawScoreV2(ctx, candidate);
  const cos = cosineComponent(ctx.spawter_palais, candidate.adn);
  const dist = distanceComponent(
    ctx.spawter_lat,
    ctx.spawter_lng,
    candidate.place.location.lat,
    candidate.place.location.lng,
  );
  const note = noteComponent(candidate.adn.weighted_rating);
  const rec = recencyComponent(candidate.last_spawt_at, ctx.now);
  const nov = noveltyComponent(candidate.place.id, ctx.visited_place_ids);

  const base =
    WEIGHTS.cosine * cos +
    WEIGHTS.distance * dist +
    WEIGHTS.note * note +
    WEIGHTS.recency * rec +
    WEIGHTS.novelty * nov;

  const bonus = ctx.saved_place_ids.has(candidate.place.id) ? FAVORITE_BONUS : 0;
  return clamp(base + bonus, 0, 1);
}

/** Score affiché en pourcentage [50, 99] (PRD §8.3) */
export function displayedScore(rawScore: number): number {
  return Math.round(50 + clamp(rawScore, 0, 1) * 49);
}

/**
 * Ranke une liste de candidats par score composite décroissant.
 *
 * - Pure (no I/O), total (no throw), deterministic.
 * - Sort stable + tiebreaker `place.id.localeCompare` pour reproductibilité.
 * - Pas de mutation sur `candidates`.
 */
export function rankPlaces(
  rawCtx: MatchingContext,
  candidates: readonly PlaceWithSignals[],
): PlaceWithScore[] {
  // v2 : la moyenne de la ville se lit sur l'inventaire classé, une fois pour toutes.
  const ctx: MatchingContext = rawCtx.model === "v2" && rawCtx.mean_rating === undefined
    ? { ...rawCtx, mean_rating: meanRating(candidates) }
    : rawCtx;
  const scored: PlaceWithScore[] = candidates.map((c) => {
    const raw_score = computeRawScore(ctx, c);
    return {
      place: c.place,
      adn: c.adn,
      raw_score,
      match_score: displayedScore(raw_score),
      distance_km: haversineKm(
        ctx.spawter_lat,
        ctx.spawter_lng,
        c.place.location.lat,
        c.place.location.lng,
      ),
    };
  });
  return scored.sort((a, b) => {
    if (b.match_score !== a.match_score) return b.match_score - a.match_score;
    return a.place.id.localeCompare(b.place.id);
  });
}

// ── Modèle v2 : relations fonctionnelles composées (drapeau `matching-v2`) ──
//
// Les 5 dimensions et leurs poids restent ceux du PRD §8.2. Ce qui change, c'est la façon dont
// le Palais agit sur chacune :
//   - D1 (Palais × ADN) : chaque axe du Palais peut peser sur plusieurs axes du lieu (matrice
//     `PALAIS_ADN_RELATIONS`), plus quelques interactions bornées ; σ(0) = 0,5 comme le cosinus
//     du PRD quand le Palais ou l'ADN est vide. Le cosinus du PRD est le cas « matrice identité ».
//   - D2 à D5 : les axes de tempérament (Tanière/Nomade, Exigeant/Enthousiaste) déplacent les
//     courbes du PRD au lieu de se comparer à un axe de lieu. À tempérament neutre, D2 à D5
//     sont exactement ceux du PRD.

type PalaisAxisKey = "axe_racines_horizons" | "axe_taniere_nomade" | "axe_exigeant_enthousiaste" | "axe_foule_secret" | "axe_maquis_table";
type AdnAxisKey = "axe_local_international" | "axe_informel_etabli" | "axe_budget_premium" | "axe_populaire_prive" | "axe_decontracte_habille";

export const PALAIS_AXIS_KEYS: readonly PalaisAxisKey[] = [
  "axe_racines_horizons", "axe_taniere_nomade", "axe_exigeant_enthousiaste", "axe_foule_secret", "axe_maquis_table",
];
export const ADN_AXIS_KEYS: readonly AdnAxisKey[] = [
  "axe_local_international", "axe_informel_etabli", "axe_budget_premium", "axe_populaire_prive", "axe_decontracte_habille",
];

/**
 * Relations Palais (lignes) → ADN du lieu (colonnes), dans l'ordre des clés ci-dessus.
 * Lignes de tempérament à 0 : elles agissent sur D2–D5, pas sur la comparaison de goûts.
 * Point de départ du plan validé ; réglé sur la simulation des profils.
 */
export const PALAIS_ADN_RELATIONS: readonly (readonly number[])[] = [
  //  local  informel budget populaire décontracté
  [1.0, 0, 0, 0, 0], // Racines ↔ Horizons
  [0, 0, 0, 0, 0], // Tanière ↔ Nomade (tempérament)
  [0, 0, 0, 0, 0], // Exigeant ↔ Enthousiaste (tempérament)
  [0, 0, 0, 0.8, 0], // Foule ↔ Secret
  [0, 0.4, 0.2, 0, 0.4], // Maquis ↔ Table
];

/** En dessous, un axe de lieu est inconnu : il ne compte pas (une miette ne décide pas d'une direction). */
const ADN_KNOWN = 0.1;
/** Pente de la sigmoïde de D1. */
const D1_SLOPE = 2;
/** Poids de chaque interaction composée (bornée à [0, 1] avant pondération). */
const INTERACTION = 0.6;

const knownAdn = (adn: PlaceAdn, key: AdnAxisKey): number => {
  const value = adn[key];
  return Number.isFinite(value) && Math.abs(value) >= ADN_KNOWN ? value : 0;
};
const palaisValue = (palais: UserPalais, key: PalaisAxisKey): number => {
  const value = palais[key];
  return Number.isFinite(value) ? clamp(value, -1, 1) : 0;
};
const pos = (v: number) => Math.max(0, v);
const neg = (v: number) => Math.max(0, -v);

/**
 * Les axes de l'ADN d'un lieu sont des postures qui se tiennent (précisions d'Alexandre, 07/12/2026) :
 *   - Informel ↔ Établi : l'informel sert le tout-venant, sans regarder qui vient, et ne peut se
 *     prévaloir ni d'un gros trafic ni d'ancienneté ; l'établi peut se vanter d'un gros trafic ou
 *     d'une forte ancienneté. L'informel s'établit avec le temps et une réputation qui s'améliore.
 *   - Budget ↔ Premium : un panier moyen bas assumé (accessibilité), ou un positionnement élitiste
 *     avec budget élevé, décorum, parfois un code vestimentaire.
 * Un axe inconnu se déduit donc en partie des axes connus qui lui sont liés (une seule passe, borné) :
 * un lieu premium tend vers l'établi et l'habillé ; un lieu informel vers le petit budget et le relax.
 * Colonne = axe déduit, clés = axes connus qui l'informent.
 */
export const ADN_POSTURE_COUPLING: Readonly<Record<AdnAxisKey, Partial<Record<AdnAxisKey, number>>>> = {
  axe_local_international: {},
  axe_informel_etabli: { axe_budget_premium: 0.5, axe_decontracte_habille: 0.3 },
  axe_budget_premium: { axe_informel_etabli: 0.3, axe_decontracte_habille: 0.4 },
  // Le positionnement élitiste tend vers l'adresse choisie ; l'informel, lui, ne dit rien de sa notoriété.
  axe_populaire_prive: { axe_budget_premium: 0.2 },
  axe_decontracte_habille: { axe_budget_premium: 0.5, axe_informel_etabli: 0.3 },
};
/** Une posture déduite reste plus faible qu'une posture constatée. */
const INFERRED_MAX = 0.6;

/** L'ADN complété : axes connus tels quels, axes inconnus déduits des postures liées. */
export function postureAdn(adn: PlaceAdn): Record<AdnAxisKey, number> {
  const known = {} as Record<AdnAxisKey, number>;
  for (const key of ADN_AXIS_KEYS) known[key] = knownAdn(adn, key);
  const out = { ...known };
  for (const key of ADN_AXIS_KEYS) {
    if (known[key] !== 0) continue;
    const inferred = Object.entries(ADN_POSTURE_COUPLING[key]).reduce(
      (sum, [from, weight]) => sum + (weight ?? 0) * known[from as AdnAxisKey], 0);
    out[key] = Math.abs(inferred) >= ADN_KNOWN ? clamp(inferred, -INFERRED_MAX, INFERRED_MAX) : 0;
  }
  return out;
}

/** Pour chaque axe du Palais, l'attraction qu'exerce l'ADN complété du lieu (W·a). Sert aussi au mode Rapide. */
export function relationPull(adn: PlaceAdn): Record<PalaisAxisKey, number> {
  const posture = postureAdn(adn);
  const a = ADN_AXIS_KEYS.map((key) => posture[key]);
  const out = {} as Record<PalaisAxisKey, number>;
  PALAIS_AXIS_KEYS.forEach((key, i) => {
    out[key] = (PALAIS_ADN_RELATIONS[i] ?? []).reduce((sum, w, j) => sum + w * (a[j] ?? 0), 0);
  });
  return out;
}

/** Un terme de D1 : la part d'un axe du Palais (ou d'un effet composé) dans la comparaison de goûts. */
export type TasteTermKey = PalaisAxisKey | "secret_nomade" | "table_exigeant" | "maquis_enthousiaste";
export interface TasteTerm { key: TasteTermKey; value: number }

/** Les termes de D1 en v2, dans l'ordre exact de leur somme (avant sigmoïde). */
export function tasteTermsV2(palais: UserPalais, adn: PlaceAdn, km: number, recent: number): TasteTerm[] {
  const pull = relationPull(adn);
  const terms: TasteTerm[] = PALAIS_AXIS_KEYS.map((key) => ({ key, value: palaisValue(palais, key) * pull[key] }));
  const n = palaisValue(palais, "axe_taniere_nomade");
  const e = palaisValue(palais, "axe_exigeant_enthousiaste");
  const s = palaisValue(palais, "axe_foule_secret");
  const m = palaisValue(palais, "axe_maquis_table");
  const posture = postureAdn(adn);
  const prive = pos(posture.axe_populaire_prive);
  const etabli = posture.axe_informel_etabli;
  const premium = pos(posture.axe_budget_premium);
  const lointain = Number.isFinite(km) ? clamp((km - 1) / 4, 0, 1) : 0;
  // Effets composés : ils n'existent que si chaque facteur est présent.
  terms.push({ key: "secret_nomade", value: INTERACTION * pos(s) * pos(n) * prive * lointain }); // l'adresse secrète qui vaut le trajet
  terms.push({ key: "table_exigeant", value: INTERACTION * pos(m) * neg(e) * premium * pos(etabli) }); // la grande table pour l'exigeant
  terms.push({ key: "maquis_enthousiaste", value: INTERACTION * neg(m) * pos(e) * neg(etabli) * recent }); // le maquis qui buzze pour l'enthousiaste
  return terms;
}

function tasteComponentV2(palais: UserPalais, adn: PlaceAdn, km: number, recent: number): number {
  // Même ordre d'addition que la somme d'origine : le score ne bouge pas d'un bit.
  let z = 0;
  for (const term of tasteTermsV2(palais, adn, km, recent)) z += term.value;
  return 1 / (1 + Math.exp(-D1_SLOPE * z));
}

function distanceComponentV2(km: number, nomade: number): number {
  // Le Nomade voit les distances plus courtes, la Tanière plus longues ; la courbe reste celle du PRD.
  const reach = clamp(1 + 0.5 * nomade, 0.6, 1.6);
  return distanceFromKm(km / reach);
}

function noteComponentV2(adn: PlaceAdn, exigeant: number, secret: number, mean: number): number {
  const note = Number.isFinite(adn.weighted_rating) ? adn.weighted_rating : 0;
  const votes = Number.isFinite(adn.sample_size) ? Math.max(0, adn.sample_size) : 0;
  // L'Exigeant ne croit pas une note sur deux votes ; l'amateur de secret la croit un peu plus.
  const prior = 3 * neg(exigeant) * (1 - 0.5 * pos(secret));
  if (votes === 0 || prior === 0) return clamp(note / 5, 0, 1);
  return clamp((prior * mean + votes * note) / (prior + votes) / 5, 0, 1);
}

function recencyComponentV2(lastSpawtAt: Date | null, now: Date, enthousiaste: number): number {
  if (!lastSpawtAt) return 0;
  const horizon = 90 * (1 - 0.5 * pos(enthousiaste));
  const days = (now.getTime() - lastSpawtAt.getTime()) / 86_400_000;
  return clamp(1 - days / horizon, 0, 1);
}

function noveltyComponentV2(placeId: string, ctx: MatchingContext, nomade: number): number {
  if (!ctx.visited_place_ids.has(placeId)) return 1;
  if (nomade < 0 && ctx.loved_place_ids?.has(placeId)) return 0.2 + 0.5 * neg(nomade);
  return 0.2 * (1 - 0.5 * pos(nomade));
}

function computeRawScoreV2(ctx: MatchingContext, candidate: PlaceWithSignals): number {
  const palais = ctx.spawter_palais;
  const n = palaisValue(palais, "axe_taniere_nomade");
  const e = palaisValue(palais, "axe_exigeant_enthousiaste");
  const s = palaisValue(palais, "axe_foule_secret");
  const km = haversineKm(ctx.spawter_lat, ctx.spawter_lng, candidate.place.location.lat, candidate.place.location.lng);
  const rec = recencyComponentV2(candidate.last_spawt_at, ctx.now, e);
  const base =
    WEIGHTS.cosine * tasteComponentV2(palais, candidate.adn, km, rec) +
    WEIGHTS.distance * distanceComponentV2(km, n) +
    WEIGHTS.note * noteComponentV2(candidate.adn, e, s, ctx.mean_rating ?? DEFAULT_MEAN_RATING) +
    WEIGHTS.recency * rec +
    WEIGHTS.novelty * noveltyComponentV2(candidate.place.id, ctx, n);
  const bonus = ctx.saved_place_ids.has(candidate.place.id) ? FAVORITE_BONUS : 0;
  return clamp(base + bonus, 0, 1);
}

// ── Détail du score (bêta, drapeau `beta-gout`) : « Pourquoi ce % pour toi ? » ──
// Les mêmes composantes que computeRawScore, exposées une à une. Ne change aucun score.

export interface ScoreComponents { taste: number; distance: number; note: number; recency: number; novelty: number }

export interface ScoreBreakdown {
  model: MatchingModel;
  km: number;
  /** Composantes réelles [0, 1] ; leur somme pondérée (+ bonus, bornée) est le score brut. */
  components: ScoreComponents;
  /** Les mêmes composantes pour un Palais neutre (0 partout) : ce que ton goût y change. */
  neutral: ScoreComponents;
  bonus: number;
  /** Ce qui a porté D1 : en v2, chaque terme avant sigmoïde ; en PRD, les produits appariés du cosinus. */
  tasteTerms: TasteTerm[];
  raw: number;
}

const NEUTRAL_AXES = {
  axe_racines_horizons: 0, axe_taniere_nomade: 0, axe_exigeant_enthousiaste: 0, axe_foule_secret: 0, axe_maquis_table: 0,
} as const;

/**
 * Le score décomposé, pour l'expliquer. `km` peut être fourni quand l'appelant l'a déjà
 * (carte d'accueil : `PlaceWithScore.distance_km`) ; sinon il est calculé comme dans le score.
 */
export function scoreBreakdown(ctx: MatchingContext, candidate: PlaceWithSignals, kmOverride?: number): ScoreBreakdown {
  const model: MatchingModel = ctx.model === "v2" ? "v2" : "prd";
  const km = kmOverride ?? haversineKm(ctx.spawter_lat, ctx.spawter_lng, candidate.place.location.lat, candidate.place.location.lng);
  const bonus = ctx.saved_place_ids.has(candidate.place.id) ? FAVORITE_BONUS : 0;
  let components: ScoreComponents;
  let neutral: ScoreComponents;
  let tasteTerms: TasteTerm[];
  if (model === "v2") {
    const palais = ctx.spawter_palais;
    const n = palaisValue(palais, "axe_taniere_nomade");
    const e = palaisValue(palais, "axe_exigeant_enthousiaste");
    const s = palaisValue(palais, "axe_foule_secret");
    const mean = ctx.mean_rating ?? DEFAULT_MEAN_RATING;
    const rec = recencyComponentV2(candidate.last_spawt_at, ctx.now, e);
    tasteTerms = tasteTermsV2(palais, candidate.adn, km, rec);
    components = {
      taste: tasteComponentV2(palais, candidate.adn, km, rec),
      distance: distanceComponentV2(km, n),
      note: noteComponentV2(candidate.adn, e, s, mean),
      recency: rec,
      novelty: noveltyComponentV2(candidate.place.id, ctx, n),
    };
    neutral = {
      taste: 0.5,
      distance: distanceComponentV2(km, 0),
      note: noteComponentV2(candidate.adn, 0, 0, mean),
      recency: recencyComponentV2(candidate.last_spawt_at, ctx.now, 0),
      novelty: noveltyComponentV2(candidate.place.id, ctx, 0),
    };
  } else {
    const p = ctx.spawter_palais;
    const a = candidate.adn;
    const u = [p.axe_racines_horizons, p.axe_taniere_nomade, p.axe_exigeant_enthousiaste, p.axe_foule_secret, p.axe_maquis_table];
    const v = [a.axe_local_international, a.axe_informel_etabli, a.axe_budget_premium, a.axe_populaire_prive, a.axe_decontracte_habille];
    tasteTerms = PALAIS_AXIS_KEYS.map((key, i) => ({ key, value: (u[i] ?? 0) * (v[i] ?? 0) }));
    components = {
      taste: cosineComponent(p, a),
      distance: distanceFromKm(km),
      note: noteComponent(a.weighted_rating),
      recency: recencyComponent(candidate.last_spawt_at, ctx.now),
      novelty: noveltyComponent(candidate.place.id, ctx.visited_place_ids),
    };
    // En PRD, le Palais ne touche que D1 : un Palais neutre donne le cosinus nul, soit 0,5.
    neutral = { ...components, taste: cosineComponent({ ...p, ...NEUTRAL_AXES }, a) };
  }
  const base =
    WEIGHTS.cosine * components.taste +
    WEIGHTS.distance * components.distance +
    WEIGHTS.note * components.note +
    WEIGHTS.recency * components.recency +
    WEIGHTS.novelty * components.novelty;
  return { model, km, components, neutral, bonus, tasteTerms, raw: clamp(base + bonus, 0, 1) };
}

/** Note moyenne par défaut (fiche ouverte seule, sans inventaire pour la calculer). */
const DEFAULT_MEAN_RATING = 3.5;

/** Moyenne des notes publiées de l'inventaire ; défaut si aucune. */
export function meanRating(candidates: readonly PlaceWithSignals[]): number {
  const rated = candidates.map((c) => c.adn.weighted_rating).filter((r) => Number.isFinite(r) && r > 0);
  return rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : DEFAULT_MEAN_RATING;
}

// ── Composantes individuelles ────────────────────────

function cosineComponent(palais: UserPalais, adn: PlaceAdn): number {
  const u = [
    palais.axe_racines_horizons,
    palais.axe_taniere_nomade,
    palais.axe_exigeant_enthousiaste,
    palais.axe_foule_secret,
    palais.axe_maquis_table,
  ];
  const v = [
    adn.axe_local_international,
    adn.axe_informel_etabli,
    adn.axe_budget_premium,
    adn.axe_populaire_prive,
    adn.axe_decontracte_habille,
  ];
  const sim = cosine(u, v);
  // Normaliser [-1, 1] → [0, 1]
  return (sim + 1) / 2;
}

function distanceComponent(
  lat1: number,
  lng1: number,
  lat2: number | null,
  lng2: number | null,
): number {
  return distanceFromKm(haversineKm(lat1, lng1, lat2, lng2));
}

/** Courbe de distance du PRD §20.6. */
function distanceFromKm(km: number): number {
  if (km <= 1) return 1;
  if (km <= 3) return 1 - (km - 1) * 0.15;
  if (km <= 5) return 0.7 - (km - 3) * 0.2;
  return Math.max(0, 0.3 - (km - 5) * 0.05);
}

function noteComponent(weightedRating: number): number {
  return clamp(weightedRating / 5, 0, 1);
}

function recencyComponent(lastSpawtAt: Date | null, now: Date): number {
  if (!lastSpawtAt) return 0;
  const days = (now.getTime() - lastSpawtAt.getTime()) / 86_400_000;
  return clamp(1 - days / 90, 0, 1);
}

function noveltyComponent(placeId: string, visited: Set<string>): number {
  return visited.has(placeId) ? 0.2 : 1;
}

// ── Helpers maths (exportés Story 3.3b — consommés par feed/search) ─

function cosine(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    const ai = a[i] ?? 0;
    const bi = b[i] ?? 0;
    dot += ai * bi;
    normA += ai * ai;
    normB += bi * bi;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

/**
 * Distance haversine en km entre 2 points (lat, lng).
 * Exporté Story 3.3b — partagé par feed/search/fiche lieu pour éviter le drift.
 */
export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number | null,
  lng2: number | null,
): number {
  if (lat2 === null || lng2 === null || !Number.isFinite(lat2) || !Number.isFinite(lng2)) return Number.POSITIVE_INFINITY;
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
