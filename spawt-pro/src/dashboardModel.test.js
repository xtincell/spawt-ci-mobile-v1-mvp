import test from "node:test";
import assert from "node:assert/strict";
import { seed } from "./model.js";
import { dashboardSnapshot } from "./dashboardModel.js";

test("spawts, distinct people and returners use different denominators and include prior history", () => {
  const data = structuredClone(seed);
  data.activity = { through: "2026-11-04", spawts: [
    { id: "old", personId: "A", date: "2026-10-01" },
    { id: "a", personId: "A", date: "2026-10-29" },
    { id: "b", personId: "B", date: "2026-10-30" },
    { id: "c", personId: "B", date: "2026-11-01" },
    { id: "d", personId: "C", date: "2026-11-04" },
    { id: "future", personId: "D", date: "2026-11-05" },
    { id: "d", personId: "C", date: "2026-11-04" },
  ].reverse() };
  const s = dashboardSnapshot(data, 7);
  assert.equal(s.start, "2026-10-29");
  assert.equal(s.spawts, 4);
  assert.equal(s.unique, 3);
  assert.equal(s.returning, 2);
  assert.equal(s.returnRate, 67);
  assert.equal(s.daily.reduce((sum, d) => sum + d.total, 0), 4);
  assert.equal(s.daily.reduce((sum, d) => sum + d.returning, 0), 2);
});

test("current actions and published future programs drive the recommendations", () => {
  const data = structuredClone(seed);
  data.actions[0].status = "Terminé";
  data.programs[0].status = "En pause";
  data.programs.push({ ...data.programs[0], id: "old", date: "2026-10-01", status: "Publié" });
  const s = dashboardSnapshot(data);
  assert.equal(s.weakest.key, "service");
  assert.equal(s.attention.length, 2);
  assert.equal(s.actions.length, 2);
  assert.equal(s.priority, undefined, "A cuisine action must not be presented as a fix for service");
  assert.equal(s.upcoming[0].id, "p3");
  assert.ok(s.profiles.some((p) => p.id === "awa"));
});

test("absent and empty activity stay distinct, with no invented rate or positive rating", () => {
  const data = structuredClone(seed);
  delete data.activity;
  data.reviews = [];
  data.actions = [];
  data.programs = [];
  data.menu = [];
  let s = dashboardSnapshot(data);
  assert.equal(s.hasActivity, false);
  assert.equal(s.returnRate, null);
  assert.ok(s.ratings.every((r) => r.value === null));
  assert.equal(s.priority, undefined);
  assert.equal(s.readiness.find((r) => r.label === "Menu & tarifs").ready, false);
  data.activity = { through: "2026-11-04", spawts: [] };
  s = dashboardSnapshot(data);
  assert.equal(s.hasActivity, true);
  assert.equal(s.spawts, 0);
  assert.equal(s.returnRate, null);
});
