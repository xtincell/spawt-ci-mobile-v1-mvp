// La Bande de la bêta 2 (`beta-social`) : logique pure.

import {
  bandeInviteUrl, canSendChoices, carnetPhrase, communeNeighborhoods, communeOf, crewVoteUrl, envieSections,
  formatBandeDate, formatNote, monthWindow, normalizeAccord, orderFil, orderVoices, palaisAccord, toggleChoice,
  tripleNote, type PalaisForAccord,
} from "../bande-social";
import { ABIDJAN_FALLBACK } from "../city";

const palais = (axes: [number, number, number, number, number], confidence_score: number): PalaisForAccord => ({
  axe_racines_horizons: axes[0], axe_taniere_nomade: axes[1], axe_exigeant_enthousiaste: axes[2],
  axe_foule_secret: axes[3], axe_maquis_table: axes[4], confidence_score,
});

describe("d'accord avec toi sur N axes sur 5", () => {
  // Le Palais réel d'Alexandre (lecture de la base pour la maquette) : Racines -0,4, Nomade 0,4,
  // Exigeant 0, Secret 0,4, Table 0,4 ; sa confiance était de 0,2.
  const alexandre = palais([-0.4, 0.4, 0, 0.4, 0.4], 0.31);
  const toi = palais([0.3, 0.4, 0.05, -0.2, 0.6], 0.5);

  it("compte un axe quand les deux lectures sont nettes et du même côté", () => {
    expect(palaisAccord(toi, alexandre)).toEqual([
      { axis: "taniere_nomade", pole: "pos" },
      { axis: "maquis_table", pole: "pos" },
    ]);
  });
  it("ne compte pas « Entre les deux » (moins de 0,1), même du même côté", () => {
    expect(palaisAccord(palais([0.05, 0, 0, 0, 0], 0.9), palais([0.5, 0, 0, 0, 0], 0.9))).toEqual([]);
    expect(palaisAccord(palais([-0.1, 0, 0, 0, 0], 0.9), palais([-0.9, 0, 0, 0, 0], 0.9))).toEqual([{ axis: "racines_horizons", pole: "neg" }]);
  });
  it("cinq axes d'accord au plus, dans l'ordre du Palais", () => {
    const a = palais([-0.5, -0.5, 0.5, 0.5, -0.5], 0.8);
    expect(palaisAccord(a, a)?.map((x) => x.axis)).toEqual(["racines_horizons", "taniere_nomade", "exigeant_enthousiaste", "foule_secret", "maquis_table"]);
  });
  it("pas de comparaison sous 0,3 de confiance, d'un côté comme de l'autre (le seuil du %)", () => {
    expect(palaisAccord(toi, palais([-0.4, 0.4, 0, 0.4, 0.4], 0.2))).toBeNull();
    expect(palaisAccord(palais([0.3, 0.4, 0, 0, 0.6], 0.29), alexandre)).toBeNull();
    expect(palaisAccord(toi, null)).toBeNull();
    expect(palaisAccord(toi, alexandre, 0.6)).toBeNull();
  });
  it("relit la réponse du serveur sans rien inventer", () => {
    expect(normalizeAccord({ ready: false })).toBeNull();
    expect(normalizeAccord(null)).toBeNull();
    expect(normalizeAccord({ ready: true, axes: [] })).toEqual([]);
    expect(normalizeAccord({ ready: true, axes: [
      { axis: "maquis_table", pole: "pos" }, { axis: "inconnu", pole: "pos" }, { axis: "taniere_nomade", pole: "x" },
      { axis: "taniere_nomade", pole: "neg" }, { axis: "taniere_nomade", pole: "pos" },
    ] })).toEqual([{ axis: "taniere_nomade", pole: "neg" }, { axis: "maquis_table", pole: "pos" }]);
  });
});

describe("le fil", () => {
  const item = (kind: "review" | "coup", id: string, created_at: string, spawter_id: string, place_id: string) =>
    ({ kind, id, created_at, spawter_id, place_id });
  const items = [
    item("review", "steph-1", "2026-10-09T10:00:00Z", "steph", "antika"),
    item("coup", "alex-coup", "2026-08-27T12:00:00Z", "alexandre", "kajazoma"),
    item("review", "alex-cha", "2026-12-01T18:00:00Z", "alexandre", "cha"),
    item("review", "steph-2", "2026-10-09T12:00:00Z", "steph", "antika"),
    item("review", "alex2-492", "2026-11-28T20:00:00Z", "alex", "492"),
  ];
  it("le plus récent d'abord, un seul avis par auteur et par lieu (le plus récent)", () => {
    expect(orderFil(items).map((i) => i.id)).toEqual(["alex-cha", "alex2-492", "steph-2", "alex-coup"]);
  });
  it("filtre les avis ou les coups de cœur, sans compteur", () => {
    expect(orderFil(items, "coup").map((i) => i.id)).toEqual(["alex-coup"]);
    expect(orderFil(items, "review").map((i) => i.id)).toEqual(["alex-cha", "alex2-492", "steph-2"]);
  });
  it("un même élément reçu deux fois n'apparaît qu'une fois ; à date égale, l'identifiant départage", () => {
    const twice = [item("review", "b", "2026-12-01T00:00:00Z", "x", "p1"), item("review", "b", "2026-12-01T00:00:00Z", "x", "p1"),
      item("coup", "a", "2026-12-01T00:00:00Z", "y", "p2")];
    expect(orderFil(twice).map((i) => i.id)).toEqual(["b", "a"]);
  });
  it("la note s'écrit avec une virgule, la triple note seulement complète", () => {
    expect(formatNote(3.66)).toBe("3,7");
    expect(formatNote(5)).toBe("5,0");
    expect(formatNote(0)).toBeNull();
    expect(formatNote(null)).toBeNull();
    expect(tripleNote({ note_cuisine: 4, note_cadre: 4, note_service: 3 })).toEqual([4, 4, 3]);
    expect(tripleNote({ note_cuisine: 4, note_cadre: null, note_service: 3 })).toBeNull();
  });
  it("les dates : « 1er déc. », « 28 nov. », avec l'année sur l'avis", () => {
    const words = { first: "1er", months: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."] };
    expect(formatBandeDate("2026-12-01T18:00:00Z", words)).toBe("1er déc.");
    expect(formatBandeDate("2026-11-28T20:00:00Z", words)).toBe("28 nov.");
    expect(formatBandeDate("2026-12-01T18:00:00Z", words, true)).toBe("1er déc. 2026");
    expect(formatBandeDate("pas une date", words)).toBe("");
  });
});

describe("décider ensemble", () => {
  it("les envies en commun d'abord, puis celles de l'autre, puis les tiennes", () => {
    // Scénario de la maquette : Madame Antika est dans les envies d'Alexandre et de Steph.
    const s = envieSections("toi", {
      toi: ["sams", "kaiten"],
      alexandre: ["antika"],
      steph: ["kaiten", "sams", "lgr", "texas", "antika", "bushman"],
    }, ["alexandre", "steph"]);
    expect(s.commun).toEqual([
      { place_id: "sams", who: ["toi", "steph"] },
      { place_id: "kaiten", who: ["toi", "steph"] },
      { place_id: "antika", who: ["alexandre", "steph"] },
    ]);
    expect(s.others).toEqual([{ spawter_id: "steph", places: ["lgr", "texas", "bushman"] }]);
    expect(s.mine).toEqual([]);
  });
  it("les plus partagées en tête ; un lieu n'apparaît qu'une fois", () => {
    const s = envieSections("me", { me: ["a", "b"], x: ["b", "c", "c"], y: ["b", "c", "d"] }, ["x", "y", "me"]);
    expect(s.commun.map((c) => [c.place_id, c.who.length])).toEqual([["b", 3], ["c", 2]]);
    expect(s.others).toEqual([{ spawter_id: "y", places: ["d"] }]);
    expect(s.mine).toEqual(["a"]);
  });
  it("seul : tes envies, sans section vide", () => {
    expect(envieSections("me", { me: ["a"] }, [])).toEqual({ commun: [], others: [], mine: ["a"] });
  });
  it("de 2 à 4 lieux : le cinquième est refusé, décocher reste possible", () => {
    let sel: string[] = [];
    for (const id of ["a", "b", "c", "d"]) sel = toggleChoice(sel, id).selected;
    expect(toggleChoice(sel, "e")).toEqual({ selected: ["a", "b", "c", "d"], refused: true });
    expect(toggleChoice(sel, "b")).toEqual({ selected: ["a", "c", "d"], refused: false });
    expect(canSendChoices(["a"])).toBe(false);
    expect(canSendChoices(["a", "b"])).toBe(true);
    expect(canSendChoices(sel)).toBe(true);
  });
  it("le vote part par un lien https vers le site", () => {
    expect(crewVoteUrl(" bq7kz ")).toBe("https://spawt.online/vote/BQ7KZ");
  });
});

describe("les voix de ta commune", () => {
  it("des visages dans l'ordre alphabétique, sans doublon : ni rang ni nombre", () => {
    const v = (id: string, display_name: string) => ({ spawter_id: id, display_name, avatar_url: null });
    expect(orderVoices([v("2", "Steph"), v("1", "alexandre"), v("3", "Élodie"), v("2", "Steph")]).map((x) => x.display_name))
      .toEqual(["alexandre", "Élodie", "Steph"]);
  });
  it("trouve la commune d'un quartier déclaré ou d'un lieu", () => {
    const communes = ABIDJAN_FALLBACK.communes;
    expect(communeOf("Cocody Riviera", communes)).toBe("cocody");
    expect(communeOf("Zone 4", communes)).toBe("marcory");
    expect(communeOf("marcory", communes)).toBe("marcory");
    expect(communeOf("Port-Bouët", communes)).toBe("port_bouet");
    expect(communeOf("Quelque part", communes)).toBeNull();
    expect(communeOf("", communes)).toBeNull();
    expect(communeNeighborhoods("marcory", "Marcory")).toEqual(expect.arrayContaining(["Marcory", "Zone 4", "Biétry"]));
  });
  it("le mois en cours, du 1er au 1er du mois suivant", () => {
    expect(monthWindow(new Date("2026-12-10T12:00:00Z"))).toEqual({
      from: "2026-12-01T00:00:00.000Z", to: "2027-01-01T00:00:00.000Z", month: 11, year: 2026,
    });
  });
});

describe("inviter et les choix du Chat", () => {
  it("le lien porte ton code s'il existe, jamais un code inventé", () => {
    expect(bandeInviteUrl("AB12CD")).toBe("https://spawt.online/?ref=AB12CD");
    expect(bandeInviteUrl(null)).toBe("https://spawt.online");
    expect(bandeInviteUrl("trop-long-pour-un-code")).toBe("https://spawt.online");
  });
  it("la phrase d'un carnet sans ses notes de fabrication", () => {
    expect(carnetPhrase("Édition exploration · Deux premières pistes pour ouvrir son carnet ivoirien, une sortie à la fois. Couverture illustrée."))
      .toBe("Deux premières pistes pour ouvrir son carnet ivoirien, une sortie à la fois.");
    expect(carnetPhrase("Édition exploration · Trois adresses, trois envies à comparer en Zone 4. Couverture illustrée ; pas un itinéraire."))
      .toBe("Trois adresses, trois envies à comparer en Zone 4.");
    expect(carnetPhrase("Une phrase simple.")).toBe("Une phrase simple.");
    expect(carnetPhrase(null)).toBe("");
  });
});
