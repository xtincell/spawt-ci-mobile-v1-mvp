// « Pourquoi ce % pour toi ? » (bêta, drapeau `beta-gout` ; plan, item 10 « Match Palais explicable »).
//
// Fonction pure : à partir des contributions réelles du score (`scoreBreakdown`, mêmes composantes
// que `computeRawScore`), elle choisit les deux plus fortes raisons et les dit en mots du produit,
// par exemple « Adresse confidentielle à 18 min, ton côté Nomade ».
//
// Ce que vaut une raison, en points de score brut (0 à 1) :
//   poids × (composante − min(repère ; composante d'un Palais neutre)).
// Le repère est la valeur ordinaire d'un lieu sur ce critère : 0,5 pour le goût (Palais neutre),
// le trajet et la fraîcheur ; la moyenne de la ville pour la note ; « jamais fait » pour la nouveauté
// (presque tous les lieux le sont : ce n'est pas une raison, sauf pour la Tanière qui revient là où
// elle a aimé). Quand le lieu est sous le repère (un lieu loin), ne compte que ce que TON Palais lui
// a rendu (le Nomade voit les trajets plus courts). Le favori compte pour son bonus. Seules les
// raisons positives sont dites : sans signal, pas de phrase (« ne pas inventer d'explication si le
// signal manque »). « ton côté X » vient de la plus forte raison où ton Palais a réellement pesé.

import { WEIGHTS, displayedScore, scoreBreakdown, type MatchingContext, type PlaceWithSignals, type ScoreBreakdown, type TasteTerm } from "./matching";
import { travelEstimate, type TravelEstimate } from "./travel-estimate";

export type WhyTrait = "racines" | "horizons" | "taniere" | "nomade" | "exigeant" | "enthousiaste" | "foule" | "secret" | "maquis" | "table";
export type TasteFact = "ailleurs" | "ici" | "confidentiel" | "connu" | "table" | "maquis" | "grande_table" | "maquis_buzz";
export type WhyDimension = "taste" | "distance" | "note" | "novelty" | "recency" | "bonus";

export type WhyFact =
  | { kind: "gout"; fact: TasteFact }
  | { kind: "trajet"; travel: Extract<TravelEstimate, { mode: "walk" | "drive" }> }
  | { kind: "note"; rating: number }
  | { kind: "aime" }
  | { kind: "recent" }
  | { kind: "envie" };

export interface WhyReason {
  dimension: WhyDimension;
  /** Points de score brut apportés (voir l'en-tête). */
  points: number;
  fact: WhyFact;
  traits: WhyTrait[];
}

export interface WhyRow {
  key: "note" | "trajet" | "gout" | "nouveaute" | "fraicheur" | "envie";
  /** Poids du critère dans le score, en % (PRD §8.1) ; le favori est un bonus de 5 points. */
  weight: number;
  answer: { key: string; params?: Record<string, string | number> };
}

export interface MatchExplanation {
  breakdown: ScoreBreakdown;
  /** Le % affiché, 50 à 99 (PRD §8.3). */
  score: number;
  /** Toutes les raisons positives, de la plus forte à la plus faible. */
  reasons: WhyReason[];
  /** Les deux plus fortes. */
  top: WhyReason[];
  rows: WhyRow[];
}

/** En dessous, une raison ou un trait ne pèse rien de lisible (un demi-point de %). */
const MIN_POINTS = 0.005;
const ORDER: readonly WhyDimension[] = ["taste", "distance", "note", "novelty", "recency", "bonus"];

/** Ce qu'un terme de D1 dit du lieu, et de quel côté de ton Palais il parle. */
export function tasteFact(term: TasteTerm, palais: Record<string, number>): { fact: TasteFact; traits: WhyTrait[] } | null {
  const side = (key: string) => Math.sign(palais[key] ?? 0);
  switch (term.key) {
    case "axe_racines_horizons":
      return side(term.key) > 0 ? { fact: "ailleurs", traits: ["horizons"] } : side(term.key) < 0 ? { fact: "ici", traits: ["racines"] } : null;
    case "axe_foule_secret":
      return side(term.key) > 0 ? { fact: "confidentiel", traits: ["secret"] } : side(term.key) < 0 ? { fact: "connu", traits: ["foule"] } : null;
    case "axe_maquis_table":
      return side(term.key) > 0 ? { fact: "table", traits: ["table"] } : side(term.key) < 0 ? { fact: "maquis", traits: ["maquis"] } : null;
    case "secret_nomade":
      return { fact: "confidentiel", traits: ["nomade"] };
    case "table_exigeant":
      return { fact: "grande_table", traits: ["exigeant"] };
    case "maquis_enthousiaste":
      return { fact: "maquis_buzz", traits: ["enthousiaste"] };
    default:
      // Tanière/Nomade et Exigeant/Enthousiaste ne décrivent pas un lieu : aucun mot à dire ici.
      return null;
  }
}

/** Le terme de goût le plus fort qu'on sait dire en mots ; `null` si aucun ne pousse le lieu. */
export function dominantTaste(terms: readonly TasteTerm[], palais: Record<string, number>): { fact: TasteFact; traits: WhyTrait[] } | null {
  let best: { value: number; said: { fact: TasteFact; traits: WhyTrait[] } } | null = null;
  for (const term of terms) {
    if (!(term.value > 0)) continue;
    const said = tasteFact(term, palais);
    if (!said) continue;
    if (!best || term.value > best.value) best = { value: term.value, said };
  }
  return best?.said ?? null;
}

const lift = (weight: number, value: number, neutral: number, reference = 0.5) => weight * (value - Math.min(reference, neutral));
/** Moyenne de la ville par défaut, la même que le score (fiche ouverte seule). */
const DEFAULT_MEAN = 3.5;
const daysBetween = (from: Date | null, now: Date) =>
  from ? Math.max(0, Math.floor((now.getTime() - from.getTime()) / 86_400_000)) : null;

export interface ExplainInput {
  ctx: MatchingContext;
  candidate: PlaceWithSignals;
  /** Le trajet n'est dit qu'avec une vraie position GPS (sinon le score part du centre de la ville). */
  hasGps: boolean;
  /** La note de la Bande telle qu'affichée (avis réels) : sans note, rien n'est dit sur elle. */
  bande: { rating: number | null; count: number };
  /** Distance déjà connue de l'appelant (carte d'accueil). */
  km?: number;
}

export function explainMatch({ ctx, candidate, hasGps, bande, km }: ExplainInput): MatchExplanation {
  const breakdown = scoreBreakdown(ctx, candidate, km);
  const { components: c, neutral: n } = breakdown;
  const palais = ctx.spawter_palais as unknown as Record<string, number>;
  const reasons: WhyReason[] = [];
  const add = (reason: WhyReason) => { if (reason.points >= MIN_POINTS) reasons.push(reason); };

  const taste = dominantTaste(breakdown.tasteTerms, palais);
  if (taste) add({ dimension: "taste", points: lift(WEIGHTS.cosine, c.taste, n.taste), fact: { kind: "gout", fact: taste.fact }, traits: taste.traits });

  const travel = hasGps ? travelEstimate(breakdown.km) : null;
  if (travel && travel.mode !== "direct") {
    const palaisLift = WEIGHTS.distance * (c.distance - n.distance);
    add({ dimension: "distance", points: lift(WEIGHTS.distance, c.distance, n.distance), fact: { kind: "trajet", travel },
      traits: palaisLift >= MIN_POINTS ? ["nomade"] : [] });
  }

  if (bande.rating !== null && bande.count > 0) {
    const mean = (ctx.mean_rating ?? DEFAULT_MEAN) / 5;
    add({ dimension: "note", points: lift(WEIGHTS.note, c.note, n.note, mean), fact: { kind: "note", rating: bande.rating }, traits: [] });
  }

  const visited = ctx.visited_place_ids.has(candidate.place.id);
  if (visited && WEIGHTS.novelty * (c.novelty - n.novelty) >= MIN_POINTS) {
    // La Tanière revient volontiers là où elle a aimé : c'est ton Palais qui remonte ce lieu.
    add({ dimension: "novelty", points: WEIGHTS.novelty * (c.novelty - n.novelty), fact: { kind: "aime" }, traits: ["taniere"] });
  }

  add({ dimension: "recency", points: lift(WEIGHTS.recency, c.recency, n.recency), fact: { kind: "recent" }, traits: [] });
  if (breakdown.bonus > 0) add({ dimension: "bonus", points: breakdown.bonus, fact: { kind: "envie" }, traits: [] });

  reasons.sort((a, b) => b.points - a.points || ORDER.indexOf(a.dimension) - ORDER.indexOf(b.dimension));

  const lastDays = daysBetween(candidate.last_spawt_at, ctx.now);
  const fullTravel = hasGps ? travelEstimate(breakdown.km) : null;
  const rows: WhyRow[] = [
    { key: "note", weight: Math.round(WEIGHTS.note * 100), answer: bande.rating !== null && bande.count > 0
      ? { key: "betaGout.why.row.note", params: { note: formatNote(bande.rating), count: bande.count } }
      : { key: "betaGout.why.row.note_none" } },
    { key: "trajet", weight: Math.round(WEIGHTS.distance * 100), answer: !fullTravel
      ? { key: "betaGout.why.row.trajet_sans" }
      : fullTravel.mode === "direct"
        ? { key: "betaGout.why.row.trajet_loin", params: { km: fullTravel.km } }
        : { key: fullTravel.mode === "walk" ? "betaGout.why.row.trajet_pied" : "betaGout.why.row.trajet_voiture", params: { minutes: fullTravel.minutes } } },
    { key: "gout", weight: Math.round(WEIGHTS.cosine * 100), answer: taste
      ? { key: `betaGout.why.row.gout_${taste.fact}` }
      : { key: "betaGout.why.row.gout_none" } },
    { key: "nouveaute", weight: Math.round(WEIGHTS.novelty * 100), answer: { key: visited ? "betaGout.why.row.deja" : "betaGout.why.row.jamais" } },
    { key: "fraicheur", weight: Math.round(WEIGHTS.recency * 100), answer: lastDays === null
      ? { key: "betaGout.why.row.recent_aucun" }
      : lastDays === 0 ? { key: "betaGout.why.row.recent_aujourdhui" }
        : { key: "betaGout.why.row.recent_jours", params: { count: lastDays } } },
  ];
  if (breakdown.bonus > 0) rows.push({ key: "envie", weight: Math.round(breakdown.bonus * 100), answer: { key: "betaGout.why.row.envie" } });

  return { breakdown, score: displayedScore(breakdown.raw), reasons, top: reasons.slice(0, 2), rows };
}

/** « 3,7 » : une décimale, virgule française (Hermes ne formate pas toujours fr-FR). */
export const formatNote = (value: number) => String(Math.round(value * 10) / 10).replace(".", ",");

type Translate = (key: string, params?: Record<string, string | number>) => string;

function factWords(fact: WhyFact, t: Translate): string {
  switch (fact.kind) {
    case "gout": return t(`betaGout.why.fact.${fact.fact}`);
    case "trajet": return t(fact.travel.mode === "walk" ? "betaGout.why.fact.trajet_pied" : "betaGout.why.fact.trajet_voiture", { minutes: fact.travel.minutes });
    case "note": return t("betaGout.why.fact.note", { note: formatNote(fact.rating) });
    default: return t(`betaGout.why.fact.${fact.kind}`);
  }
}

/**
 * La phrase « pourquoi », des deux plus fortes raisons : le goût d'abord, puis le reste ; un trajet
 * qui suit un goût s'y accroche sans virgule (« Adresse confidentielle à 18 min »). `null` sans raison.
 */
export function whyPhrase(top: readonly WhyReason[], t: Translate): string | null {
  if (top.length === 0) return null;
  const ordered = [...top].sort((a, b) => (a.dimension === "taste" ? -1 : 0) - (b.dimension === "taste" ? -1 : 0));
  const words = ordered.map((reason) => factWords(reason.fact, t));
  const glued = ordered.length === 2 && ordered[0]!.dimension === "taste" && ordered[1]!.dimension === "distance";
  const facts = words.join(glued ? " " : ", ");
  // Un seul côté : celui de la plus forte raison où ton Palais a pesé.
  const trait = top.find((reason) => reason.traits.length > 0)?.traits[0];
  const phrase = trait ? t("betaGout.why.phrase_trait", { facts, trait: t(`betaGout.why.trait.${trait}`) }) : facts;
  return phrase.charAt(0).toUpperCase() + phrase.slice(1);
}
