import { availableHolidayDays, displayHolidayDay, entryPrice, eventSpansDay, holidayEditorialPick, HOLIDAY_DAYS, holidayEventSchema, holidaySelectionChanged, isHolidayFeatured, isHolidaySeason, parseHolidayEvents, sessionClock } from "../holiday-season";

const event = {
  id: "00000000-0000-4000-8000-000000000001",
  place_id: "00000000-0000-4000-8000-000000000002",
  title: "Sortie fictive",
  starts_at: "2026-12-31T20:00:00Z",
  ends_at: "2027-01-01T02:00:00Z",
  image_url: "https://example.org/event.jpg",
  kind: "reveillon",
  status: "confirmed",
  verified_at: "2026-12-16T11:00:00Z",
  source: "Test",
  adult_xof: 12000,
  child_xof: 8000,
  places: [{ name: "Lieu fictif" }],
};

describe("agenda des fêtes", () => {
  it("inclut le 15 décembre et le 5 janvier à l'heure d'Abidjan", () => {
    expect(isHolidaySeason(new Date("2026-12-14T23:59:59Z"))).toBe(false);
    expect(isHolidaySeason(new Date("2026-12-15T00:00:00Z"))).toBe(true);
    expect(isHolidaySeason(new Date("2027-01-05T23:59:59Z"))).toBe(true);
    expect(isHolidaySeason(new Date("2027-01-06T00:00:00Z"))).toBe(false);
    expect(HOLIDAY_DAYS).toHaveLength(22);
    expect(HOLIDAY_DAYS.at(-1)).toBe("2027-01-05");
  });

  it("garde un réveillon sur ses deux dates et affiche le tarif adulte plutôt que le tarif enfant", () => {
    const parsed = holidayEventSchema.parse(event);
    expect(eventSpansDay(parsed, "2026-12-31")).toBe(true);
    expect(eventSpansDay(parsed, "2027-01-01")).toBe(true);
    expect(eventSpansDay(parsed, "2027-01-02")).toBe(false);
    expect(entryPrice(parsed)).toBe(12000);
    expect(entryPrice({ adult_xof: null, child_xof: 8000 })).toBeNull();
    expect(entryPrice({ adult_xof: 0, child_xof: null })).toBe(0);
    expect(entryPrice({ adult_xof: null, child_xof: null })).toBeNull();
  });

  it("montre uniquement le choix confirmé et signé à la date du jour", () => {
    const today = new Date("2026-12-22T18:00:00Z");
    const pick = holidayEventSchema.parse({ ...event, holiday_featured_until: "2026-12-23T11:00:00Z", editorial_on: "2026-12-22", editorial_byline: "Rédaction SPAWT" });
    expect(holidayEditorialPick([{ ...pick, status: "cancelled" }, { ...pick, editorial_on: "2026-12-23" }, pick], today)).toBe(pick);
    expect(holidayEditorialPick([{ ...pick, editorial_byline: null }], today)).toBeUndefined();
    expect(holidayEditorialPick([{ ...pick, holiday_featured_until: null }], today)).toBeUndefined();
    expect(isHolidayFeatured(pick, new Date("2026-12-23T11:00:00Z"))).toBe(false);
  });

  it("retient la date de début d’un réveillon du programme, sans séance le lendemain", () => {
    const single = holidayEventSchema.parse({ ...event, program: true, multiple_days: false, time_known: true });
    expect(availableHolidayDays(single, new Date("2026-12-20"))).toEqual(["2026-12-31"]);
    expect(sessionClock(single, "2026-12-31")).toBe("20:00");
    expect(eventSpansDay(single, "2027-01-01")).toBe(false);
  });

  it("conserve le dernier jour d’un marché commencé avant les fêtes, sans reprendre l’heure d’ouverture", () => {
    const market = { ...event, program: true, place_id: null, multiple_days: true, time_known: true,
      starts_at: "2026-11-30T09:00:00Z", ends_at: "2026-12-26T00:00:00Z", status: "tentative" };
    const now = new Date("2026-12-26T15:00:00Z");
    const events = parseHolidayEvents([market], now);
    expect(events).toHaveLength(1);
    expect(availableHolidayDays(events[0]!, now)).toEqual(["2026-12-26"]);
    expect(displayHolidayDay(events[0]!, now)).toBe("2026-12-26");
    expect(sessionClock(events[0]!, "2026-12-26")).toBeNull();
    expect(parseHolidayEvents([market], new Date("2026-12-27"))).toEqual([]);
  });

  it("garde les dates sans heure toute la journée et préserve les identifiants historiques", () => {
    const now = new Date("2026-12-31T17:00:00Z");
    const unknown = { ...event, starts_at: "2026-12-31T00:00:00Z", ends_at: null, place_id: null,
      program: true, time_known: false, multiple_days: false };
    const parsed = parseHolidayEvents([unknown], now);
    expect(parsed).toHaveLength(1);
    expect(sessionClock(parsed[0]!, "2026-12-31")).toBeNull();
    expect(parseHolidayEvents([unknown, event, unknown], now)).toEqual([holidayEventSchema.parse(event)]);
    expect(parseHolidayEvents([{ ...unknown, program: false }], now)).toHaveLength(0);
  });

  it("propose les jours restants et signale un changement de date ou d'heure", () => {
    const parsed = holidayEventSchema.parse(event);
    expect(availableHolidayDays(parsed, new Date("2027-01-01T00:30:00Z"))).toEqual(["2027-01-01"]);
    expect(holidaySelectionChanged(parsed, "2026-12-31", "2026-12-31T19:00:00Z")).toBe(true);
    expect(holidaySelectionChanged(parsed, "2027-01-01", event.starts_at)).toBe(false);
    expect(holidaySelectionChanged(parsed, "2027-01-02", event.starts_at)).toBe(true);
  });

  it("rejette les événements périmés, les images non sûres et les vérifications manquantes", () => {
    const now = new Date("2026-12-24T00:00:00Z");
    expect(parseHolidayEvents([
      { ...event, verified_at: null },
      { ...event, verified_at: "2026-12-25T00:00:00Z" },
      { ...event, image_url: "http://example.org/event.jpg" },
      { ...event, places: [] },
      { ...event, starts_at: "2026-12-22T20:00:00Z", ends_at: null },
      event,
    ], now)).toEqual([holidayEventSchema.parse(event)]);
  });
});
