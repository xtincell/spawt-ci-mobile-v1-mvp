import { describe, expect, it } from "vitest";
import jardin from "./jardin.fixture.json";
import { dashboardSnapshot, isLate, overviewOf, readWorkspaceData, reviewsForPeriod, themesOf } from "./logic";

// Le Jardin, espace fictif tel que Pro le crée (spawt-pro/src/model.js, `seed`).
const seed = () => structuredClone(jardin) as Record<string, unknown> & { activity?: unknown; actions: { status: string }[]; programs: Record<string, unknown>[] };

describe("calculs repris du dashboard de Pro (mêmes cas que dashboardModel.test.js)", () => {
  it("spawts, personnes distinctes et retours : dénominateurs distincts, historique compris", () => {
    const raw = seed();
    raw.activity = { through: "2026-11-04", spawts: [
      { id: "old", personId: "A", date: "2026-10-01" },
      { id: "a", personId: "A", date: "2026-10-29" },
      { id: "b", personId: "B", date: "2026-10-30" },
      { id: "c", personId: "B", date: "2026-11-01" },
      { id: "d", personId: "C", date: "2026-11-04" },
      { id: "future", personId: "D", date: "2026-11-05" },
      { id: "d", personId: "C", date: "2026-11-04" },
    ].reverse() };
    const s = dashboardSnapshot(readWorkspaceData(raw), 7);
    expect(s.start).toBe("2026-10-29");
    expect(s.spawts).toBe(4);
    expect(s.unique).toBe(3);
    expect(s.returning).toBe(2);
    expect(s.returnRate).toBe(67);
    expect(s.daily.reduce((sum, d) => sum + d.total, 0)).toBe(4);
    expect(s.daily.reduce((sum, d) => sum + d.returning, 0)).toBe(2);
  });

  it("les améliorations en cours et les programmes publiés à venir guident les recommandations", () => {
    const raw = seed();
    raw.actions[0].status = "Terminé";
    raw.programs[0].status = "En pause";
    raw.programs.push({ ...raw.programs[0], id: "old", date: "2026-10-01", status: "Publié" });
    const s = dashboardSnapshot(readWorkspaceData(raw));
    expect(s.weakest?.key).toBe("service");
    expect(s.attention).toHaveLength(2);
    expect(s.actions).toHaveLength(2);
    expect(s.priority).toBeUndefined();
    expect(s.upcoming[0].id).toBe("p3");
    expect(s.profiles.some((p) => p.id === "awa")).toBe(true);
  });

  it("activité absente et activité vide restent distinctes, sans taux ni note inventés", () => {
    const raw = seed();
    delete raw.activity;
    Object.assign(raw, { reviews: [], actions: [], programs: [], menu: [] });
    let s = dashboardSnapshot(readWorkspaceData(raw));
    expect(s.hasActivity).toBe(false);
    expect(s.returnRate).toBeNull();
    expect(s.ratings.every((r) => r.value === null)).toBe(true);
    expect(s.priority).toBeUndefined();
    expect(s.readiness.find((r) => r.label === "Menu & tarifs")?.ready).toBe(false);
    raw.activity = { through: "2026-11-04", spawts: [] };
    s = dashboardSnapshot(readWorkspaceData(raw));
    expect(s.hasActivity).toBe(true);
    expect(s.spawts).toBe(0);
    expect(s.returnRate).toBeNull();
  });
});

describe("lecture d'un espace", () => {
  it("lit le Jardin tel que Pro l'enregistre", () => {
    const data = readWorkspaceData(jardin);
    expect(data.place.name).toBe("Le Jardin");
    expect(data.place.hours).toHaveLength(7);
    expect(data.menu.map((m) => m.price)).toEqual([6500, 12000, 10000, 4500]);
    expect(data.reviews).toHaveLength(6);
    expect(data.activity?.through).toBe("2026-11-04");
  });

  it("un contenu abîmé devient vide, jamais une valeur inventée", () => {
    const data = readWorkspaceData({
      place: { name: 42, tastes: ["Brunch", 3, ""], hours: "lundi" },
      menu: [{ name: "Plat", price: "abc" }, "pas un plat"],
      reviews: [{ name: "Awa", cuisine: 9, cadre: "4", service: null, date: "hier" }],
      replies: { awa: "Merci", koffi: 12 },
      activity: { through: "pas une date", spawts: [{ id: "x", date: "2026-11-01", personId: "p" }, { id: "y" }] },
    });
    expect(data.place.name).toBe("");
    expect(data.place.tastes).toEqual(["Brunch"]);
    expect(data.place.hours).toEqual([]);
    expect(data.menu).toHaveLength(1);
    expect(data.menu[0].price).toBeNull();
    expect(data.reviews[0]).toMatchObject({ cuisine: null, cadre: 4, service: null, date: "" });
    expect(data.replies).toEqual({ awa: "Merci" });
    expect(data.activity).toEqual({ through: "2026-11-04", spawts: [{ id: "x", date: "2026-11-01", personId: "p" }] });
    expect(readWorkspaceData(null).activity).toBeNull();
  });
});

describe("retours, thèmes et vue d'ensemble", () => {
  it("filtre les retours par période à partir de la date de l'espace", () => {
    const data = readWorkspaceData(jardin);
    expect(reviewsForPeriod(data, "7").map((r) => r.id)).toEqual(["sara", "moussa", "ines"]);
    expect(reviewsForPeriod(data, "30").map((r) => r.id)).toEqual(["sara", "moussa", "ines", "koffi", "awa"]);
    expect(reviewsForPeriod(data, "all")).toHaveLength(6);
    expect(themesOf(reviewsForPeriod(data, "30"))[0]).toEqual(["Attente", 2]);
  });

  it("résume un espace pour repérer ceux qui ont besoin d'aide", () => {
    const row = overviewOf(readWorkspaceData(jardin));
    expect(row.through).toBe("2026-11-04");
    expect(row.spawts).toBeGreaterThan(0);
    expect(row.weakest?.key).toBe("service");
    expect(row.openActions).toBe(3);
    expect(row.lateActions).toBe(0);
    expect(row.nextProgram?.id).toBe("p1");
    expect(row.missing).toEqual([]);
  });

  it("une amélioration en retard est non terminée et échue à la date de l'espace", () => {
    const base = { id: "a", title: "t", category: "Service", source: "", note: "" };
    expect(isLate({ ...base, date: "2026-11-01", status: "À faire" }, "2026-11-04")).toBe(true);
    expect(isLate({ ...base, date: "2026-11-01", status: "Terminé" }, "2026-11-04")).toBe(false);
    expect(isLate({ ...base, date: "2026-11-04", status: "En cours" }, "2026-11-04")).toBe(false);
    expect(isLate({ ...base, date: "", status: "À faire" }, "2026-11-04")).toBe(false);
  });
});
