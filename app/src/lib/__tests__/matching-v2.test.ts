// Modèle v2 (drapeau `matching-v2`, plan validé par Alexandre le 07/12/2026) :
// toutes les relations entre axes sont fonctionnelles, avec un effet composé.
// Garde-fou d'alignement : un Palais neutre redonne EXACTEMENT la formule du PRD §20.6,
// recalculée ici indépendamment à partir du pseudo-code du PRD.

import {
  computeRawScore,
  rankPlaces,
  relationPull,
  postureAdn,
  PALAIS_ADN_RELATIONS,
  type MatchingContext,
  type PlaceWithSignals,
} from "../matching";
import type { Place, PlaceAdn } from "../../types/place";
import type { UserPalais } from "../../types/palais";

const LAT = 5.3;
const LNG = -3.99;
const NOW = new Date("2026-12-07T12:00:00Z");
// ≈ 0,111 km par millième de degré de latitude.
const north = (km: number) => LAT + km / 111.2;

const palais = (o: Partial<UserPalais> = {}): UserPalais => ({
  spawter_id: "s", axe_racines_horizons: 0, axe_taniere_nomade: 0, axe_exigeant_enthousiaste: 0,
  axe_foule_secret: 0, axe_maquis_table: 0, confidence_score: 1, dominant_axes: null, archetype_id: null,
  stade: "touriste", total_spawts: 0, updated_at: NOW.toISOString(), ...o,
});
const adn = (o: Partial<PlaceAdn> = {}): PlaceAdn => ({
  place_id: "p", axe_local_international: 0, axe_informel_etabli: 0, axe_budget_premium: 0,
  axe_populaire_prive: 0, axe_decontracte_habille: 0, confidence_score: 0.5, total_reviews: 10,
  sample_size: 10, adn_revealed: true, weighted_rating: 4, updated_at: NOW.toISOString(), ...o,
});
const place = (id: string, km: number): Place => ({
  id, name: id, cuisine: [], price: { tier: 2 }, hours: { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] },
  location: { lat: north(km), lng: LNG, descriptive_address: "", neighborhood: "", city: "Abidjan" },
  phone: null, whatsapp: null, cover_photo_url: null, gallery_urls: [], menu_urls: [], signals: [],
  is_published: true, created_at: NOW.toISOString(), updated_at: NOW.toISOString(),
} as Place);
const candidate = (id: string, km: number, a: Partial<PlaceAdn> = {}, daysSinceSpawt: number | null = 20): PlaceWithSignals => ({
  place: place(id, km),
  adn: adn({ place_id: id, ...a }),
  last_spawt_at: daysSinceSpawt === null ? null : new Date(NOW.getTime() - daysSinceSpawt * 86_400_000),
});
const ctx = (p: Partial<UserPalais> = {}, o: Partial<MatchingContext> = {}): MatchingContext => ({
  spawter_palais: palais(p), spawter_lat: LAT, spawter_lng: LNG, visited_place_ids: new Set(),
  saved_place_ids: new Set(), now: NOW, model: "v2", mean_rating: 3.6, ...o,
});

/** Le pseudo-code du PRD §20.6, recopié tel quel (oracle indépendant du moteur). */
function prdScore(c: MatchingContext, x: PlaceWithSignals): number {
  const u = [c.spawter_palais.axe_racines_horizons, c.spawter_palais.axe_taniere_nomade, c.spawter_palais.axe_exigeant_enthousiaste, c.spawter_palais.axe_foule_secret, c.spawter_palais.axe_maquis_table];
  const v = [x.adn.axe_local_international, x.adn.axe_informel_etabli, x.adn.axe_budget_premium, x.adn.axe_populaire_prive, x.adn.axe_decontracte_habille];
  const dot = u.reduce((s, ui, i) => s + ui * (v[i] ?? 0), 0);
  const nu = Math.hypot(...u); const nv = Math.hypot(...v);
  const cos = nu * nv === 0 ? 0 : dot / (nu * nv);
  const R = 6371, toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad((x.place.location.lat ?? 0) - c.spawter_lat), dLng = toRad((x.place.location.lng ?? 0) - c.spawter_lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(c.spawter_lat)) * Math.cos(toRad(x.place.location.lat ?? 0)) * Math.sin(dLng / 2) ** 2;
  const dist = 2 * R * Math.asin(Math.sqrt(h));
  const sd = dist <= 1 ? 1 : dist <= 3 ? 1 - (dist - 1) * 0.15 : dist <= 5 ? 0.7 - (dist - 3) * 0.2 : Math.max(0, 0.3 - (dist - 5) * 0.05);
  const sn = x.adn.weighted_rating / 5;
  const sr = x.last_spawt_at ? Math.max(0, 1 - (c.now.getTime() - x.last_spawt_at.getTime()) / 86_400_000 / 90) : 0;
  const sv = c.visited_place_ids.has(x.place.id) ? 0.2 : 1;
  const score = 0.15 * (cos + 1) / 2 + 0.30 * sd + 0.30 * sn + 0.10 * sr + 0.15 * sv;
  return Math.min(1, score + (c.saved_place_ids.has(x.place.id) ? 0.05 : 0));
}

const fixtures: PlaceWithSignals[] = [
  candidate("pres-bien-note", 0.6, { weighted_rating: 4.6, axe_local_international: -0.6 }, 5),
  candidate("loin-premium", 4.2, { weighted_rating: 4.2, axe_budget_premium: 0.6, axe_informel_etabli: 0.5 }, 40),
  candidate("maquis-cache", 2.1, { weighted_rating: 3.8, axe_informel_etabli: -0.6, axe_populaire_prive: 0.6, sample_size: 2 }, 80),
  candidate("sans-adn-sans-spawt", 1.5, { weighted_rating: 0, sample_size: 0 }, null),
  candidate("tres-loin", 9, { weighted_rating: 4.9, axe_decontracte_habille: 0.7 }, 120),
];

describe("alignement PRD §20.6", () => {
  it("un Palais entièrement neutre redonne exactement le score du PRD", () => {
    const visited = new Set(["maquis-cache"]);
    const saved = new Set(["loin-premium"]);
    for (const x of fixtures) {
      const c = ctx({}, { visited_place_ids: visited, saved_place_ids: saved });
      expect(computeRawScore(c, x)).toBeCloseTo(prdScore(c, x), 12);
      expect(computeRawScore({ ...c, model: "prd" }, x)).toBeCloseTo(prdScore(c, x), 12);
    }
  });

  it("à tempérament neutre, distance, note, fraîcheur et nouveauté restent celles du PRD", () => {
    // Lieux sans ADN : la comparaison de goûts vaut 0,5 dans les deux modèles ; tout le reste doit coïncider.
    const goûts = { axe_racines_horizons: 0.7, axe_foule_secret: -0.5, axe_maquis_table: 0.6 };
    for (const x of fixtures.map((f) => ({ ...f, adn: adn({ place_id: f.place.id, weighted_rating: f.adn.weighted_rating, sample_size: f.adn.sample_size }) }))) {
      const c = ctx(goûts, { visited_place_ids: new Set(["maquis-cache"]) });
      expect(computeRawScore(c, x)).toBeCloseTo(prdScore(c, x), 12);
    }
  });

  it("le modèle par défaut reste le PRD, même avec un Palais marqué", () => {
    const { model: _v2, ...prdCtx } = ctx({ axe_taniere_nomade: 0.9, axe_exigeant_enthousiaste: -0.9 });
    const c: MatchingContext = prdCtx;
    for (const x of fixtures) expect(computeRawScore(c, x)).toBeCloseTo(prdScore(c, x), 12);
  });
});

describe("relations fonctionnelles composées", () => {
  const order = (c: MatchingContext, list: PlaceWithSignals[]) => rankPlaces(c, list).map((r) => r.place.id);

  it("les axes de tempérament ne se comparent à aucun axe du lieu", () => {
    expect(PALAIS_ADN_RELATIONS[1]).toEqual([0, 0, 0, 0, 0]);
    expect(PALAIS_ADN_RELATIONS[2]).toEqual([0, 0, 0, 0, 0]);
    const pull = relationPull(adn({ axe_informel_etabli: 0.9, axe_budget_premium: 0.9 }));
    expect(pull.axe_taniere_nomade).toBe(0);
    expect(pull.axe_exigeant_enthousiaste).toBe(0);
    // Habillé, inconnu, se déduit des postures liées (0,5·0,9 + 0,3·0,9 = 0,72, plafonné à 0,6).
    expect(pull.axe_maquis_table).toBeCloseTo(0.4 * 0.9 + 0.2 * 0.9 + 0.4 * 0.6, 12);
  });

  it("postures : un lieu premium et établi se lit aussi habillé ; un axe constaté n'est jamais réécrit", () => {
    const p = postureAdn(adn({ axe_informel_etabli: 0.6, axe_budget_premium: 0.6 }));
    expect(p.axe_decontracte_habille).toBeCloseTo(0.5 * 0.6 + 0.3 * 0.6, 12);
    expect(p.axe_populaire_prive).toBeCloseTo(0.2 * 0.6, 12);
    expect(p.axe_local_international).toBe(0);
    const informel = postureAdn(adn({ axe_informel_etabli: -0.6, axe_decontracte_habille: 0.5 }));
    expect(informel.axe_decontracte_habille).toBe(0.5);
    // L'informel sert le tout-venant : il ne dit rien de sa notoriété.
    expect(informel.axe_populaire_prive).toBe(0);
    expect(informel.axe_budget_premium).toBe(0);
  });

  it("un axe de lieu presque nul ne décide pas d'une direction", () => {
    expect(relationPull(adn({ axe_local_international: 0.05 })).axe_racines_horizons).toBe(0);
  });

  it("Nomade va chercher plus loin ; neutre et Tanière restent près", () => {
    const list = [candidate("pres", 0.8, { weighted_rating: 4.0 }), candidate("loin", 3, { weighted_rating: 4.9 })];
    expect(order(ctx({ axe_taniere_nomade: 0.9 }), list)[0]).toBe("loin");
    expect(order(ctx(), list)[0]).toBe("pres");
    expect(order(ctx({ axe_taniere_nomade: -0.9 }), list)[0]).toBe("pres");
  });

  it("l'Exigeant croit les notes solides, l'Enthousiaste suit les notes fraîches", () => {
    const list = [
      candidate("peu-de-votes", 1, { weighted_rating: 4.9, sample_size: 2 }),
      candidate("beaucoup-de-votes", 1, { weighted_rating: 4.4, sample_size: 40 }),
    ];
    expect(order(ctx({ axe_exigeant_enthousiaste: -0.9 }), list)[0]).toBe("beaucoup-de-votes");
    expect(order(ctx({ axe_exigeant_enthousiaste: 0.9 }), list)[0]).toBe("peu-de-votes");
  });

  it("l'Enthousiaste donne plus de poids au buzz récent", () => {
    const recent = candidate("recent", 1, {}, 10);
    const ancien = candidate("ancien", 1, {}, 60);
    const gap = (e: number) => computeRawScore(ctx({ axe_exigeant_enthousiaste: e }), recent) - computeRawScore(ctx({ axe_exigeant_enthousiaste: e }), ancien);
    expect(gap(0.9)).toBeGreaterThan(gap(0));
  });

  it("la Tanière revient à ses valeurs sûres, le Nomade les délaisse", () => {
    const deja = candidate("deja", 1);
    const visited = new Set(["deja"]);
    const loved = new Set(["deja"]);
    const score = (n: number) => computeRawScore(ctx({ axe_taniere_nomade: n }, { visited_place_ids: visited, loved_place_ids: loved }), deja);
    expect(score(-0.9)).toBeGreaterThan(score(0));
    expect(score(0.9)).toBeLessThan(score(0));
  });

  it("goûts : Racines préfère la cuisine d'ici, Horizons celle d'ailleurs ; Table préfère l'établi", () => {
    const list = [candidate("ici", 1, { axe_local_international: -0.6 }), candidate("ailleurs", 1, { axe_local_international: 0.6 })];
    expect(order(ctx({ axe_racines_horizons: -0.8 }), list)[0]).toBe("ici");
    expect(order(ctx({ axe_racines_horizons: 0.8 }), list)[0]).toBe("ailleurs");
    const cadre = [candidate("maquis", 1, { axe_informel_etabli: -0.6, axe_decontracte_habille: -0.6 }), candidate("table", 1, { axe_informel_etabli: 0.6, axe_decontracte_habille: 0.6 })];
    expect(order(ctx({ axe_maquis_table: 0.8 }), cadre)[0]).toBe("table");
    expect(order(ctx({ axe_maquis_table: -0.8 }), cadre)[0]).toBe("maquis");
  });

  it("effet composé : Secret × Nomade fait gagner l'adresse cachée et lointaine", () => {
    const cachee = candidate("cachee-loin", 4, { axe_populaire_prive: 0.7 });
    const both = computeRawScore(ctx({ axe_foule_secret: 0.8, axe_taniere_nomade: 0.8 }), cachee);
    const secretOnly = computeRawScore(ctx({ axe_foule_secret: 0.8 }), cachee);
    const nomadeOnly = computeRawScore(ctx({ axe_taniere_nomade: 0.8 }), cachee);
    const neutral = computeRawScore(ctx(), cachee);
    expect(both - neutral).toBeGreaterThan((secretOnly - neutral) + (nomadeOnly - neutral));
  });

  it("reste borné à [0, 1] pour des Palais extrêmes", () => {
    for (const n of [-1, 1]) for (const e of [-1, 1]) for (const x of fixtures) {
      const raw = computeRawScore(ctx({ axe_taniere_nomade: n, axe_exigeant_enthousiaste: e, axe_foule_secret: n, axe_maquis_table: e, axe_racines_horizons: -n }), x);
      expect(raw).toBeGreaterThanOrEqual(0);
      expect(raw).toBeLessThanOrEqual(1);
    }
  });
});
