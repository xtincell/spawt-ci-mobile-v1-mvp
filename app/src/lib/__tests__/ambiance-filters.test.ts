// Bêta 1 — puces de l'accueil : « Ouvert maintenant », « Ça ferme tard » et les ambiances.
import { AMBIANCES } from "../ambiances";
import {
  HOME_CHIP_ORDER,
  OPEN_NOW,
  analyseZero,
  closesLateAt,
  filterByChips,
  joinList,
  placeHasChip,
  visibleChips,
  zeroTiles,
  type ChipCandidate,
  type PlaceAmbianceMap,
} from "../ambiance-filters";
import type { DayOfWeek, OpeningSlot } from "../../types/place";

type Hours = Partial<Record<DayOfWeek, OpeningSlot[]>>;
const DAYS: DayOfWeek[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const every = (...slots: [string, string][]): Hours =>
  Object.fromEntries(DAYS.map((d) => [d, slots.map(([open, close]) => ({ open, close }))]));
/** Ouvert à toute heure (deux créneaux, le second passe minuit) : donc aussi « tard ». */
const ALWAYS = every(["00:00", "12:00"], ["12:00", "00:00"]);
const NEVER: Hours = Object.fromEntries(DAYS.map((d) => [d, []]));
const place = (id: string, hours: Hours | null = ALWAYS): ChipCandidate => ({ place: { id, hours } });

// Le 09/12/2026 est un mercredi.
const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m);
const WED_20H = at(9, 20);

// Horaires du Chā relevés en base le 09/12/2026 (lundi fermé, 23 h le vendredi et le samedi).
const LE_CHA: Hours = {
  mon: [],
  tue: [{ open: "12:00", close: "22:00" }],
  wed: [{ open: "12:00", close: "22:00" }],
  thu: [{ open: "12:00", close: "22:00" }],
  fri: [{ open: "12:00", close: "23:00" }],
  sat: [{ open: "12:00", close: "23:00" }],
  sun: [{ open: "12:00", close: "22:00" }],
};

describe("« Ça ferme tard » : minuit ou après, ce soir", () => {
  it("22 h, 23 h et 23 h 30 ne sont pas tard ; 23 h 59 et minuit le sont", () => {
    expect(closesLateAt(LE_CHA, WED_20H)).toBe(false);
    expect(closesLateAt(LE_CHA, at(11, 20))).toBe(false); // vendredi, 23 h
    expect(closesLateAt(every(["12:00", "23:30"]), WED_20H)).toBe(false);
    expect(closesLateAt(every(["12:00", "23:59"]), WED_20H)).toBe(true);
    expect(closesLateAt(every(["18:00", "00:00"]), WED_20H)).toBe(true);
  });

  it("un créneau qui passe minuit ferme tard, et compte encore pour la nuit d'après", () => {
    const friday = { ...NEVER, fri: [{ open: "19:00", close: "02:00" }] };
    expect(closesLateAt(friday, at(11, 21))).toBe(true); // vendredi soir
    expect(closesLateAt(friday, at(12, 1, 30))).toBe(true); // samedi 1 h 30 : encore la soirée du vendredi
    expect(closesLateAt(friday, at(12, 7))).toBe(false); // samedi matin : la soirée du samedi est fermée
    expect(closesLateAt(friday, at(10, 21))).toBe(false); // jeudi soir : fermé
  });

  it("un jour fermé, des horaires absents, malformés ou de durée nulle ne disent rien", () => {
    expect(closesLateAt(LE_CHA, at(14, 20))).toBe(false); // lundi, fermé
    expect(closesLateAt(null, WED_20H)).toBe(false);
    expect(closesLateAt(undefined, WED_20H)).toBe(false);
    expect(closesLateAt({}, WED_20H)).toBe(false);
    expect(closesLateAt(every(["18:00", "25:00"]), WED_20H)).toBe(false);
    expect(closesLateAt(every(["00:00", "00:00"]), WED_20H)).toBe(false);
  });
});

describe("une puce, un lieu", () => {
  const ambiances: PlaceAmbianceMap = { a: ["terrasse"] };
  it("« Ouvert maintenant » suit isOpenAt, y compris après minuit", () => {
    const friday = place("f", { ...NEVER, fri: [{ open: "19:00", close: "02:00" }] });
    expect(placeHasChip(friday, OPEN_NOW, ambiances, at(12, 1))).toBe(true);
    expect(placeHasChip(friday, OPEN_NOW, ambiances, at(12, 3))).toBe(false);
    expect(placeHasChip(place("x", LE_CHA), OPEN_NOW, ambiances, at(14, 13))).toBe(false); // lundi
  });
  it("une ambiance vient de la vue, jamais des horaires ; « ferme-tard » vient des horaires seulement", () => {
    expect(placeHasChip(place("a"), "terrasse", ambiances, WED_20H)).toBe(true);
    expect(placeHasChip(place("b"), "terrasse", ambiances, WED_20H)).toBe(false);
    expect(placeHasChip(place("a", NEVER), "ferme-tard", { a: ["ferme-tard"] }, WED_20H)).toBe(false);
  });
});

describe("filtrer la liste de l'accueil", () => {
  const ranked = [place("a"), place("b", NEVER), place("c"), place("d")];
  const ambiances: PlaceAmbianceMap = { a: ["terrasse", "calme"], b: ["terrasse"], c: ["calme"], d: ["terrasse"] };

  it("sans puce, la liste reste la même (même référence)", () => {
    expect(filterByChips(ranked, [], ambiances, WED_20H)).toBe(ranked);
  });
  it("les puces se cumulent et l'ordre de la liste est gardé", () => {
    expect(filterByChips(ranked, ["terrasse"], ambiances, WED_20H).map((p) => p.place.id)).toEqual(["a", "b", "d"]);
    expect(filterByChips(ranked, ["terrasse", OPEN_NOW], ambiances, WED_20H).map((p) => p.place.id)).toEqual(["a", "d"]);
    expect(filterByChips(ranked, ["terrasse", "calme"], ambiances, WED_20H).map((p) => p.place.id)).toEqual(["a"]);
  });
});

describe("les puces montrées", () => {
  it("l'ordre de la rangée couvre « Ouvert maintenant » et les dix ambiances, une fois chacune", () => {
    expect(HOME_CHIP_ORDER[0]).toBe(OPEN_NOW);
    expect([...HOME_CHIP_ORDER].sort()).toEqual([OPEN_NOW, ...AMBIANCES.map((a) => a.code)].sort());
  });
  it("une puce qu'aucun lieu ne porte n'apparaît pas ; une puce allumée reste pour qu'on l'éteigne", () => {
    const candidates = [place("a", LE_CHA), place("b", LE_CHA)];
    const ambiances: PlaceAmbianceMap = { a: ["terrasse"], b: ["maquis", "terrasse"] };
    expect(visibleChips(candidates, [], ambiances, WED_20H)).toEqual([OPEN_NOW, "maquis", "terrasse"]);
    // Mercredi 23 h : tout est fermé, rien ne ferme tard ; « Ouvert maintenant » disparaît…
    expect(visibleChips(candidates, [], ambiances, at(9, 23))).toEqual(["maquis", "terrasse"]);
    // … sauf si elle est allumée.
    expect(visibleChips(candidates, [OPEN_NOW, "calme"], ambiances, at(9, 23))).toEqual([OPEN_NOW, "maquis", "terrasse", "calme"]);
  });
  it("sans la vue (migration pas appliquée), seules les puces des horaires restent", () => {
    expect(visibleChips([place("a"), place("b", LE_CHA)], [], {}, WED_20H)).toEqual([OPEN_NOW, "ferme-tard"]);
  });
});

describe("état zéro : le Chat dit pourquoi, les tuiles disent quoi retirer", () => {
  it("rien d'ouvert à cette heure", () => {
    const z = analyseZero([place("a", NEVER), place("b", NEVER)], [OPEN_NOW], {}, WED_20H);
    expect(z.reason).toBe("nothing_open");
    expect(z.wishes).toEqual([]);
    expect(z.exits).toEqual([{ chip: OPEN_NOW, places: 2 }]);
    expect(zeroTiles(z, 1)).toEqual([OPEN_NOW]);
  });

  it("des lieux réunissent ces envies mais sont fermés : « Ouvert » passe devant", () => {
    // A : terrasse + tête-à-tête, fermé ; B : terrasse, ouvert ; C : ouvert, sans ambiance.
    const candidates = [place("A", NEVER), place("B"), place("C")];
    const ambiances: PlaceAmbianceMap = { A: ["terrasse", "tete-a-tete"], B: ["terrasse"] };
    const active = [OPEN_NOW, "terrasse", "tete-a-tete"] as const;
    expect(filterByChips(candidates, active, ambiances, WED_20H)).toEqual([]);
    const z = analyseZero(candidates, active, ambiances, WED_20H);
    expect(z.reason).toBe("closed");
    expect(z.wishes).toEqual(["terrasse", "tete-a-tete"]);
    expect(z.exits).toEqual([
      { chip: OPEN_NOW, places: 1 },
      { chip: "tete-a-tete", places: 1 },
      { chip: "terrasse", places: 0 },
    ]);
    expect(zeroTiles(z, active.length)).toEqual([OPEN_NOW, "tete-a-tete", "all"]);
  });

  it("aucun lieu ne réunit ces envies : la dernière touchée d'abord à égalité", () => {
    const candidates = [place("A"), place("B")];
    const ambiances: PlaceAmbianceMap = { A: ["terrasse"], B: ["tete-a-tete"] };
    const z = analyseZero(candidates, ["terrasse", "tete-a-tete"], ambiances, WED_20H);
    expect(z.reason).toBe("together");
    expect(z.exits.map((e) => e.chip)).toEqual(["tete-a-tete", "terrasse"]);
    expect(zeroTiles(z, 2)).toEqual(["tete-a-tete", "terrasse", "all"]);
  });

  it("une seule envie que plus personne ne porte", () => {
    const z = analyseZero([place("A")], ["calme"], {}, WED_20H);
    expect(z.reason).toBe("single");
    expect(zeroTiles(z, 1)).toEqual(["calme"]);
  });

  it("quand retirer une seule puce ne suffit pas, il reste « Tout retirer »", () => {
    const candidates = [place("A"), place("B"), place("C")];
    const ambiances: PlaceAmbianceMap = { A: ["terrasse"], B: ["calme"], C: ["maquis"] };
    const z = analyseZero(candidates, ["terrasse", "calme", "maquis"], ambiances, WED_20H);
    expect(z.reason).toBe("together");
    expect(z.exits.every((e) => e.places === 0)).toBe(true);
    expect(zeroTiles(z, 3)).toEqual(["all"]);
  });
});

it("une liste à la française", () => {
  expect(joinList([], "et")).toBe("");
  expect(joinList(["a"], "et")).toBe("a");
  expect(joinList(["a", "b"], "et")).toBe("a et b");
  expect(joinList(["a", "b", "c"], "et")).toBe("a, b et c");
});
