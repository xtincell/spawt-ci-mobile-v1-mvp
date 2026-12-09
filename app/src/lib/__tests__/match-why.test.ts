// « Pourquoi ce % pour toi ? » (bêta, `beta-gout`) : le détail du score redonne exactement le
// score, et la phrase dit les deux plus fortes raisons, en mots du produit, sans rien inventer.

import { computeRawScore, displayedScore, scoreBreakdown, type MatchingContext, type PlaceWithSignals } from "../matching";
import { dominantTaste, explainMatch, whyPhrase, type WhyReason } from "../match-why";
import fr from "../../i18n/fr.json";
import type { Place, PlaceAdn } from "../../types/place";
import type { UserPalais } from "../../types/palais";

const LAT = 5.3;
const LNG = -3.99;
const NOW = new Date("2026-12-09T12:00:00Z");
const north = (km: number) => LAT + km / 111.2;

const palais = (o: Partial<UserPalais> = {}): UserPalais => ({
  spawter_id: "s", axe_racines_horizons: 0, axe_taniere_nomade: 0, axe_exigeant_enthousiaste: 0,
  axe_foule_secret: 0, axe_maquis_table: 0, confidence_score: 0.4, dominant_axes: null, archetype_id: null,
  stade: "touriste", total_spawts: 0, updated_at: NOW.toISOString(), ...o,
});
const adn = (o: Partial<PlaceAdn> = {}): PlaceAdn => ({
  place_id: "p", axe_local_international: 0, axe_informel_etabli: 0, axe_budget_premium: 0,
  axe_populaire_prive: 0, axe_decontracte_habille: 0, confidence_score: 0.5, total_reviews: 1,
  sample_size: 1, adn_revealed: false, weighted_rating: 3.7, updated_at: NOW.toISOString(), ...o,
});
const candidate = (id: string, km: number, a: Partial<PlaceAdn> = {}, days: number | null = null): PlaceWithSignals => ({
  place: {
    id, name: id, cuisine: [], price: { tier: 1 }, hours: {}, phone: null, whatsapp: null, cover_photo_url: null,
    location: { lat: north(km), lng: LNG, descriptive_address: "", neighborhood: "", city: "Abidjan" },
    gallery_urls: [], menu_urls: [], signals: [], is_published: true, created_at: NOW.toISOString(), updated_at: NOW.toISOString(),
  } as unknown as Place,
  adn: adn({ place_id: id, ...a }),
  last_spawt_at: days === null ? null : new Date(NOW.getTime() - days * 86_400_000),
});
const ctx = (p: Partial<UserPalais> = {}, o: Partial<MatchingContext> = {}): MatchingContext => ({
  spawter_palais: palais(p), spawter_lat: LAT, spawter_lng: LNG, visited_place_ids: new Set(),
  saved_place_ids: new Set(), now: NOW, model: "v2", ...o,
});

/** Le vrai fr.json : la phrase testée est celle que l'app affichera. */
function t(key: string, params: Record<string, string | number> = {}): string {
  let node: unknown = fr;
  const path = key.split(".");
  const last = path.pop()!;
  for (const part of path) node = (node as Record<string, unknown>)[part];
  const table = node as Record<string, string>;
  const count = params.count;
  const raw = table[last] ?? (typeof count === "number" ? table[`${last}_${count <= 1 ? "one" : "other"}`] : undefined);
  if (typeof raw !== "string") throw new Error("clé absente : " + key);
  return raw.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(params[name]));
}

describe("le détail du score", () => {
  const palaisVariés: Partial<UserPalais>[] = [
    {}, { axe_racines_horizons: 0.5, axe_taniere_nomade: 0.6 }, { axe_foule_secret: 0.7, axe_taniere_nomade: 0.5 },
    { axe_maquis_table: 0.6, axe_exigeant_enthousiaste: -0.7 }, { axe_maquis_table: -0.5, axe_exigeant_enthousiaste: 0.8 },
  ];
  const lieux = [
    candidate("a", 0.4, { axe_local_international: 0.6 }, 3),
    candidate("b", 6, { axe_populaire_prive: 0.6 }, 40),
    candidate("c", 2.5, { axe_budget_premium: 0.6, axe_informel_etabli: 0.5, weighted_rating: 4.6, total_reviews: 2, sample_size: 2 }),
    candidate("d", 1.2, { axe_informel_etabli: -0.6, weighted_rating: 3.1 }, 1),
  ];
  it.each(["v2", "prd"] as const)("redonne exactement computeRawScore (modèle %s)", (model) => {
    for (const p of palaisVariés) for (const lieu of lieux) {
      const c = ctx(p, { model, visited_place_ids: new Set(["d"]), saved_place_ids: new Set(["c"]), loved_place_ids: new Set(["d"]) });
      expect(scoreBreakdown(c, lieu).raw).toBe(computeRawScore(c, lieu));
    }
  });
  it("donne le même % que la fiche", () => {
    const c = ctx({ axe_racines_horizons: 0.5 });
    const lieu = lieux[0]!;
    expect(explainMatch({ ctx: c, candidate: lieu, hasGps: true, bande: { rating: 3.7, count: 1 } }).score)
      .toBe(displayedScore(computeRawScore(c, lieu)));
  });
});

describe("la phrase « pourquoi »", () => {
  it("dit l'exemple du plan : adresse confidentielle loin, portée par le côté Nomade", () => {
    // ≈ 6 km : 18 min en voiture (travel-estimate). Le Palais est Secret et Nomade.
    const c = ctx({ axe_foule_secret: 0.6, axe_taniere_nomade: 0.6 });
    const lieu = candidate("cache", 6, { axe_populaire_prive: 0.6, total_reviews: 0, sample_size: 0, weighted_rating: 0 });
    const why = explainMatch({ ctx: c, candidate: lieu, hasGps: true, bande: { rating: null, count: 0 } });
    expect(why.top.map((r) => r.dimension)).toEqual(["distance", "taste"]);
    expect(whyPhrase(why.top, t)).toBe("Adresse confidentielle à 18 min, ton côté Nomade");
  });

  it("met le goût d'abord, puis le trajet proche", () => {
    const c = ctx({ axe_racines_horizons: 0.6 });
    const lieu = candidate("ailleurs", 0.5, { axe_local_international: 0.6 });
    const why = explainMatch({ ctx: c, candidate: lieu, hasGps: true, bande: { rating: 3.7, count: 1 } });
    expect(whyPhrase(why.top, t)).toBe("Cuisine d'ailleurs à 8 min à pied, ton côté Horizons");
  });

  it("ne dit aucun trajet sans vraie position", () => {
    const c = ctx({ axe_racines_horizons: -0.6 });
    const lieu = candidate("ici", 0.5, { axe_local_international: -0.6, weighted_rating: 4.6, total_reviews: 3, sample_size: 3 });
    const why = explainMatch({ ctx: c, candidate: lieu, hasGps: false, bande: { rating: 4.6, count: 3 } });
    expect(why.reasons.some((r) => r.dimension === "distance")).toBe(false);
    expect(whyPhrase(why.top, t)).toBe("Cuisine d'ici, noté 4,6 par la Bande, ton côté Racines");
    expect(why.rows.find((r) => r.key === "trajet")?.answer.key).toBe("betaGout.why.row.trajet_sans");
  });

  it("ne parle pas de la note sans avis réel", () => {
    const c = ctx({ axe_racines_horizons: 0.6 });
    const lieu = candidate("seed", 0.5, { axe_local_international: 0.6, weighted_rating: 4.7, total_reviews: 0, sample_size: 3 });
    const why = explainMatch({ ctx: c, candidate: lieu, hasGps: true, bande: { rating: null, count: 0 } });
    expect(why.reasons.some((r) => r.dimension === "note")).toBe(false);
    expect(why.rows[0]?.answer.key).toBe("betaGout.why.row.note_none");
  });

  it("dit la Tanière qui revient là où elle a aimé", () => {
    const c = ctx({ axe_taniere_nomade: -0.8 }, { visited_place_ids: new Set(["aime"]), loved_place_ids: new Set(["aime"]) });
    const why = explainMatch({ ctx: c, candidate: candidate("aime", 9), hasGps: true, bande: { rating: 3.7, count: 1 } });
    const aime = why.reasons.find((r) => r.dimension === "novelty");
    expect(aime?.fact).toEqual({ kind: "aime" });
    expect(aime?.traits).toEqual(["taniere"]);
  });

  it("n'invente pas de raison : Palais neutre, lieu loin, sans note ni spawt", () => {
    const why = explainMatch({ ctx: ctx(), candidate: candidate("loin", 12, { total_reviews: 0, sample_size: 0, weighted_rating: 0 }), hasGps: true, bande: { rating: null, count: 0 } });
    expect(why.top).toEqual([]);
    expect(whyPhrase(why.top, t)).toBeNull();
  });

  it("garde les cinq critères et leur poids, plus le bonus des envies", () => {
    const c = ctx({}, { saved_place_ids: new Set(["x"]) });
    const why = explainMatch({ ctx: c, candidate: candidate("x", 1, {}, 0), hasGps: true, bande: { rating: 3.7, count: 1 } });
    expect(why.rows.map((r) => [r.key, r.weight])).toEqual([["note", 30], ["trajet", 30], ["gout", 15], ["nouveaute", 15], ["fraicheur", 10], ["envie", 5]]);
    expect(why.rows.find((r) => r.key === "fraicheur")?.answer.key).toBe("betaGout.why.row.recent_aujourdhui");
    for (const row of why.rows) expect(() => t(row.answer.key, { note: "3,7", count: 1, minutes: 3, km: 60 })).not.toThrow();
  });

  it("ne nomme pas un terme de tempérament comme un goût", () => {
    expect(dominantTaste([{ key: "axe_taniere_nomade", value: 0.4 }], { axe_taniere_nomade: 0.5 })).toBeNull();
    expect(dominantTaste([{ key: "secret_nomade", value: 0.1 }, { key: "axe_maquis_table", value: 0.3 }], { axe_maquis_table: -0.5 }))
      .toEqual({ fact: "maquis", traits: ["maquis"] });
  });

  it("assemble les mots avec une virgule hors goût + trajet", () => {
    const top: WhyReason[] = [
      { dimension: "distance", points: 0.15, fact: { kind: "trajet", travel: { mode: "drive", minutes: 6 } }, traits: [] },
      { dimension: "recency", points: 0.04, fact: { kind: "recent" }, traits: [] },
    ];
    expect(whyPhrase(top, t)).toBe("À 6 min, spawté récemment par la Bande");
  });
});
