import { buildManualSpawt } from "../guet/guet-spawt-actions";
import { calendarFile } from "../vacation-calendar";
import type { SpawtCheckin } from "../../types/spawt";
import { activitySchema, canPlan, cost, directoryIdeas, entrance, eventDays, eventWarning, festiveBadges, fromEvent, newActivity,
  newVacation, putActivity, scheduleConflict, totals, vacationSchema, type EventIdea } from "../vacation";

const now = new Date("2026-12-19T00:00:00Z");
const trip = newVacation(now);
const event: EventIdea = {
  id: "evenement", place_id: "lieu", title: "Réveillon", places: { name: "Le lieu" }, source: "holiday",
  starts_at: "2026-12-31T22:00:00+00:00", ends_at: "2027-01-01T03:00:00+00:00",
  adult_xof: 15_000, child_xof: 5_000, status: "confirmed",
};
const item = fromEvent("id", event, "2026-12-31");

it("sépare chaque piste du répertoire, sans proposer l’édito ni les consignes comme sorties", () => {
  const directory = { id: "A", title: "Non confirmé · Répertoire des sorties (1/2)", kind: "news" as const,
    body: "Vérifie la date.\n\nPlage — Bassam · Non confirmé\nConcert · Non confirmé\nLieu sans statut",
    deep_link: null, starts_at: "2026-12-16T18:00:00Z" };
  const found = directoryIdeas([directory, { ...directory, id: "B" },
    { ...directory, title: "Édito", body: "Édito · Non confirmé" }]);
  expect(found).toEqual([{ title: "Concert", articleId: "A" }, { title: "Plage — Bassam", articleId: "A" }]);
});

it("exporte un rendez-vous privé limité au titre, au lieu et à la date sans exporter le budget ni la réservation", () => {
  const planned = { ...item, title: "Noël à Babi\n" + "🎄".repeat(42), note: "ne pas montrer", booking: "booked" as const };
  const file = calendarFile(planned, [event], true, now);
  expect(file).toContain("DTSTART:20261231T220000Z");
  expect(file).toContain("DTEND:20270101T030000Z");
  expect(file).toContain("TRIGGER:-PT1H");
  expect(file).toContain("Noël à Babi\\n");
  expect(file).not.toMatch(/ne pas montrer|booked|15000/);
  expect(file.split("\r\n").every(line => Buffer.byteLength(line) <= 75)).toBe(true);
  expect(calendarFile(item, [event], false, now)).not.toContain("VALARM");
  expect(() => calendarFile({ ...item, time: null }, [event], false, now)).toThrow();
  expect(() => calendarFile(item, [{ ...event, status: "cancelled" }], false, now)).toThrow();
});

it("ouvre les fêtes en décembre et une semaine personnelle le reste de l’année", () => {
  expect(trip).toMatchObject({ start: "2026-12-15", end: "2027-01-05" });
  expect(newVacation(new Date("2027-04-30T23:59:59Z"))).toMatchObject({ start: "2027-04-30", end: "2027-05-06" });
  expect(vacationSchema.safeParse({ ...trip, end: "2027-02-29" }).success).toBe(false);
  expect(vacationSchema.safeParse({ ...trip, end: "2026-12-14" }).success).toBe(false);
  expect(activitySchema.safeParse({ ...item, time: "24:00" }).success).toBe(false);
});

it("garde une seule séance la nuit, sans déduire une heure pour les jours suivants d'une activité longue", () => {
  expect(eventDays(event)).toEqual(["2026-12-31"]);
  expect(canPlan(event, item.day, now)).toBe(true);
  expect(canPlan(event, "2027-01-01", now)).toBe(false);
  expect(canPlan({ ...event, status: "sold_out" }, item.day, now)).toBe(false);
  expect(canPlan({ ...event, status: "cancelled" }, item.day, now)).toBe(false);
  expect(canPlan(event, item.day, new Date("2027-01-02"))).toBe(false);
  const long = { ...event, ends_at: "2027-01-03T09:00:00Z" };
  const second = fromEvent("two", long, "2027-01-01");
  expect(second.time).toBeNull();
  const plan = putActivity(putActivity(trip, item), second);
  expect(plan.items).toHaveLength(2);
  expect(() => putActivity(plan, { ...item, id: "another" })).toThrow("duplicate_session");
  expect(putActivity(plan, { ...item, spent: 0 }).items).toHaveLength(2);
});

it("respecte les inconnues, les entrées libres et le prix réel prioritaire, sans compter le plan B ni les autres périodes", () => {
  const group = { ...item, adults: 2, children: 3 };
  expect(entrance(group)).toBe(45_000);
  const free = { ...group, ticket: { ...group.ticket!, child: null, adult: 0 } };
  expect(entrance(free)).toBeNull();
  expect(entrance({ ...free, children: 0 })).toBe(0);
  expect(cost({ ...group, spent: 0, estimate: 500 })).toBe(0);
  expect(totals({ ...trip, budget: 14000, items: [
    { ...group, spent: 15000 }, { ...newActivity("b", item.day), estimate: 800 },
    { ...newActivity("c", item.day), alternative: true, estimate: 600 },
    { ...newActivity("d", "2027-01-06"), estimate: 700 }, newActivity("e", item.day),
  ] })).toEqual({ spent: 15000, known: 15800, remaining: -1800, missing: 1 });
});

it("prévient à moins de deux heures même autour de minuit et suit les changements sans déplacer la sortie", () => {
  const next = { ...newActivity("other", "2027-01-01"), time: "00:15" };
  expect(scheduleConflict(item, [next])).toBeUndefined();
  expect(scheduleConflict({ ...item, time: "23:45" }, [next])).toEqual(next);
  expect(scheduleConflict({ ...item, time: "23:45" }, [{ ...next, alternative: true }])).toBeUndefined();
  expect(eventWarning(item, [event], now)).toBeNull();
  expect(eventWarning(item, [{ ...event, adult_xof: 20000 }], now)).toBe("changed");
  expect(eventWarning(item, [{ ...event, status: "cancelled" }], now)).toBe("cancelled");
  expect(eventWarning(item, [], now)).toBe("unverified");
  expect(item.ticket?.adult).toBe(15_000);
});

it("recalcule les quatre badges depuis le planning et les seules dégustations vérifiées du compte", () => {
  const row: SpawtCheckin = {
    ...buildManualSpawt("moi", "A", 0, 0), is_verified: true, checked_in_at: "2026-12-24T19:00:00Z",
    consumed_products: [{ name: "Alloco", id: null, offMenu: true, price: null }],
  };
  const excluded: SpawtCheckin[] = [
    { ...row, spawter_id: "autre" }, { ...row, is_cancelled: true }, { ...row, consumed_products: [] },
    { ...row, is_seed: true }, { ...row, check_in_type: "passive" }, { ...row, is_verified: false },
    { ...row, checked_in_at: "2027-01-06T00:00:00Z" }, { ...row, checked_in_at: "2026-12-14T23:59:59Z" },
  ];
  const end = new Date("2027-01-15");
  expect(festiveBadges(trip, excluded, "moi", end).every(b => b.count === 0)).toBe(true);
  expect(festiveBadges(trip, [row], "moi", now).every(b => b.count === 0)).toBe(true);
  const items = ["2026-12-24", "2026-12-25", "2027-01-01"].map(day =>
    ({ ...newActivity(day, day), title: "Sortie", estimate: 0 }));
  const badges = festiveBadges({ ...trip, items }, [row, row, { ...row, id: "other", place_id: "B" }], "moi", end);
  expect(badges.every(b => b.done)).toBe(true);
  items[0]!.alternative = true;
  expect(festiveBadges({ ...trip, items }, [row, row], "moi", end).map(b => b.count)).toEqual([2, 2, 1, 1]);
});
