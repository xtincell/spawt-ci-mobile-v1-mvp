import type { TFunction } from "i18next";
import type { PriceRange } from "../types/place";

/** Espace insécable (U+00A0) — séparateur de milliers fr-FR. */
export const NBSP = " ";

export const PLACE_BUDGET_TIERS = [1, 2, 3, 4] as const;
export type PlaceBudgetTier = typeof PLACE_BUDGET_TIERS[number];
export const MID_BUDGET_START = 10_000;
const HIGH_BUDGET_START = 15_000;
/** La liasse, « Budget de suspendu » : 25 000 F CFA et plus par personne (décisions d'Alexandre, 02 et 05/12/2026). */
const LIASSE_BUDGET_START = 25_000;

/** Un repas par personne, hors boissons. Un plat à la carte ne classe jamais le lieu. */
export function getPlaceBudgetTier(price: PriceRange): PlaceBudgetTier | null {
  const verified = price.avg_ticket_xof;
  const ticket = typeof verified === "number" && Number.isFinite(verified) && verified >= 1
    ? verified : price.menu_estimate_xof;
  if (typeof ticket !== "number" || !Number.isFinite(ticket) || Math.round(ticket) <= 0) return null;
  if (ticket < MID_BUDGET_START) return 1;
  if (ticket < HIGH_BUDGET_START) return 2;
  return ticket < LIASSE_BUDGET_START ? 3 : 4;
}

/**
 * Le budget se dit en billets, plus en montants (30/11/2026) : un billet, deux billets,
 * trois billets, et la liasse pour le quatrième niveau (base ouverte au niveau 4 le 03/12/2026).
 */
export type BudgetLevel = PlaceBudgetTier;

/** « Petit budget », « Budget moyen », « Gros budget » (et « Budget de suspendu » pour la liasse). */
export function budgetLevelName(level: BudgetLevel, t: TFunction): string {
  return t(`place.budget_tier_${level}`);
}

export function getBudgetTierLabel(tier: PlaceBudgetTier | null, t: TFunction, monetary = true): string {
  if (tier === null) return t("place.price_unknown");
  if (!monetary) return "₣".repeat(tier);
  return budgetLevelName(tier, t);
}

export function getPlaceBudgetLabel(price: PriceRange, t: TFunction, monetary = true): string {
  const measured = monetary ? getPlaceBudgetTier(price) : null;
  return measured === null ? t("place.budget_contribute") : getBudgetTierLabel(measured, t);
}

/**
 * Formate un montant XOF en string groupée par milliers (« 8 000 »).
 *
 * Retourne `null` si le montant est absent, invalide ou non strictement
 * positif — le caller affiche alors le fallback (symboles ₣ du price tier).
 * Les décimales éventuelles sont arrondies à l'unité (le F CFA ne se
 * subdivise pas à l'affichage).
 */
export function formatXofAmount(
  amount: number | null | undefined,
): string | null {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return null;
  const rounded = Math.round(amount);
  if (rounded <= 0) return null;
  return String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
}
