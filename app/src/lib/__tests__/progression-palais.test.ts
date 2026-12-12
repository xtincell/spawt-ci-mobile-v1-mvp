// Progression de la bêta 2 : stade (visites d'avant SPAWT exclues), communes, titres, mois.

import {
  buildTitles, catalogueMetrics, closestTitle, communeOf, communeSummary, homeCommune, isFirstMonth, localBadges, monthKeyOf, monthPlaces,
  monthSummary, previousMonthKey, stadeLadder, verifiedPlaces, type ProgressPlace,
} from "../progression-palais";
import type { SpawtCheckin } from "../../types/spawt";

const CREATED = "2026-11-15T09:00:00Z";
const visit = (id: string, place_id: string, at: string, o: Partial<SpawtCheckin> = {}): SpawtCheckin => ({
  id, place_id, spawter_id: "s1", arrived_at: at, checked_in_at: at, check_in_type: "manual", is_verified: true, is_seed: false,
  is_cancelled: false, note_etoiles: null, note_cuisine: null, note_cadre: null, note_service: null, tags: [], photos: [],
  created_at: at, updated_at: at, ...o,
} as unknown as SpawtCheckin);
const noted = { note_etoiles: 4 as const, note_cuisine: 4 as const, note_cadre: 4 as const, note_service: 3 as const };
const pl = (id: string, neighborhood: string, cuisine: ProgressPlace["cuisine"] = ["asiatique"], total_reviews = 0): ProgressPlace =>
  ({ id, name: id, neighborhood, cuisine, cover_photo_url: null, total_reviews });

describe("stade", () => {
  it("un lieu compte une fois, vérifié, depuis l'ouverture du compte", () => {
    const spawts = [
      visit("1", "cha", "2026-11-18T12:00:00Z"), visit("2", "cha", "2026-11-30T12:00:00Z"),
      visit("3", "kaja", "2026-11-22T12:00:00Z"),
      visit("4", "avant", "2026-10-01T12:00:00Z"), // visite d'avant SPAWT
      visit("5", "loin", "2026-11-25T12:00:00Z", { is_verified: false }),
      visit("6", "passif", "2026-11-26T12:00:00Z", { check_in_type: "passive" }),
      visit("7", "annule", "2026-11-27T12:00:00Z", { is_cancelled: true }),
      visit("8", "amorce", "2026-11-28T12:00:00Z", { is_seed: true }),
    ];
    expect(verifiedPlaces(spawts, CREATED)).toEqual([
      { place_id: "cha", first_at: "2026-11-18T12:00:00Z" }, { place_id: "kaja", first_at: "2026-11-22T12:00:00Z" },
    ]);
  });

  it("l'échelle des cinq stades, avec ce qui manque pour le suivant seulement", () => {
    const ladder = stadeLadder("touriste", 4);
    expect(ladder.map((r) => [r.stade, r.min, r.max, r.coeurs, r.state])).toEqual([
      ["touriste", 0, 10, 1, "ici"], ["explorateur", 11, 20, 1, "avenir"], ["detective", 21, 30, 1, "avenir"],
      ["djidji", 31, 50, 2, "avenir"], ["guide", 51, null, 3, "avenir"],
    ]);
    expect(ladder.map((r) => r.remaining)).toEqual([null, 7, null, null, null]);
    expect(stadeLadder("guide", 60).every((r) => r.remaining === null)).toBe(true);
    // Le stade ne recule jamais : un Détective à 18 lieux reste Détective.
    expect(stadeLadder("detective", 18)[1]!.state).toBe("passe");
  });
});

describe("communes", () => {
  it("range les quartiers dans leur commune", () => {
    expect(communeOf("Zone 4")).toBe("Marcory");
    expect(communeOf("marcory")).toBe("Marcory");
    expect(communeOf("Riviera Bonoumin")).toBe("Cocody");
    expect(communeOf("II Plateaux")).toBe("Cocody");
    expect(communeOf("Port-Bouët")).toBe("Port-Bouët");
    expect(communeOf("Yopougon")).toBe("Yopougon");
    expect(communeOf("Abidjan")).toBeNull();
    expect(communeOf("")).toBeNull();
    expect(communeOf(null)).toBeNull();
  });

  it("« Marcory · 2 sur 38 », sans rang : tes lieux, ceux qui attendent leur premier avis, les autres communes", () => {
    const places = [
      pl("cha", "Zone 4", ["asiatique"], 1), pl("sams", "Marcory", ["burger_pizza"], 0), pl("kaiten", "Zone 4", ["asiatique"], 0),
      pl("bouddha", "Marcory", ["asiatique"], 0), pl("kaja", "II Plateaux"), pl("texas", "Riviera 2"), pl("yop", "Yopougon"), pl("x", "Abidjan"),
    ];
    const verified = [{ place_id: "cha", first_at: "2026-11-18" }, { place_id: "kaja", first_at: "2026-11-22" }, { place_id: "sams", first_at: "2026-12-07" }];
    const s = communeSummary({ commune: "Marcory", places, verified });
    expect(s.total).toBe(4);
    expect(s.mine.map((v) => v.place_id)).toEqual(["sams", "cha"]);
    expect(s.waitingCount).toBe(2); // kaiten et bouddha ; sams est à toi
    expect(s.others).toEqual([{ commune: "Cocody", spawted: 1, total: 2 }]);
    expect(s.untouched).toEqual([{ commune: "Yopougon", spawted: 0, total: 1 }]);
    expect(homeCommune(null, places, verified)).toBe("Marcory");
    expect(homeCommune("Riviera 3", places, verified)).toBe("Cocody");
  });
});

describe("titres", () => {
  const places = new Map<string, ProgressPlace>([
    ["m1", pl("m1", "Yopougon", ["ivoirienne"], 2)], ["m2", pl("m2", "Yopougon", ["ivoirienne"], 9)],
    ["m3", pl("m3", "Yopougon", ["ivoirienne", "ouest_africaine"], 0)], ["cha", pl("cha", "Zone 4", ["asiatique"], 1)],
  ]);

  it("métriques du catalogue, avec les définitions du serveur ; rien si un lieu n'est pas lu", () => {
    const spawts = [visit("1", "m1", "2026-11-20T22:00:00Z", noted), visit("2", "cha", "2026-11-21T12:00:00Z"), visit("3", "m2", "2026-11-22T12:00:00Z", { ...noted, is_verified: false })];
    expect(catalogueMetrics(spawts, places)).toEqual({ premier_spawt: 2, avis_total: 2, types_cuisine: 2, communes_distinctes: 2, lieux_peu_avises: 2 });
    const unknown = catalogueMetrics([...spawts, visit("4", "ailleurs", "2026-11-23T12:00:00Z")], places);
    expect(unknown.types_cuisine).toBeNull();
    expect(unknown.premier_spawt).toBe(3);
  });

  it("badges locaux sur la qualité : visite vérifiée et avis complet ; « by night » de 21 h à 4 h", () => {
    const spawts = [
      visit("1", "m1", "2026-11-20T22:00:00Z", noted), visit("2", "m2", "2026-11-21T23:30:00Z", noted),
      visit("3", "m3", "2026-11-22T02:00:00Z", noted), // la nuit, dans la même commune : gagné
      visit("4", "m3", "2026-11-23T22:00:00Z", noted), // même lieu : compte une fois
      visit("5", "cha", "2026-11-24T22:00:00Z"), // sans avis : ne compte pas
    ];
    const badges = localBadges({ spawts, accountCreatedAt: CREATED, placesById: places, home: "Marcory" });
    expect(badges[0]).toEqual({ code: "maquis", commune: null, current: 3, threshold: 10, earned_at: null });
    expect(badges[1]).toEqual({ code: "by_night", commune: "Yopougon", current: 3, threshold: 3, earned_at: "2026-11-22T02:00:00Z" });
    expect(badges).toHaveLength(2);
    // Personne la nuit : la commune du Palais, à zéro.
    expect(localBadges({ spawts: [], accountCreatedAt: CREATED, placesById: places, home: "Marcory" })[1]).toMatchObject({ commune: "Marcory", current: 0 });
    // Avant SPAWT : rien ne compte.
    expect(localBadges({ spawts, accountCreatedAt: "2026-12-01T00:00:00Z", placesById: places, home: null })[0]!.current).toBe(0);
  });

  it("« À portée de fourchette » : le plus proche en proportion, jamais un titre gagné ni sans progression", () => {
    const t = [
      { key: "traversee", earned: false, current: 2, threshold: 5 }, { key: "calibre", earned: false, current: 3, threshold: 10 },
      { key: "premier", earned: true, current: 1, threshold: 1 }, { key: "pepites", earned: false, current: null, threshold: 5 },
      { key: "maquis", earned: false, current: 0, threshold: 10 },
    ];
    expect(closestTitle(t)!.key).toBe("traversee");
    expect(closestTitle([t[2]!, t[3]!, t[4]!])).toBeNull();
  });
});

describe("ton mois", () => {
  const places = new Map<string, ProgressPlace>([["cha", pl("cha", "Zone 4")], ["kaja", pl("kaja", "II Plateaux")], ["sams", pl("sams", "Zone 4")]]);
  const spawts = [
    visit("1", "cha", "2026-11-18T12:00:00Z"), visit("2", "kaja", "2026-11-22T12:00:00Z"), visit("3", "cha", "2026-11-30T23:59:00Z"),
    visit("4", "sams", "2026-12-07T12:00:00Z"), visit("5", "kaja", "2026-11-25T12:00:00Z", { is_verified: false }),
  ];
  it("lieux, passages et quartiers d'un mois", () => {
    expect(monthKeyOf("2026-11-30T23:59:00Z")).toBe("2026-11");
    expect(monthSummary(spawts, "2026-11", places, CREATED)).toEqual({ lieux: 2, passages: 4, quartiers: 2 });
    expect(monthPlaces(spawts, "2026-11", CREATED)).toEqual(["cha", "kaja"]);
    expect(monthPlaces(spawts, "2026-12", CREATED)).toEqual(["sams"]);
  });
  it("le premier mois n'a rien à comparer", () => {
    expect(isFirstMonth(CREATED, "2026-11")).toBe(true);
    expect(isFirstMonth(CREATED, "2026-12")).toBe(false);
    expect(previousMonthKey("2026-01")).toBe("2025-12");
    expect(previousMonthKey("2026-12")).toBe("2026-11");
  });
});

describe("buildTitles", () => {
  it("le serveur dit gagné, sinon la métrique locale ; les gagnés d'abord", () => {
    const items = buildTitles({
      unlocked: [{ badge_code: "premier_spawt", unlocked_at: "2026-11-18T12:00:00Z" }],
      catalogue: [{ code: "traversee", threshold: 5 }],
      metrics: { premier_spawt: 4, types_cuisine: 6, communes_distinctes: 2, avis_total: 3, lieux_peu_avises: null },
      local: [{ code: "maquis", commune: null, current: 2, threshold: 10, earned_at: null },
        { code: "by_night", commune: "Yopougon", current: 3, threshold: 3, earned_at: "2026-11-22T02:00:00Z" }],
    });
    expect(items.map((i) => [i.key, i.earned])).toEqual([
      ["premier_spawt", true], ["palais_diversifie", true], ["local:by_night:Yopougon", true],
      ["traversee", false], ["calibre", false], ["chasseur_de_pepites", false], ["local:maquis", false],
    ]);
    expect(items[0]!.earned_at).toBe("2026-11-18T12:00:00Z");
    expect(items[1]!.earned_at).toBeNull();
    expect(closestTitle(items)!.key).toBe("traversee");
  });
});
