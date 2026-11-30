import { travelEstimate } from "../travel-estimate";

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
