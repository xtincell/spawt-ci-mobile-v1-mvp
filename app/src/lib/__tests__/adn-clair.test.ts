// L'ADN du lieu en clair (bêta, `beta-gout`) : chaque posture connue avec sa source.
// Cas tirés de la base du 09/12/2026 : Kaiten (ADN de l'équipe), Le Chā (cuisine seulement).

import { adnPostures } from "../adn-clair";
import type { PlaceAdn } from "../../types/place";

const adn = (o: Partial<PlaceAdn> = {}): PlaceAdn => ({
  place_id: "p", axe_local_international: 0, axe_informel_etabli: 0, axe_budget_premium: 0, axe_populaire_prive: 0,
  axe_decontracte_habille: 0, confidence_score: 0, total_reviews: 0, sample_size: 0, adn_revealed: false, weighted_rating: 0,
  updated_at: "x", base_axe_local_international: 0, base_axe_informel_etabli: 0, base_axe_budget_premium: 0,
  base_axe_populaire_prive: 0, base_axe_decontracte_habille: 0, ...o,
});
const sources = (a: PlaceAdn) => Object.fromEntries(adnPostures(a).map((p) => [p.axis, p.source?.kind ?? null]));

it("Kaiten : les cinq postures vues par l'équipe", () => {
  const kaiten = adn({ axe_local_international: 0.9, axe_informel_etabli: 0.75, axe_budget_premium: 0.65, axe_populaire_prive: 0.2,
    axe_decontracte_habille: 0.6, base_axe_local_international: 0.9, base_axe_informel_etabli: 0.75, base_axe_budget_premium: 0.65,
    base_axe_populaire_prive: 0.2, base_axe_decontracte_habille: 0.6 });
  expect(sources(kaiten)).toEqual({ local_international: "equipe", informel_etabli: "equipe", budget_premium: "equipe", populaire_prive: "equipe", decontracte_habille: "equipe" });
  expect(adnPostures(kaiten).find((p) => p.axis === "populaire_prive")).toMatchObject({ pole: "pos", strength: "plutot" });
});

it("Le Chā : la cuisine d'après sa cuisine, le reste à dire", () => {
  expect(sources(adn({ axe_local_international: 0.6 }))).toEqual({
    local_international: "cuisine", informel_etabli: null, budget_premium: null, populaire_prive: null, decontracte_habille: null,
  });
});

it("Décontracté/Habillé ne se déduit pas : sans saisie ni porte, il reste à dire", () => {
  expect(sources(adn({ axe_decontracte_habille: 0.12 })).decontracte_habille).toBeNull();
  expect(sources(adn({ axe_budget_premium: -0.6 })).budget_premium).toBe("prix");
  expect(sources(adn({ axe_populaire_prive: -0.5, axe_informel_etabli: 0.4 }))).toMatchObject({ populaire_prive: "trafic", informel_etabli: "trafic" });
});

it("garde la porte des 5 avis réels pour l'ADN de la communauté", () => {
  const avis = (total_reviews: number, adn_revealed = true) => adnPostures(adn({ axe_local_international: 0.6, total_reviews, sample_size: total_reviews + 3, adn_revealed }))[0]!.source;
  expect(avis(4)).toEqual({ kind: "cuisine" });
  expect(avis(5)).toEqual({ kind: "avis", count: 5 });
  expect(avis(7, false)).toEqual({ kind: "cuisine" });
});
