// PRD §20.5 — signaux d'un spawt validé (codés le 07/12/2026 ; avant, seule la confiance bougeait).

import { applySignalsToPalais, verifiedSpawtSignals, type VerifiedSpawtPlace } from "../palais-signals";
import type { UserPalais } from "../../types/palais";

const evening = new Date("2026-12-07T21:30:00Z");
const noon = new Date("2026-12-07T12:00:00Z");
const place = (o: Partial<VerifiedSpawtPlace> = {}): VerifiedSpawtPlace => ({
  cuisine: [], posture: { axe_informel_etabli: 0, axe_decontracte_habille: 0 }, total_spawts: 20, ...o,
});
const palais = (): UserPalais => ({
  spawter_id: "s", axe_racines_horizons: 0, axe_taniere_nomade: 0, axe_exigeant_enthousiaste: 0, axe_foule_secret: 0,
  axe_maquis_table: 0, confidence_score: 0, dominant_axes: null, archetype_id: null, stade: "touriste", total_spawts: 0,
  updated_at: noon.toISOString(),
});
const signal = (axis: string, direction: number, weight: number) => ({ axis, direction, weight });

describe("verifiedSpawtSignals — table PRD §20.5", () => {
  it("cuisine d'ici → Racines +2 ; d'ailleurs → Horizons +2 ; mélange ou neutre → rien", () => {
    expect(verifiedSpawtSignals(place({ cuisine: ["ivoirienne"] }), true, noon)).toContainEqual(signal("racines_horizons", -1, 0.04));
    expect(verifiedSpawtSignals(place({ cuisine: ["italienne"] }), true, noon)).toContainEqual(signal("racines_horizons", 1, 0.04));
    expect(verifiedSpawtSignals(place({ cuisine: ["maquis"] }), true, noon)).toContainEqual(signal("racines_horizons", -1, 0.04));
    for (const cuisine of [["ivoirienne", "francaise"], ["fusion"], ["fruits_de_mer"], ["vegetarienne"], []]) {
      expect(verifiedSpawtSignals(place({ cuisine }), true, noon).some((s) => s.axis === "racines_horizons")).toBe(false);
    }
  });

  it("premier spawt → Nomade +2 ; retour → Tanière +1", () => {
    expect(verifiedSpawtSignals(place(), true, noon)).toContainEqual(signal("taniere_nomade", 1, 0.04));
    expect(verifiedSpawtSignals(place(), false, noon)).toContainEqual(signal("taniere_nomade", -1, 0.02));
  });

  it("un trafic indisponible ou invalide ne crée aucune préférence Foule ou Secret", () => {
    for (const total_spawts of [0, -1, 1.2, NaN, Infinity]) {
      expect(verifiedSpawtSignals(place({ total_spawts }), true, evening).some(s => s.axis === "foule_secret")).toBe(false);
    }
  });

  it("plus de 50 spawts → Foule +1 (et +1 après 21 h) ; moins de 10 → Secret +2 ; entre les deux → rien", () => {
    expect(verifiedSpawtSignals(place({ total_spawts: 80 }), true, noon).filter((s) => s.axis === "foule_secret")).toEqual([signal("foule_secret", -1, 0.02)]);
    expect(verifiedSpawtSignals(place({ total_spawts: 80 }), true, evening).filter((s) => s.axis === "foule_secret")).toHaveLength(2);
    expect(verifiedSpawtSignals(place({ total_spawts: 3 }), true, evening)).toContainEqual(signal("foule_secret", 1, 0.04));
    expect(verifiedSpawtSignals(place({ total_spawts: 30 }), true, evening).some((s) => s.axis === "foule_secret")).toBe(false);
  });

  it("maquis → Maquis +2 ; établi ou habillé → Table +2 ; brasserie → rien", () => {
    expect(verifiedSpawtSignals(place({ posture: { axe_informel_etabli: -0.5, axe_decontracte_habille: 0 } }), true, noon)).toContainEqual(signal("maquis_table", -1, 0.04));
    expect(verifiedSpawtSignals(place({ posture: { axe_informel_etabli: 0, axe_decontracte_habille: 0.4 } }), true, noon)).toContainEqual(signal("maquis_table", 1, 0.04));
    expect(verifiedSpawtSignals(place(), true, noon).some((s) => s.axis === "maquis_table")).toBe(false);
  });

  it("ne touche jamais Exigeant/Enthousiaste : c'est l'avis qui le fait", () => {
    const all = verifiedSpawtSignals(place({ cuisine: ["ivoirienne"], total_spawts: 80, posture: { axe_informel_etabli: -0.6, axe_decontracte_habille: 0 } }), true, evening);
    expect(all.some((s) => s.axis === "exigeant_enthousiaste")).toBe(false);
  });
});

describe("applySignalsToPalais", () => {
  it("applique les signaux avec le facteur d'apprentissage et met la confiance à jour", () => {
    const out = applySignalsToPalais(palais(), 0, verifiedSpawtSignals(place({ cuisine: ["ivoirienne"], total_spawts: 3 }), true, noon));
    expect(out.axe_racines_horizons).toBeCloseTo(-0.04, 12);
    expect(out.axe_taniere_nomade).toBeCloseTo(0.04, 12);
    expect(out.axe_foule_secret).toBeCloseTo(0.04, 12);
    expect(out.confidence_score).toBe(0);
    expect(applySignalsToPalais(palais(), 20, []).confidence_score).toBeCloseTo(0.5, 12);
  });
});
