import { jourLocal, libelleMarque, quatorzeJours, sansAdnEditorial, totalAttente, valeursApprouvees } from "../src/lib/regles";

describe("règles du tableau de bord", () => {
  it("compte ce qui attend, en ignorant une file absente (null)", () => {
    expect(totalAttente({ a: 1, b: 0, c: null, d: 2 })).toBe(3);
  });

  it("donne quatorze jours locaux, du plus ancien à aujourd'hui", () => {
    const j = quatorzeJours(new Date(2026, 11, 13, 9, 0));
    expect(j).toHaveLength(14);
    expect(j[0]).toBe("2026-11-30");
    expect(j[13]).toBe("2026-12-13");
    expect(new Set(j).size).toBe(14);
  });

  it("range une date dans son jour local", () => {
    const iso = new Date(2026, 11, 12, 23, 30).toISOString();
    expect(jourLocal(iso)).toBe("2026-12-12");
  });

  it("un lieu sans aucun axe éditorial attend l'équipe, un seul axe suffit à le sortir", () => {
    expect(sansAdnEditorial(null)).toBe(true);
    expect(sansAdnEditorial({ base_axe_local_international: 0, base_axe_budget_premium: null })).toBe(true);
    expect(sansAdnEditorial({ base_axe_local_international: 0.6 })).toBe(false);
  });
});

describe("validation d'une proposition de fiche", () => {
  it("un menu se valide tel quel", () => {
    expect(valeursApprouvees({ kind: "menu", proposal: {} })).toEqual({});
  });
  it("une position reprend les coordonnées proposées, et refuse des coordonnées absentes ou fausses", () => {
    expect(valeursApprouvees({ kind: "location", proposal: { lat: 5.3, lng: -3.99 } })).toEqual({ lat: 5.3, lng: -3.99 });
    expect(valeursApprouvees({ kind: "location", proposal: {} })).toBeNull();
    expect(valeursApprouvees({ kind: "location", proposal: { lat: 95, lng: 0 } })).toBeNull();
  });
});

describe("marques de l'antifraude", () => {
  it("traduit les codes connus et garde lisible un code inconnu", () => {
    expect(libelleMarque("sans_geoloc")).toBe("sans position GPS");
    expect(libelleMarque("nouveau_code")).toBe("nouveau code");
  });
});
