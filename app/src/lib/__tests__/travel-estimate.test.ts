import { travelEstimate } from "../travel-estimate";
import { NBSP, getPlaceBudgetParts } from "../format-price";

describe("travelEstimate", () => {
  it("donne la marche tant qu'elle reste sous le quart d'heure, la voiture ensuite", () => {
    // 0,72 km × 1,25 à 4,5 km/h = 12 min à pied.
    expect(travelEstimate(0.72)).toEqual({ mode: "walk", minutes: 12 });
    // 6 km × 1,25 à 25 km/h = 18 min en voiture (100 min à pied).
    expect(travelEstimate(6)).toEqual({ mode: "drive", minutes: 18 });
    expect(travelEstimate(0)).toEqual({ mode: "walk", minutes: 1 });
  });

  it("ne chiffre aucune durée au-delà de 50 km ni sans distance", () => {
    expect(travelEstimate(320.4)).toEqual({ mode: "direct", km: 320 });
    expect(travelEstimate(Number.NaN)).toBeNull();
    expect(travelEstimate(-1)).toBeNull();
  });
});

describe("getPlaceBudgetParts", () => {
  const t = ((key: string, options?: { min?: string }) => (options?.min ? `${key}:${options.min}` : key)) as never;

  it("sépare la mention et le montant, tranche par tranche", () => {
    expect(getPlaceBudgetParts({ tier: 1, avg_ticket_xof: 6500 }, t)).toEqual({ qualifier: "place.budget_parts_under", amount: `10${NBSP}000` });
    expect(getPlaceBudgetParts({ tier: 2, avg_ticket_xof: 12000 }, t)).toEqual({ qualifier: `place.budget_parts_between:10${NBSP}000`, amount: `15${NBSP}000` });
    expect(getPlaceBudgetParts({ tier: 3, menu_estimate_xof: 22000 }, t)).toEqual({ qualifier: "place.budget_parts_from", amount: `15${NBSP}000` });
  });

  it("ne déduit aucun prix d'une tranche déclarée sans montant", () => {
    expect(getPlaceBudgetParts({ tier: 2 }, t)).toBeNull();
    expect(getPlaceBudgetParts({ tier: null }, t)).toBeNull();
  });
});
