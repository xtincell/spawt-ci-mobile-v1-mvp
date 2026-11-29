import { formatHour, openingStatus } from "../opening-status";
import type { DayOfWeek, OpeningSlot } from "../../types/place";

// Le 27 novembre 2026 est un vendredi.
const at = (day: number, time: string) => new Date(`2026-11-${day}T${time}:00`);
const week = (slots: OpeningSlot[]): Record<DayOfWeek, OpeningSlot[]> =>
  ({ mon: slots, tue: slots, wed: slots, thu: slots, fri: slots, sat: slots, sun: slots });

describe("openingStatus", () => {
  it("dit ouvert jusqu'à la fermeture du créneau en cours", () => {
    expect(openingStatus(week([{ open: "12:00", close: "23:00" }]), at(27, "19:30"))).toEqual({ state: "open", until: "23:00" });
  });

  it("suit un service de nuit après minuit grâce au créneau de la veille", () => {
    const hours = week([{ open: "19:00", close: "02:00" }]);
    expect(openingStatus(hours, at(28, "01:15"))).toEqual({ state: "open", until: "02:00" });
    expect(openingStatus(hours, at(27, "22:00"))).toEqual({ state: "open", until: "02:00" });
  });

  it("annonce la prochaine ouverture : plus tard le jour même, le lendemain, ou un autre jour", () => {
    const hours = week([{ open: "12:00", close: "23:00" }]);
    expect(openingStatus(hours, at(27, "09:00"))).toEqual({ state: "closed", next: { inDays: 0, day: "fri", at: "12:00" } });
    expect(openingStatus(hours, at(27, "23:30"))).toEqual({ state: "closed", next: { inDays: 1, day: "sat", at: "12:00" } });
    const weekdays = { ...week([{ open: "12:00", close: "15:00" }]), sat: [], sun: [] };
    expect(openingStatus(weekdays, at(27, "16:00"))).toEqual({ state: "closed", next: { inDays: 3, day: "mon", at: "12:00" } });
  });

  it("ne dit jamais « fermé » sans horaires publiés pour le jour et la veille", () => {
    expect(openingStatus(null, at(27, "12:00"))).toEqual({ state: "unknown" });
    expect(openingStatus({}, at(27, "12:00"))).toEqual({ state: "unknown" });
    expect(openingStatus({ sat: [{ open: "12:00", close: "15:00" }] }, at(27, "12:00"))).toEqual({ state: "unknown" });
  });

  it("écarte les créneaux illisibles ou de durée nulle", () => {
    const hours = week([{ open: "12:00", close: "12:00" }, { open: "midi", close: "23:00" }]);
    expect(openingStatus(hours, at(27, "13:00"))).toEqual({ state: "closed", next: null });
  });
});

it("écrit l'heure à la française", () => {
  expect(formatHour("23:00")).toBe("23 h");
  expect(formatHour("09:30")).toBe("9 h 30");
  expect(formatHour("00:00")).toBe("0 h");
});
