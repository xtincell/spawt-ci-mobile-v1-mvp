// Duel du Palais (bêta 2) : catégorie tirée de la triple note, insertion dichotomique, poids.

import {
  applyDuelToPalais, currentOpponent, duelCategory, duelRecords, duelWeight, enterTop, MAX_DUELS, planDuels, playDuel,
  sharedGenre, topAfterDuels, topNotes, DUEL_WEIGHT, DUEL_WEIGHT_UNVERIFIED, type DuelPlace, type DuelPlan, type TopEntry,
} from "../palais-duel";
import type { UserPalais } from "../../types/palais";
import type { PlaceAdn } from "../../types/place";

describe("duelCategory", () => {
  it("tire la catégorie de la moyenne des trois notes", () => {
    expect(duelCategory({ note_cuisine: 5, note_cadre: 5, note_service: 4 })).toBe("lourd");
    expect(duelCategory({ note_cuisine: 4, note_cadre: 4, note_service: 3 })).toBe("lourd"); // 3,67
    expect(duelCategory({ note_cuisine: 4, note_cadre: 3, note_service: 3 })).toBe("ca_va"); // 3,33
    expect(duelCategory({ note_cuisine: 3, note_cadre: 3, note_service: 2 })).toBe("ca_va"); // 2,67
    expect(duelCategory({ note_cuisine: 2, note_cadre: 3, note_service: 2 })).toBe("bof"); // 2,33
    expect(duelCategory({ note_cuisine: 1, note_cadre: 1, note_service: 1 })).toBe("bof");
  });
  it("garde la note unique d'un avis de la 63, sinon aucune catégorie", () => {
    expect(duelCategory({ note_etoiles: 4 })).toBe("lourd");
    expect(duelCategory({ note_etoiles: 3 })).toBe("ca_va");
    expect(duelCategory({ note_cuisine: 4, note_cadre: null, note_service: 4 })).toBeNull();
    expect(duelCategory({})).toBeNull();
    expect(duelCategory({ note_cuisine: 7, note_cadre: 4, note_service: 4 })).toBeNull();
  });
});

describe("sharedGenre", () => {
  it("rend le premier genre commun, jamais « autre »", () => {
    expect(sharedGenre(["fusion", "asiatique"], ["asiatique", "fusion"])).toBe("fusion");
    expect(sharedGenre(["autre"], ["autre"])).toBeNull();
    expect(sharedGenre(["ivoirienne"], ["libanaise"])).toBeNull();
  });
});

const place = (place_id: string, category: DuelPlace["category"] = "lourd", cuisine: DuelPlace["cuisine"] = ["asiatique"], at = "2026-12-01T12:00:00Z"): DuelPlace =>
  ({ place_id, category, cuisine, at });

describe("planDuels", () => {
  it("pas de duel sans autre lieu du même genre dans la même catégorie", () => {
    const spawted = [place("burger", "lourd", ["burger_pizza"]), place("thai", "bof")];
    expect(planDuels({ place: place("cha"), top: [], spawted })).toBeNull();
    expect(planDuels({ place: place("cha", null), top: [], spawted: [place("kaja")] })).toBeNull();
  });

  it("premier duel d'un genre : contre le lieu noté le plus récent, un seul duel", () => {
    const spawted = [place("kaja", "lourd", ["asiatique"], "2026-11-22T12:00:00Z"), place("sushi", "lourd", ["asiatique"], "2026-12-05T12:00:00Z")];
    const plan = planDuels({ place: place("cha"), top: [], spawted })!;
    expect(plan.seed).toBe("sushi");
    expect(plan.total).toBe(1);
    expect(currentOpponent(plan)).toBe("sushi");
    const won = playDuel(plan, "won");
    expect(won.done).toBe(true);
    expect(topAfterDuels([], won)).toEqual([{ place_id: "cha", category: "lourd" }, { place_id: "sushi", category: "lourd" }]);
    expect(topAfterDuels([], playDuel(plan, "lost")).map((e) => e.place_id)).toEqual(["sushi", "cha"]);
    expect(topAfterDuels([], playDuel(plan, "tie"))).toEqual([]);
  });

  const pool = ["a", "b", "c", "d", "e", "f", "g"];
  const top: TopEntry[] = [
    ...pool.map((id) => ({ place_id: id, category: "lourd" as const })),
    { place_id: "z", category: "ca_va" },
  ];
  const spawted = [...pool.map((id) => place(id)), place("z", "ca_va")];

  it("insertion dichotomique : trois duels pour sept lieux, au milieu d'abord", () => {
    let plan: DuelPlan = planDuels({ place: place("cha"), top, spawted })!;
    expect(plan.pool).toEqual(pool);
    expect(plan.total).toBe(3);
    expect(currentOpponent(plan)).toBe("d");
    plan = playDuel(plan, "lost"); // derrière d
    expect(currentOpponent(plan)).toBe("f");
    plan = playDuel(plan, "won"); // devant f
    expect(currentOpponent(plan)).toBe("e");
    plan = playDuel(plan, "won"); // devant e
    expect(plan.done).toBe(true);
    expect(plan.played).toHaveLength(3);
    expect(topAfterDuels(top, plan).map((e) => e.place_id)).toEqual(["a", "b", "c", "d", "cha", "e", "f", "g", "z"]);
  });

  it("le meilleur et le dernier", () => {
    let best = planDuels({ place: place("cha"), top, spawted })!;
    while (!best.done) best = playDuel(best, "won");
    expect(topAfterDuels(top, best)[0]!.place_id).toBe("cha");
    let worst = planDuels({ place: place("cha"), top, spawted })!;
    while (!worst.done) worst = playDuel(worst, "lost");
    // Dernier des « Lourd », avant les « Ça va ».
    expect(topAfterDuels(top, worst).map((e) => e.place_id).slice(-2)).toEqual(["cha", "z"]);
  });

  it.each(["tie", "pass"] as const)("abstention (%s) : ni déplacement, ni entrée, ni préférence transmise", (outcome) => {
    for (const id of ["cha", "a", "g"]) {
      const plan = playDuel(planDuels({ place: place(id), top, spawted })!, outcome);
      expect(plan.done).toBe(true);
      expect(plan.played).toEqual([]);
      expect(topAfterDuels(top, plan)).toEqual(top);
      expect(duelRecords(plan, { spawtId: null, verified: () => true, now: new Date(), ids: () => "id" })).toEqual([]);
    }
  });

  it("après un choix, l'hésitation conserve le rang déjà compatible avec ce choix", () => {
    const won = playDuel(planDuels({ place: place("a"), top, spawted })!, "won");
    expect(won.done).toBe(false);
    const tied = playDuel(won, "tie");
    expect(tied).toEqual({ ...won, done: true });
    expect(topAfterDuels(top, tied)).toEqual(top);
  });

  it("« Passer » d'emblée : le lieu n'entre pas dans le top ; en route : au plus bas de ce qui est su", () => {
    const passed = playDuel(planDuels({ place: place("cha"), top, spawted })!, "pass");
    expect(passed.done).toBe(true);
    expect(topAfterDuels(top, passed).some((e) => e.place_id === "cha")).toBe(false);
    const half = playDuel(playDuel(planDuels({ place: place("cha"), top, spawted })!, "won"), "pass"); // devant d, puis passer
    expect(topAfterDuels(top, half).map((e) => e.place_id).indexOf("cha")).toBe(3); // juste devant d
  });

  it("quatre duels au plus, même pour un long top", () => {
    const long = Array.from({ length: 40 }, (_, i) => `p${i}`);
    const t = long.map((id) => ({ place_id: id, category: "lourd" as const }));
    let plan = planDuels({ place: place("cha"), top: t, spawted: long.map((id) => place(id)) })!;
    expect(plan.total).toBe(MAX_DUELS);
    let n = 0;
    while (!plan.done) { plan = playDuel(plan, n % 2 ? "won" : "lost"); n += 1; }
    expect(n).toBe(MAX_DUELS);
    expect(topAfterDuels(t, plan)).toHaveLength(41);
  });

  it("un lieu revu est retiré puis réinséré", () => {
    const again = planDuels({ place: place("c"), top, spawted })!;
    expect(again.pool).not.toContain("c");
    let p = again;
    while (!p.done) p = playDuel(p, "won");
    const next = topAfterDuels(top, p);
    expect(next.filter((e) => e.place_id === "c")).toHaveLength(1);
    expect(next[0]!.place_id).toBe("c");
  });

  it("un lieu sans adversaire entre à la fin de sa catégorie", () => {
    expect(enterTop(top, { place_id: "new", category: "lourd" }).map((e) => e.place_id).slice(-2)).toEqual(["new", "z"]);
    expect(enterTop(top, { place_id: "new", category: "bof" }).at(-1)!.place_id).toBe("new");
  });
});

describe("poids et Palais", () => {
  const palais = { spawter_id: "s", axe_racines_horizons: 0, axe_taniere_nomade: 0, axe_exigeant_enthousiaste: 0, axe_foule_secret: 0,
    axe_maquis_table: 0, confidence_score: 0.2, dominant_axes: null } as unknown as UserPalais;
  const adn = (o: Partial<PlaceAdn>): PlaceAdn => ({ place_id: "p", axe_local_international: 0, axe_informel_etabli: 0, axe_budget_premium: 0,
    axe_populaire_prive: 0, axe_decontracte_habille: 0, confidence_score: 1, total_reviews: 0, sample_size: 0, ...o } as PlaceAdn);

  it("un duel sans visite vérifiée compte moitié", () => {
    expect(duelWeight(true)).toBe(DUEL_WEIGHT);
    expect(duelWeight(false)).toBe(DUEL_WEIGHT_UNVERIFIED);
    expect(DUEL_WEIGHT_UNVERIFIED).toBe(DUEL_WEIGHT / 2);
  });

  it("le gagnant pousse le Palais vers son ADN, deux fois moins sans visite vérifiée", () => {
    const winner = adn({ axe_local_international: 0.8 });
    const full = applyDuelToPalais({ current: palais, unique_spots: 0, winnerAdn: winner, verified: true });
    const half = applyDuelToPalais({ current: palais, unique_spots: 0, winnerAdn: winner, verified: false });
    expect(full.didUpdate).toBe(true);
    expect(full.palais.axe_racines_horizons).toBeGreaterThan(0);
    expect(full.palais.axe_racines_horizons).toBeCloseTo(2 * half.palais.axe_racines_horizons, 6);
    expect(full.palais.axe_racines_horizons).toBeLessThanOrEqual(DUEL_WEIGHT);
  });

  it("un ADN neutre ne pousse rien", () => {
    const r = applyDuelToPalais({ current: palais, unique_spots: 3, winnerAdn: adn({}), verified: true });
    expect(r.didUpdate).toBe(false);
    expect(r.palais).toBe(palais);
  });
});

describe("duelRecords et topNotes", () => {
  it("garde chaque duel joué avec son gagnant et son poids", () => {
    const t: TopEntry[] = [{ place_id: "kaja", category: "lourd" }, { place_id: "sams", category: "lourd" }];
    let plan = planDuels({ place: place("cha"), top: t, spawted: [place("kaja"), place("sams")] })!;
    plan = playDuel(plan, "won");
    if (!plan.done) plan = playDuel(plan, "tie");
    let n = 0;
    const records = duelRecords(plan, { spawtId: "sp1", verified: (o) => o === "sams", now: new Date("2026-12-10T10:00:00Z"), ids: () => `id${++n}` });
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ place_a: "cha", place_b: "sams", winner: "cha", verified: true, weight: DUEL_WEIGHT, category: "lourd", genre: "asiatique" });
    const notes = topNotes(topAfterDuels(t, plan), records);
    expect(notes.cha).toEqual({ kind: "devant", other: "sams" });
    expect(notes.sams).toEqual({ kind: "derriere", other: "cha" });
  });
});
