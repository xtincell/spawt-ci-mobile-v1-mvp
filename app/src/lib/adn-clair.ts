// L'ADN du lieu en clair (bêta, drapeau `beta-gout`) : les cinq postures dès qu'elles sont
// connues, chacune avec sa source. Fonction pure.
//
// Source d'un axe connu (|valeur| ≥ 0,1, le seuil du score) :
//   1. « d'après N avis » : l'ADN de la communauté, qui garde la porte des 5 avis du cahier
//      (§4, FR-026) — 5 avis RÉELS au moins (`total_reviews`) et ADN révélé par le serveur ;
//   2. « vu par l'équipe » : la saisie éditoriale (`base_axe_*` ≠ 0) ;
//   3. la base dérivée du modèle v2 (migration 0100) : « d'après sa cuisine » (Local/International),
//      « d'après son prix » (Budget/Premium), « d'après son trafic » (Populaire/Privé, Informel/Établi).
//      Décontracté/Habillé ne se déduit pas : sans saisie de l'équipe ni porte franchie, il reste
//      à dire (« À toi de le dire »), même si quelques étiquettes d'avis l'ont effleuré.

import { axisReading, type AxisReading } from "./palais-clair";
import { ADN_AXES, type AdnAxis, type PlaceAdn } from "../types/place";

/** La porte des avis de la communauté (cahier §4, FR-026). */
export const COMMUNITY_REVIEWS = 5;

export type AdnSource =
  | { kind: "avis"; count: number }
  | { kind: "equipe" }
  | { kind: "cuisine" }
  | { kind: "prix" }
  | { kind: "trafic" };

export interface AdnPosture extends AxisReading {
  axis: AdnAxis;
  value: number;
  /** `null` : axe inconnu, une invitation (« À toi de le dire »). */
  source: AdnSource | null;
}

const DERIVED: Partial<Record<AdnAxis, AdnSource>> = {
  local_international: { kind: "cuisine" },
  budget_premium: { kind: "prix" },
  populaire_prive: { kind: "trafic" },
  informel_etabli: { kind: "trafic" },
};

export function adnPostures(adn: PlaceAdn): AdnPosture[] {
  const real = Number.isInteger(adn.total_reviews) ? adn.total_reviews : 0;
  const community = adn.adn_revealed && real >= COMMUNITY_REVIEWS;
  return ADN_AXES.map((axis) => {
    const raw = adn[`axe_${axis}`];
    const value = Number.isFinite(raw) ? Math.max(-1, Math.min(1, raw)) : 0;
    const reading = axisReading(value);
    if (reading.pole === null) return { axis, value, ...reading, source: null };
    const base = adn[`base_axe_${axis}`];
    const source: AdnSource | null = community ? { kind: "avis", count: real }
      : typeof base === "number" && Number.isFinite(base) && base !== 0 ? { kind: "equipe" }
        : DERIVED[axis] ?? null;
    return source ? { axis, value, ...reading, source } : { axis, value, pole: null, strength: "entre", source: null };
  });
}
