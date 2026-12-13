// Repris de l'admin web (pages/adn/logic.test.ts) : la logique de l'app doit rester identique.

import { POSTURE_QUESTIONS, answerLabel, budgetTier, needsQualification, prefill, type PlaceToQualify } from "../src/lib/adn";

const place = (o: Partial<PlaceToQualify> = {}): PlaceToQualify => ({
  id: "p", name: "Lieu", neighborhood: null, cuisine: [], price_tier: null, avg_ticket_xof: null, cover_photo_url: null,
  adn_updated_at: "2026-12-07T00:00:00Z",
  base: { axe_local_international: 0, axe_informel_etabli: 0, axe_budget_premium: 0, axe_decontracte_habille: 0, axe_populaire_prive: 0 },
  ...o,
});

describe("ADN en série — logique", () => {
  it("pré-coche la cuisine d'ici ou d'ailleurs, laisse le mélange et le neutre inconnus", () => {
    expect(prefill(place({ cuisine: ["ivoirienne"] })).axe_local_international).toBe(-0.6);
    expect(prefill(place({ cuisine: ["maquis"] })).axe_local_international).toBe(-0.6);
    expect(prefill(place({ cuisine: ["libanaise"] })).axe_local_international).toBe(0.6);
    expect(prefill(place({ cuisine: ["ivoirienne", "francaise"] })).axe_local_international).toBe(0);
    expect(prefill(place({ cuisine: ["fusion", "cafe"] })).axe_local_international).toBe(0);
  });

  it("pré-coche le panier moyen au tier, sinon au ticket moyen (seuils de l'app)", () => {
    expect(prefill(place({ price_tier: 1 })).axe_budget_premium).toBe(-0.6);
    expect(prefill(place({ price_tier: 4 })).axe_budget_premium).toBe(0.6);
    expect(budgetTier({ price_tier: null, avg_ticket_xof: 9_999 })).toBe(1);
    expect(budgetTier({ price_tier: null, avg_ticket_xof: 12_000 })).toBe(2);
    expect(budgetTier({ price_tier: null, avg_ticket_xof: 25_000 })).toBe(4);
    expect(prefill(place()).axe_budget_premium).toBe(0);
  });

  it("ne pré-coche jamais ce que les faits ne disent pas (posture, cadre, notoriété)", () => {
    const a = prefill(place({ cuisine: ["ivoirienne"], price_tier: 1 }));
    expect([a.axe_informel_etabli, a.axe_decontracte_habille, a.axe_populaire_prive]).toEqual([0, 0, 0]);
  });

  it("un libellé par action : chaque bouton dit son pôle", () => {
    const q = POSTURE_QUESTIONS.find((x) => x.axis === "axe_budget_premium")!;
    expect(answerLabel(q, -0.6)).toBe("Bas, assumé");
    expect(answerLabel(q, -0.3)).toBe("Plutôt bas, assumé");
    expect(answerLabel(q, 0)).toBe("Je ne sais pas");
    expect(answerLabel(q, 0.3)).toBe("Plutôt élitiste, budget élevé");
    const labels = POSTURE_QUESTIONS.flatMap((x) => [-0.6, -0.3, 0.3, 0.6].map((v) => answerLabel(x, v as -0.6)));
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("un lieu attend l'équipe tant qu'aucun axe n'est saisi", () => {
    expect(needsQualification(place())).toBe(true);
    expect(needsQualification(place({ base: { ...place().base, axe_populaire_prive: 0.3 } }))).toBe(false);
  });
});
