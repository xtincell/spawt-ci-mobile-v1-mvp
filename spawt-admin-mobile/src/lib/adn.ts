// Repris tel quel de l'admin web (spawt-admin/src/pages/adn/logic.ts, commit 512d329) : mêmes questions,
// mêmes valeurs, même pré-remplissage. Ne pas diverger sans changer aussi la page web.

// ADN en série — logique pure (plan « modèle v2 » validé par Alexandre le 07/12/2026, phase 4).
// Les cinq axes de l'ADN d'un lieu sont des postures (ses précisions du 07/12) :
//   - Informel ↔ Établi : l'informel sert le tout-venant, sans regarder qui vient, et ne peut se
//     prévaloir ni d'un gros trafic ni d'ancienneté ; l'établi peut se vanter de l'un ou l'autre ;
//   - Budget ↔ Premium : un panier moyen bas assumé, ou un positionnement élitiste (budget élevé,
//     décorum, parfois un code vestimentaire).
// Une réponse franche vaut ±0,6, « plutôt » ±0,3, « je ne sais pas » 0 : un axe à 0 reste inconnu et
// l'ADN dérivé des faits (migration 0100 : cuisine, panier, trafic, ancienneté) s'applique.

export type AdnAxis =
  | "axe_local_international"
  | "axe_informel_etabli"
  | "axe_budget_premium"
  | "axe_decontracte_habille"
  | "axe_populaire_prive";

export interface PostureQuestion {
  axis: AdnAxis;
  question: string;
  /** Pôle négatif (−) puis pôle positif (+). */
  left: string;
  right: string;
}

export const POSTURE_QUESTIONS: readonly PostureQuestion[] = [
  { axis: "axe_local_international", question: "Sa cuisine", left: "D’ici", right: "D’ailleurs" },
  { axis: "axe_informel_etabli", question: "Sa place", left: "Tout-venant", right: "Établi (trafic ou ancienneté)" },
  { axis: "axe_budget_premium", question: "Son panier moyen", left: "Bas, assumé", right: "Élitiste, budget élevé" },
  { axis: "axe_decontracte_habille", question: "Son cadre", left: "Relax", right: "Décorum, code vestimentaire" },
  { axis: "axe_populaire_prive", question: "Sa notoriété", left: "Connu de tous", right: "Adresse cachée" },
];

export const ANSWER_VALUES = [-0.6, -0.3, 0, 0.3, 0.6] as const;
export type AnswerValue = (typeof ANSWER_VALUES)[number];

/** Libellé de chaque bouton : un libellé par action, jamais deux « Plutôt » identiques. */
export function answerLabel(q: PostureQuestion, value: AnswerValue): string {
  if (value === 0) return "Je ne sais pas";
  const pole = value < 0 ? q.left : q.right;
  return Math.abs(value) === 0.6 ? pole : `Plutôt ${pole.charAt(0).toLowerCase()}${pole.slice(1)}`;
}

/** Même classement que la migration 0100 et l'app (palais-signals). */
const LOCAL = new Set(["ivoirienne", "ouest_africaine", "africaine", "grillades", "maquis"]);
const NEUTRAL = new Set(["fusion", "cafe", "patisserie", "autre", "vegetarienne", "fruits_de_mer"]);

export interface PlaceToQualify {
  id: string;
  name: string;
  neighborhood: string | null;
  cuisine: string[] | null;
  price_tier: number | null;
  avg_ticket_xof: number | null;
  cover_photo_url: string | null;
  adn_updated_at: string;
  base: Record<AdnAxis, number>;
}

export type Answers = Record<AdnAxis, AnswerValue>;

export const emptyAnswers = (): Answers => ({
  axe_local_international: 0, axe_informel_etabli: 0, axe_budget_premium: 0, axe_decontracte_habille: 0, axe_populaire_prive: 0,
});

/** Tier de budget aux seuils de l'app : 10 000 / 15 000 / 25 000 F par personne. */
export function budgetTier(place: Pick<PlaceToQualify, "price_tier" | "avg_ticket_xof">): 1 | 2 | 3 | 4 | null {
  if (place.price_tier && place.price_tier >= 1 && place.price_tier <= 4) return place.price_tier as 1 | 2 | 3 | 4;
  const t = place.avg_ticket_xof;
  if (!t || t < 1) return null;
  return t < 10_000 ? 1 : t < 15_000 ? 2 : t < 25_000 ? 3 : 4;
}

/** Pré-coche ce que les faits disent déjà ; le reste attend l'équipe. */
export function prefill(place: PlaceToQualify): Answers {
  const answers = emptyAnswers();
  const cuisine = (place.cuisine ?? []).filter((c) => !NEUTRAL.has(c));
  const local = cuisine.some((c) => LOCAL.has(c));
  const world = cuisine.some((c) => !LOCAL.has(c));
  if (local && !world) answers.axe_local_international = -0.6;
  if (world && !local) answers.axe_local_international = 0.6;
  const tier = budgetTier(place);
  if (tier) answers.axe_budget_premium = ({ 1: -0.6, 2: -0.3, 3: 0.3, 4: 0.6 } as const)[tier];
  return answers;
}

/** Un lieu attend l'équipe tant qu'aucun axe n'a été saisi. */
export const needsQualification = (place: PlaceToQualify) =>
  Object.values(place.base).every((v) => !v);

/** Ce qui part au RPC `set_place_editorial_adn` : les cinq axes, toujours. */
export const toAxes = (answers: Answers): Record<AdnAxis, number> => ({ ...answers });
