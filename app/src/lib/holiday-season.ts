import { z } from "zod";
import { HOLIDAY_END, HOLIDAY_KINDS, HOLIDAY_START, HOLIDAY_STATUSES } from "../../../shared/holiday-events";

export { HOLIDAY_END, HOLIDAY_FLAG, HOLIDAY_KINDS, HOLIDAY_START, HOLIDAY_YEAR } from "../../../shared/holiday-events";

const DAY_MS = 24 * 60 * 60 * 1000;
export const HOLIDAY_DAYS = Array.from({ length: 22 }, (_, index) =>
  new Date(Date.parse(HOLIDAY_START) + index * DAY_MS).toISOString().slice(0, 10),
);

export const HOLIDAY_PERIODS = [
  { key: "before", start: "2026-12-15", end: "2026-12-23" },
  { key: "christmas", start: "2026-12-24", end: "2026-12-25" },
  { key: "between", start: "2026-12-26", end: "2026-12-30" },
  { key: "new_year", start: "2026-12-31", end: "2027-01-01" },
  { key: "after", start: "2027-01-02", end: "2027-01-05" },
] as const;

export function isHolidaySeason(now = new Date()): boolean {
  return now.getTime() >= Date.parse(HOLIDAY_START) && now.getTime() < Date.parse(HOLIDAY_END);
}

export function holidayDay(date: string | Date): string {
  return new Date(date).toISOString().slice(0, 10);
}

export function eventSpansDay(event: HolidayEvent, day: string): boolean {
  const last = event.multiple_days === false ? event.starts_at : event.ends_at ?? event.starts_at;
  return holidayDay(event.starts_at) <= day && holidayDay(last) >= day;
}

type Schedule = Pick<HolidayEvent, "starts_at" | "ends_at" | "program" | "time_known" | "multiple_days">;

export function sessionClock(event: Schedule, day: string): string | null {
  // L'heure d'ouverture du premier jour ne vaut pas pour toute la semaine.
  const known = event.time_known ?? !event.program;
  return known && holidayDay(event.starts_at) === day
    ? new Date(event.starts_at).toISOString().slice(11, 16) : null;
}

export function isSessionCurrent(event: Schedule, now = new Date()): boolean {
  const end = event.ends_at ?? event.starts_at;
  // Les bornes techniques d'une date sans horaire ne sont pas des heures de clôture.
  if (event.program && (!event.time_known || event.multiple_days)) return holidayDay(end) >= holidayDay(now);
  return Date.parse(end) >= now.getTime();
}

export function displayHolidayDay(event: Schedule, now = new Date()): string {
  const today = holidayDay(now);
  const first = holidayDay(event.starts_at);
  return event.multiple_days && first < today && event.ends_at && today <= holidayDay(event.ends_at)
    ? today : first;
}

export function availableHolidayDays(event: HolidayEvent, now = new Date()): string[] {
  const today = holidayDay(now);
  return HOLIDAY_DAYS.filter(day => day >= today && eventSpansDay(event, day));
}

const instant = z.string().refine((value) => Number.isFinite(Date.parse(value)));
const httpsUrl = z.string().url().refine((value) => value.startsWith("https://"));
const place = z.object({
  name: z.string().trim().min(1),
  neighborhood: z.string().nullish(),
  city: z.string().nullish(),
});

export const holidayEventSchema = z.object({
  id: z.string().uuid(),
  place_id: z.string().uuid().nullable(),
  program: z.boolean().optional(),
  time_known: z.boolean().optional(),
  multiple_days: z.boolean().optional(),
  source_label: z.string().trim().nullish(),
  title: z.string().trim().min(1),
  description: z.string().nullish(),
  starts_at: instant,
  ends_at: instant.nullish(),
  image_url: httpsUrl,
  kind: z.enum(HOLIDAY_KINDS),
  status: z.enum(HOLIDAY_STATUSES),
  verified_at: instant,
  source: z.string().trim().min(1),
  commune: z.string().nullish(),
  editorial_on: z.string().nullish(),
  editorial_byline: z.string().trim().min(1).nullish(),
  holiday_featured_until: instant.nullish(),
  adult_xof: z.number().int().nonnegative().nullish(),
  child_xof: z.number().int().nonnegative().nullish(),
  price_label: z.string().nullish(),
  phone: z.string().nullish(),
  booking_url: httpsUrl.nullish().catch(null),
  includes: z.array(z.string()).nullish(),
  places: z.union([place, z.tuple([place])]).transform((value) =>
    Array.isArray(value) ? value[0] : value,
  ),
}).refine(event => !!event.place_id || !!event.program);

export type HolidayEvent = z.output<typeof holidayEventSchema>;

export function parseHolidayEvents(rows: unknown[], now = new Date()): HolidayEvent[] {
  const events = new Map<string, HolidayEvent>();
  for (const row of rows) {
    const parsed = holidayEventSchema.safeParse(row);
    if (!parsed.success) continue;
    const event = parsed.data;
    const ends = Date.parse(event.ends_at ?? event.starts_at);
    const starts = Date.parse(event.starts_at);
    const overlaps = event.program && event.multiple_days && ends >= Date.parse(HOLIDAY_START);
    if ((!overlaps && starts < Date.parse(HOLIDAY_START)) || starts >= Date.parse(HOLIDAY_END)) continue;
    if (ends < starts || !isSessionCurrent(event, now) || Date.parse(event.verified_at) > now.getTime()) continue;
    if (!events.has(event.id) || !event.program) events.set(event.id, event);
  }
  return [...events.values()].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
}

export function isHolidayFeatured(event: HolidayEvent, now = new Date()): boolean {
  return event.status === "confirmed" && !!event.holiday_featured_until && Date.parse(event.holiday_featured_until) > now.getTime();
}

export function holidaySelectionChanged(event: HolidayEvent, day: string, previousStart?: string | null): boolean {
  return !eventSpansDay(event, day) || !!previousStart && holidayDay(previousStart) === day
    && Date.parse(previousStart) !== Date.parse(event.starts_at);
}

export function holidayEditorialPick(events: readonly HolidayEvent[], now = new Date()): HolidayEvent | undefined {
  const today = holidayDay(now);
  return events.find((event) => isHolidayFeatured(event, now) && event.editorial_on === today && event.editorial_byline);
}

export function entryPrice(event: Pick<HolidayEvent, "adult_xof" | "child_xof">): number | null {
  return event.adult_xof ?? null;
}
