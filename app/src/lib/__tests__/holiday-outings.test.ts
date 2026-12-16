import { applyOuting, emptyOutings, type OutingMutation } from "../outings";

function save(eventId: string, listId = "first-list"): OutingMutation {
  return {
    id: eventId,
    action: "holiday_save",
    payload: {
      event_id: eventId,
      list_id: listId,
      holiday_season: 2026,
      title: "Mes fêtes 2026",
      event_title: "Sortie fictive",
      event_starts_at: "2026-12-20T18:00:00Z",
      event_place_id: "same-venue",
    },
  };
}

it("garde deux sorties d'un même lieu dans la même liste, même après une nouvelle tentative", () => {
  const snapshot = [save("outing-1"), save("outing-1"), save("outing-2", "other-list-id")]
    .reduce(applyOuting, emptyOutings());
  expect(snapshot.lists.map((list) => list.id)).toEqual(["first-list"]);
  expect(snapshot.items.map((item) => item.event_id)).toEqual(["outing-1", "outing-2"]);
  expect(snapshot.items.every((item) => item.list_id === "first-list")).toBe(true);
  expect(snapshot.items.every((item) => item.event_place_id === "same-venue")).toBe(true);
});

it("change le jour gardé sans dupliquer la sortie, y compris après une reprise", () => {
  const first = save("outing-1");
  const changed = { ...first, id: "change", payload: { ...first.payload, event_selected_on: "2026-12-21" } };
  const snapshot = [first, changed, changed].reduce(applyOuting, emptyOutings());
  expect(snapshot.items).toHaveLength(1);
  expect(snapshot.items[0]).toMatchObject({ id: first.id, event_selected_on: "2026-12-21" });
});

it("retire une sortie sans supprimer l'autre sortie du lieu", () => {
  const snapshot = [save("outing-1"), save("outing-2")].reduce(applyOuting, emptyOutings());
  const removed = applyOuting(snapshot, {
    ...save("outing-1"),
    action: "holiday_remove",
  });
  expect(removed.items.map((item) => item.event_id)).toEqual(["outing-2"]);
  expect(removed.lists).toHaveLength(1);
});
