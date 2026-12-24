import { holidayCalendar, holidayListings, holidayLocation, holidayPhone, holidayPrice, holidaySession, inHolidaySeason, officialLink } from "../holiday-spotlight";

const now = Date.parse("2026-12-24T17:00:00Z");
const sample = {
  id: "00000000-0000-4000-8000-000000000001", place_id: "00000000-0000-4000-8000-000000000002",
  title: "Exemple", starts_at: "2026-12-24T19:30:00+00:00", ends_at: "2026-12-25T01:00:00Z",
  status: "confirmed", verified_at: "2026-12-23T15:00:00Z", source: "Annonce du lieu",
  image_url: "https://media.example.org/affiche.jpg", places: { name: "Lieu démo", neighborhood: "Marcory" },
};

test("dates inclusives pour Abidjan, début décembre et fin janvier exclus", () => {
  expect(inHolidaySeason(Date.parse("2026-12-14T23:59:59Z"))).toBe(false);
  expect(inHolidaySeason(Date.parse("2026-12-15T00:00:00Z"))).toBe(true);
  expect(inHolidaySeason(Date.parse("2027-01-05T23:59:59Z"))).toBe(true);
  expect(inHolidaySeason(Date.parse("2027-01-06T00:00:00Z"))).toBe(false);
  expect(holidayListings([sample], Date.parse("2026-12-14T23:59:59Z"))).toEqual([]);
});

test.each([
  { status: "cancelled" }, { status: "tentative" }, { status: "sold_out" },
  { starts_at: "2026-12-23T17:00:00Z", ends_at: "2026-12-24T17:00:00Z" },
  { starts_at: "2026-12-23T17:00:00Z", ends_at: null }, { starts_at: "invalid" },
  { starts_at: "2027-01-06T10:00:00Z", ends_at: null },
  { verified_at: "2026-12-25T10:00:00Z" }, { verified_at: null }, { source: " " },
  { places: null }, { image_url: "" }, { image_url: "http://media.example.org/affiche.jpg" },
])("écarte les programmes non publiables %s sans faire tomber le flux", patch => {
  expect(holidayListings([null, { ...sample, ...patch }], now)).toEqual([]);
  expect(holidayListings([null, { ...sample, ...patch }, sample, sample], now)).toHaveLength(1);
});

test("un programme n’a pas de prix inventé et une soirée continue après minuit", () => {
  const [program] = holidayListings([sample], Date.parse("2026-12-25T00:53:00Z"));
  expect(holidayLocation(program!)).toBe("Lieu démo · Marcory");
  expect(holidaySession(program!.starts_at)).toContain("19 h 30");
  expect(holidayPrice(program!)).toBeNull();
  expect(holidayPrice({ ...program!, child_xof: 0 })).toBeNull();
  expect(holidayPrice({ ...program!, adult_xof: 0 })).toBe("0 F CFA");
  expect(holidayPrice({ ...program!, price_label: "Sur inscription" })).toBe("Sur inscription");
  expect(holidayListings([sample], Date.parse("2026-12-25T01:00:00Z"))).toEqual([]);
});

test("choix du jour, priorité encore valide, puis chronologie", () => {
  const promoted = { ...sample, id: "00000000-0000-4000-8000-000000000003", starts_at: "2026-12-24T21:30:00Z",
    holiday_featured_until: "2026-12-24T19:00:00Z" };
  const choice = { ...promoted, id: "00000000-0000-4000-8000-000000000004", starts_at: "2026-12-24T22:30:00Z",
    editorial_on: "2026-12-24", editorial_byline: "Équipe" };
  const rows = [sample, promoted, choice];
  expect(holidayListings(rows, now).map(e => e.id)).toEqual([choice.id, promoted.id, sample.id]);
  expect(holidayListings(rows, Date.parse("2026-12-24T19:00:00Z")).map(e => e.id)).toEqual([sample.id, promoted.id, choice.id]);
});

test("seuls les liens web officiels fournis sont ouvrables", () => {
  expect(officialLink("https://organisateur.example.org/programme")?.hostname).toBe("organisateur.example.org");
  expect(officialLink("http://example.org/affiche")?.href).toBe("http://example.org/affiche");
  for (const value of [null, "site du lieu", "data:text/plain,bonjour", "javascript:alert(1)", "intent://example.org",
    "https://user@example.org/", "https://127.0.0.1/", "https://localhost/", "https://server.local", "https://example.org/\n"])
    expect(officialLink(value)).toBeNull();
});

const multi = {
  ...sample, id: "00000000-0000-4000-8000-000000000004", program: true, place_id: null,
  starts_at: "2026-12-20T00:00:00Z", ends_at: "2026-12-26T23:59:59Z", time_known: false,
  multiple_days: true, status: "tentative", source_label: "Éditeur",
};

test("le programme garde les sorties à confirmer, sans inventer l’heure ou la fiche du lieu", () => {
  const [event] = holidayListings([multi], now);
  expect(event).toMatchObject({ status: "tentative", source_label: "Éditeur", place_id: null, program: true });
  expect(holidaySession(event!.starts_at, event!.time_known)).not.toMatch(/\d+ h/);
  expect(holidayListings([{ ...multi, status: "cancelled" }], now)).toEqual([]);
  expect(holidayListings([{ ...multi, program: false }], now)).toEqual([]);
  expect(holidayListings([{ ...sample, place_id: null }], now)).toEqual([]);
  expect(holidayListings([{ ...multi, starts_at: "2026-12-24T00:00:00Z", ends_at: null }], now)).toHaveLength(1);
  expect(holidayListings([{ ...multi, id: sample.id }, sample, { ...multi, id: sample.id }], now)[0]).toMatchObject({ program: false });
});

test("une soirée qui se termine après minuit reste sur le jour de départ, les festivals couvrent chaque jour restant", () => {
  const events = holidayListings([multi, sample], now);
  const { days, all, byDay } = holidayCalendar(events, now);
  expect(days).toEqual(["2026-12-24", "2026-12-25", "2026-12-26"]);
  expect(all.map(e => e.id)).toEqual([multi.id, sample.id]);
  expect(byDay.get("2026-12-24")?.map(e => e.id)).toEqual([multi.id, sample.id]);
  expect(byDay.get("2026-12-25")?.map(e => e.id)).toEqual([multi.id]);
  expect(byDay.get("2026-12-26")?.map(e => e.id)).toEqual([multi.id]);
});

test("les dates à Abidjan passent le Nouvel An sans décaler les heures", () => {
  const dates = { ...multi, starts_at: "2026-12-31T01:00:00+01:00", ends_at: "2027-01-02T00:59:00+01:00" };
  expect(holidayCalendar(holidayListings([dates], now), now).days).toEqual(["2026-12-31", "2027-01-01"]);
  expect(holidaySession(dates.starts_at)).toContain("0 h");
  expect(holidayPhone(" +225 27 22 11 00 22 ")).toBe("tel:+2252722110022");
  for (const phone of [null, " ", "tel:+123", "*123#", "0708091011;1000"]) expect(holidayPhone(phone)).toBeNull();
});

test("un marché commencé en novembre reste dans le calendrier jusqu’à la fin de la saison", () => {
  const market = { ...multi, status: "confirmed", starts_at: "2026-11-15T00:00:00Z", ends_at: "2027-01-15T23:59:59Z" };
  const events = holidayListings([market, sample], now);
  expect(events.map(e => e.id)).toEqual([sample.id, market.id]);
  const { days, byDay } = holidayCalendar(events, now);
  expect(days).toHaveLength(13);
  expect(days[0]).toBe("2026-12-24");
  expect(byDay.get("2027-01-05")?.map(e => e.id)).toEqual([market.id]);
});
