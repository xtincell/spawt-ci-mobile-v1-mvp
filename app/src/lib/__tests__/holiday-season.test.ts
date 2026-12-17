import { availableHolidayDays, entryPrice, eventSpansDay, holidayEditorialPick, HOLIDAY_DAYS, holidayEventSchema, holidaySelectionChanged, isHolidayFeatured, isHolidaySeason, parseHolidayEvents } from "../holiday-season";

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
