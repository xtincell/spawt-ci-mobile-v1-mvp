import test from "node:test";
import assert from "node:assert/strict";
import {
  reviews,
  seed,
  affinity,
  selectReviews,
  loadState,
  validateProgram,
  average,
} from "./model.js";
test("a critical review remains visible among strong affinities", () => {
  const rows = selectReviews({ filter: "affinity" });
  assert.ok(rows.some((r) => r.id === "awa" && r.service === 2));
  assert.ok(
    affinity(
      reviews.find((r) => r.id === "awa"),
      seed.place.tastes,
    ).strong,
  );
});
test("period, text, quality and rating filters combine without changing source reviews", () => {
  assert.equal(selectReviews({ period: "7" }).length, 3);
  assert.equal(
    selectReviews({ filter: "detailed", query: "attente" }).length,
    2,
  );
  assert.equal(selectReviews({ filter: "critical" })[0].name, "Awa");
  assert.equal(selectReviews({ sort: "lowest" })[0].name, "Awa");
  assert.equal(selectReviews({ period: "all" }).length, 6);
  assert.equal(average([], "cuisine"), null);
});
test("taste affinity follows the venue, independently from rating and detail", () => {
  const ines = reviews.find((r) => r.id === "ines");
  assert.equal(affinity(ines, ["Sorties duo", "Découverte"]).strong, true);
  assert.equal(affinity(ines, seed.place.tastes).strong, false);
  assert.equal(ines.detailed, true);
});
test("invalid or absent saved data falls back to fresh example data", () => {
  for (const raw of [null, "broken", "{}", '{"version":1,"data":{}}'])
    assert.equal(loadState({ getItem: () => raw }).place.name, "Le Jardin");
  const a = loadState({ getItem: () => null });
  a.place.name = "Changed";
  assert.equal(seed.place.name, "Le Jardin");
});
test("program validation protects required fields, date and price", () => {
  const p = {
    title: "Brunch",
    description: "Un rendez-vous au Jardin",
    date: "2026-11-15",
    price: 15000,
  };
  assert.equal(validateProgram(p), "");
  for (const patch of [
    { title: " " },
    { description: "" },
    { date: "2026-10-01" },
    { price: -1 },
    { price: "abc" },
  ])
    assert.notEqual(validateProgram({ ...p, ...patch }), "");
});
