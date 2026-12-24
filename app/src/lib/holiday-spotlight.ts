import { z } from "zod";

export const HOLIDAY_YEAR = 2026;
const from = Date.parse("2026-12-15T00:00:00Z");
const until = Date.parse("2027-01-06T00:00:00Z");
const dayMs = 86_400_000;
const instant = z.string().datetime({ offset: true }).refine(v => Number.isFinite(Date.parse(v)));
const place = z.object({
  name: z.string().trim().min(1), neighborhood: z.string().trim().nullish(), city: z.string().trim().nullish(),
});

/** Seuls les liens web publics déjà fournis par l'éditeur sont ouverts. */
export function officialLink(value?: string | null): URL | null {
  if (!value || !/^https?:\/\/[^/\s?#]+/i.test(value) || /[\s\\\u0000-\u001f]/.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password || !url.hostname.includes(".") ||
      /^(?:\[|\d+\.\d+\.\d+\.\d+$)|\.(?:local|localhost)\.?$/i.test(url.hostname)) return null;
    return url;
  } catch {
    return null;
  }
}

// Le serveur contrôle la publication et la source. Une ligne invalide ne doit pas
// masquer le reste du programme. Aucun remplacement par une photo générique du lieu.
const listing = z.object({
  id: z.string().uuid(), place_id: z.string().uuid().nullable(),
  title: z.string().trim().min(1), description: z.string().trim().nullish(),
  status: z.enum(["confirmed", "tentative"]), source: z.string().trim().min(1), verified_at: instant,
  source_url: z.string().trim().nullish(), organizer_name: z.string().trim().nullish(),
  source_label: z.string().trim().nullish(), program: z.boolean().default(false),
  time_known: z.boolean().default(true), multiple_days: z.boolean().default(false),
  booking_url: z.string().trim().nullish(), phone: z.string().trim().nullish(),
  image_url: z.string().trim().refine(url => officialLink(url)?.protocol === "https:"),
  starts_at: instant, ends_at: instant.nullish(),
  commune: z.string().trim().nullish(), places: z.union([place, z.tuple([place])]).transform(p => Array.isArray(p) ? p[0] : p),
  holiday_featured_until: instant.nullish(),
  editorial_on: z.string().nullish(), editorial_byline: z.string().trim().nullish(),
  adult_xof: z.number().int().nonnegative().nullish(), child_xof: z.number().int().nonnegative().nullish(),
  price_label: z.string().trim().nullish(), includes: z.array(z.string().trim()).nullish(),
});
export type HolidayListing = z.output<typeof listing>;

export function inHolidaySeason(time: number): boolean {
  return time >= from && time < until;
}

export function holidayListings(rows: unknown, now = Date.now()): HolidayListing[] {
  if (!Array.isArray(rows) || !inHolidaySeason(now)) return [];
  const today = holidayDay(now);
  const listings = new Map<string, HolidayListing>();
  for (const row of rows) {
    const parsed = listing.safeParse(row);
    if (!parsed.success) continue;
    const event = parsed.data;
    if (!event.program && (!event.place_id || event.status !== "confirmed")) continue;
    const start = Date.parse(event.starts_at);
    const end = event.ends_at ? Date.parse(event.ends_at)
      : event.time_known ? start : (Math.floor(start / dayMs) + 1) * dayMs;
    // Certains marchés ouvrent en novembre et traversent toute la saison.
    const overlaps = event.program && event.multiple_days && start < from && end > from;
    if ((!inHolidaySeason(start) && !overlaps) || end < start || end <= now || Date.parse(event.verified_at) > now) continue;
    if (event.program && listings.has(event.id)) continue;
    listings.set(event.id, event);
  }
  const priority = (e: HolidayListing) => {
    if (e.status === "tentative") return 4;
    if (e.holiday_featured_until && Date.parse(e.holiday_featured_until) > now) {
      return e.editorial_on === today && e.editorial_byline ? 0 : 1;
    }
    return !e.multiple_days && holidayDay(e.starts_at) === today ? 2 : 3;
  };
  return [...listings.values()].sort((a, b) =>
    priority(a) - priority(b) || Date.parse(a.starts_at) - Date.parse(b.starts_at),
  );
}

// Abidjan est à UTC+0 toute l’année. Les dates de l’agenda ne dépendent pas du
// fuseau du téléphone, y compris pour les visiteurs à l’étranger.
export function holidayDay(stamp: string | number): string {
  return new Date(stamp).toISOString().slice(0, 10);
}

export function holidayDate(stamp: string): string {
  return new Date(stamp).toLocaleDateString("fr-CI", {
    timeZone: "Africa/Abidjan", weekday: "short", day: "numeric", month: "short",
  });
}

export function holidaySession(stamp: string, timeKnown = true): string {
  if (!timeKnown) return holidayDate(stamp);
  const date = new Date(stamp);
  return holidayDate(stamp) + " · " + date.getUTCHours() + " h" + (date.getUTCMinutes() ? " " + date.toISOString().slice(14, 16) : "");
}

export function holidayCalendar(events: HolidayListing[], now: number) {
  const today = Math.floor(now / dayMs) * dayMs;
  // Un événement de nuit reste à sa date de début. Seules les manifestations
  // annoncées sur plusieurs jours occupent plusieurs cases dans le calendrier.
  const byDay = new Map<string, HolidayListing[]>();
  const all = [...events].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  for (const event of all) {
    const start = Math.floor(Date.parse(event.starts_at) / dayMs) * dayMs;
    const several = event.multiple_days && event.ends_at;
    const last = several ? Date.parse(several) : start;
    for (let at = several ? Math.max(start, today) : start; at <= last && at < until; at += dayMs) {
      const key = holidayDay(at);
      const entries = byDay.get(key) ?? [];
      entries.push(event);
      byDay.set(key, entries);
    }
  }
  return { all, days: [...byDay.keys()].sort(), byDay };
}

export function holidayPhone(phone?: string | null): string | null {
  const digits = phone?.replace(/[\s().-]/g, "");
  return digits && /^\+?\d{8,15}$/.test(digits) ? "tel:" + digits : null;
}

export function holidayLocation(event: HolidayListing): string {
  const { name, neighborhood, city } = event.places;
  return [name, event.commune || neighborhood || city].filter(Boolean).join(" · ");
}

export function holidayPrice(event: HolidayListing): string | null {
  return event.price_label || (event.adult_xof == null ? null : event.adult_xof.toLocaleString("fr-CI") + " F CFA");
}
