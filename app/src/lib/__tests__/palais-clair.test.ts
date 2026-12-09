// Ton Palais en clair et sa jauge de netteté (bêta, `beta-gout` et `beta-jauge`).

import { axisReading, palaisNettete, sliderPosition, spotsForConfidence } from "../palais-clair";
import { computeConfidence } from "../palais-engine";

describe("lecture d'un axe", () => {
  it("dit « Entre les deux », « Plutôt » puis le pôle franc", () => {
    expect(axisReading(0.05)).toEqual({ pole: null, strength: "entre" });
    expect(axisReading(-0.3)).toEqual({ pole: "neg", strength: "plutot" });
    expect(axisReading(0.5)).toEqual({ pole: "pos", strength: "franc" });
    expect(axisReading(Number.NaN)).toEqual({ pole: null, strength: "entre" });
  });
  it("pose le curseur entre les deux pôles", () => {
    expect(sliderPosition(-1)).toBe(0);
    expect(sliderPosition(0)).toBe(0.5);
    expect(sliderPosition(0.4)).toBeCloseTo(0.7);
    expect(sliderPosition(3)).toBe(1);
  });
});

describe("netteté", () => {
  it("trouve le nombre de lieux qui fait passer le seuil du %", () => {
    const n = spotsForConfidence(0.3);
    expect(computeConfidence(n)).toBeGreaterThanOrEqual(0.3);
    expect(computeConfidence(n - 1)).toBeLessThan(0.3);
    expect(n).toBe(9);
  });
  it("sous 0,3 : pas de %, et un seul objectif, le nombre de lieux avant qu'il apparaisse", () => {
    const j = palaisNettete({ confidence: computeConfidence(4), uniqueSpots: 4, stade: "touriste" });
    expect(j).toMatchObject({ percent: 17, scoreVisible: false, thresholdPercent: 30, objective: { kind: "score", remaining: 5 } });
  });
  it("au-dessus : le prochain stade et la netteté qu'il donne", () => {
    const j = palaisNettete({ confidence: computeConfidence(9), uniqueSpots: 9, stade: "touriste" });
    expect(j.scoreVisible).toBe(true);
    expect(j.objective).toEqual({ kind: "stade", remaining: 2, next: "explorateur", percent: Math.round(computeConfidence(11) * 100) });
  });
  it("au stade Guide : plus de palier", () => {
    expect(palaisNettete({ confidence: 0.72, uniqueSpots: 52, stade: "guide" }).objective).toEqual({ kind: "max" });
  });
  it("garde une confiance déjà acquise plus haute que celle des lieux (héritage)", () => {
    const j = palaisNettete({ confidence: 0.5, uniqueSpots: 2, stade: "touriste" });
    expect(j.objective).toMatchObject({ kind: "stade", next: "explorateur", remaining: 9, percent: 50 });
  });
});
