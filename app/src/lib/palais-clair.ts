// Ton Palais en clair (bêta, drapeaux `beta-gout` et `beta-jauge`) : lecture des cinq axes et
// jauge de netteté. Fonctions pures, sans I/O.
//
// Lecture d'un axe (maquette bêta 1, `lecture()`) : |v| < 0,1 → « Entre les deux » ;
// |v| ≥ 0,5 → le pôle franc ; sinon « Plutôt » + le pôle.
//
// Netteté = la confiance déjà calculée du Palais (`confidence_score`, PRD §5.6). Dans le moteur
// actuel, elle ne monte qu'avec les lieux spawtés (visite vérifiée, `computeConfidence`) : un avis
// ou un swipe affine les axes sans la changer, un favori ne touche pas le Palais. La jauge le dit
// tel quel, et donne un seul objectif proche à la fois, lié aux stades. Rien ne bloque sous le seuil.

import { computeConfidence } from "./palais-engine";
import { PALAIS_AXES, type PalaisAxis, type UserPalais } from "../types/palais";
import { STADES, type Stade } from "../types/stade";

export const AXIS_KNOWN = 0.1;
export const AXIS_FRANK = 0.5;
/** Seuil du % sur la fiche (PRD §8.3, `palaisConfident`). */
export const SCORE_CONFIDENCE = 0.3;
/** Premier lieu de chaque stade (getStade, PRD §5.2). */
export const STADE_FIRST_SPOT: Record<Stade, number> = { touriste: 0, explorateur: 11, detective: 21, djidji: 31, guide: 51 };

export type AxisPole = "neg" | "pos";
export interface AxisReading {
  pole: AxisPole | null;
  /** « franc » = le pôle seul ; « plutot » = « Plutôt » + pôle ; « entre » = « Entre les deux ». */
  strength: "franc" | "plutot" | "entre";
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function axisReading(value: number): AxisReading {
  const v = Number.isFinite(value) ? value : 0;
  if (Math.abs(v) < AXIS_KNOWN) return { pole: null, strength: "entre" };
  return { pole: v > 0 ? "pos" : "neg", strength: Math.abs(v) >= AXIS_FRANK ? "franc" : "plutot" };
}

/** Position du curseur sur la piste, de 0 (pôle de gauche) à 1 (pôle de droite). */
export function sliderPosition(value: number): number {
  return (clamp(Number.isFinite(value) ? value : 0, -1, 1) + 1) / 2;
}

export function palaisAxisValue(palais: Pick<UserPalais, `axe_${PalaisAxis}`>, axis: PalaisAxis): number {
  const value = palais[`axe_${axis}`];
  return Number.isFinite(value) ? clamp(value, -1, 1) : 0;
}

export const PALAIS_AXIS_ORDER: readonly PalaisAxis[] = PALAIS_AXES;

/** Le plus petit nombre de lieux spawtés qui donne au moins cette confiance (formule du moteur). */
export function spotsForConfidence(target: number): number {
  if (target <= 0) return 0;
  if (target >= 1) return Number.POSITIVE_INFINITY;
  let n = 0;
  while (computeConfidence(n) < target && n < 10_000) n += 1;
  return n;
}

export type NetteteObjective =
  | { kind: "score"; remaining: number }
  | { kind: "stade"; remaining: number; next: Stade; percent: number }
  | { kind: "max" };

export interface Nettete {
  /** « Net à 34 % ». */
  percent: number;
  /** Le % pour toi s'affiche sur les fiches (confiance ≥ 0,3). */
  scoreVisible: boolean;
  /** Position du seuil du % sur la jauge, en %. */
  thresholdPercent: number;
  objective: NetteteObjective;
}

const toPercent = (confidence: number) => Math.round(clamp(Number.isFinite(confidence) ? confidence : 0, 0, 1) * 100);

/**
 * La jauge : la confiance en %, et UN objectif proche.
 * Sous le seuil : combien de lieux avant que le % pour toi n'apparaisse. Au-dessus : le prochain
 * stade et la netteté qu'il donne. Au stade Guide : plus de palier, chaque lieu affine encore.
 */
export function palaisNettete({ confidence, uniqueSpots, stade }: { confidence: number; uniqueSpots: number; stade: Stade }): Nettete {
  const percent = toPercent(confidence);
  const spots = Math.max(0, Number.isFinite(uniqueSpots) ? Math.floor(uniqueSpots) : 0);
  const scoreVisible = confidence >= SCORE_CONFIDENCE;
  const thresholdPercent = Math.round(SCORE_CONFIDENCE * 100);
  if (!scoreVisible) {
    return { percent, scoreVisible, thresholdPercent,
      objective: { kind: "score", remaining: Math.max(1, spotsForConfidence(SCORE_CONFIDENCE) - spots) } };
  }
  const index = STADES.indexOf(stade);
  const next = index >= 0 ? STADES[index + 1] : undefined;
  if (!next) return { percent, scoreVisible, thresholdPercent, objective: { kind: "max" } };
  const first = STADE_FIRST_SPOT[next];
  return {
    percent, scoreVisible, thresholdPercent,
    objective: { kind: "stade", remaining: Math.max(1, first - spots), next,
      percent: Math.max(percent, toPercent(computeConfidence(first))) },
  };
}
