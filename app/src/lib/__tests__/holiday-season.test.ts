import { entryPrice, eventSpansDay, holidayEditorialPick, HOLIDAY_DAYS, holidayEventSchema, isHolidaySeason, parseHolidayEvents } from "../holiday-season";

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

  it("garde un réveillon sur ses deux dates et affiche son prix d'entrée le plus bas", () => {
    const parsed = holidayEventSchema.parse(event);
    expect(eventSpansDay(parsed, "2026-12-31")).toBe(true);
    expect(eventSpansDay(parsed, "2027-01-01")).toBe(true);
    expect(eventSpansDay(parsed, "2027-01-02")).toBe(false);
    expect(entryPrice(parsed)).toBe(8000);
    expect(entryPrice({ adult_xof: 0, child_xof: null })).toBe(0);
    expect(entryPrice({ adult_xof: null, child_xof: null })).toBeNull();
  });

  it("montre uniquement le choix confirmé et signé à la date du jour", () => {
    const today = new Date("2026-12-22T18:00:00Z");
    const pick = holidayEventSchema.parse({ ...event, editorial_on: "2026-12-22", editorial_byline: "Rédaction SPAWT" });
    expect(holidayEditorialPick([{ ...pick, status: "cancelled" }, { ...pick, editorial_on: "2026-12-23" }, pick], today)).toBe(pick);
    expect(holidayEditorialPick([{ ...pick, editorial_byline: null }], today)).toBeUndefined();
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
