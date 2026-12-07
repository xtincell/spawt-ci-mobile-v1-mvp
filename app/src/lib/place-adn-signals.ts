// Story 4.7 — Mapping signaux avis → 5 axes ADN (PRD §6 + §20.5).
// **Différent** du mapping Palais Story 4.6 (axes différents !).

import type { ReviewTag } from "../types/spawt";

/** Les 5 axes ADN (PRD §6.1). */
export type AdnAxisKey =
  | "axe_local_international"
  | "axe_informel_etabli"
  | "axe_budget_premium"
  | "axe_populaire_prive"
  | "axe_decontracte_habille";

export interface AdnSignal {
  axis: AdnAxisKey;
  direction: 1 | -1;
  /** Poids absolu (0.01-0.05). PRD §20.5. */
  weight: number;
}

/** Mapping ReviewTag → signaux ADN. */
export const TAG_TO_ADN_SIGNALS: Record<ReviewTag, readonly AdnSignal[]> = {
  copieux: [
    { axis: "axe_informel_etabli", direction: -1, weight: 0.03 },
    { axis: "axe_budget_premium", direction: -1, weight: 0.02 },
  ],
  rapide: [
    { axis: "axe_informel_etabli", direction: -1, weight: 0.03 },
    { axis: "axe_decontracte_habille", direction: -1, weight: 0.02 },
  ],
  ambiance_top: [
    { axis: "axe_populaire_prive", direction: -1, weight: 0.03 },
    { axis: "axe_decontracte_habille", direction: 1, weight: 0.02 },
  ],
  cher: [
    { axis: "axe_budget_premium", direction: 1, weight: 0.04 },
    { axis: "axe_informel_etabli", direction: 1, weight: 0.02 },
  ],
  a_refaire: [
    { axis: "axe_populaire_prive", direction: -1, weight: 0.02 },
  ],
};

/**
 * La note ne déplace aucun axe d'ADN (07/12/2026). Elle poussait `axe_decontracte_habille` comme
 * « proxy de qualité ressentie » : un lieu bien noté paraissait chic. La qualité vit dans la note
 * pondérée par stade (PRD §8.2) ; l'ADN décrit une posture, pas une qualité. Même règle côté serveur
 * (migration 0100). Gardée pour la compatibilité des appels.
 */
export function noteToAdnSignals(
  _note: 1 | 2 | 3 | 4 | 5,
): readonly AdnSignal[] {
  return [];
}

export const TOTAL_ADN_SIGNAL_MAPPINGS =
  Object.values(TAG_TO_ADN_SIGNALS).reduce((sum, arr) => sum + arr.length, 0);
