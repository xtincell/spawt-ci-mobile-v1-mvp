import { z } from "zod";
import type { SpawtCheckin } from "../types/spawt";
import { HOLIDAY_DAYS, HOLIDAY_END, HOLIDAY_START, holidayDay, isHolidaySeason, isSessionCurrent, sessionClock, type HolidayEvent } from "./holiday-season";
import { journalEntry } from "./tasting";
import { formatXofAmount } from "./format-price";
import type { Announcement } from "./announcements";

const DAY = 86_400_000;
export const dayField = z.iso.date().refine(day => day >= "2000-01-01" && day < "2101-01-01");
export const timeField = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const money = z.number().int().min(0).max(999_999_999).nullable();
const key = z.string().min(1).max(100);
const ticket = z.object({
  startsAt: z.iso.datetime({ offset: true }), endsAt: z.iso.datetime({ offset: true }).nullable(),
  adult: money, child: money, tentative: z.boolean(),
});
export const activitySchema = z.object({
  id: key, day: dayField, time: timeField.nullable(), title: z.string().trim().min(1).max(180),
  source: z.enum(["personal", "event", "holiday", "place", "article"]),
  sourceId: key.nullable(), placeId: key.nullable(), place: z.string().max(180),
  ticket: ticket.nullable(), adults: z.number().int().min(1).max(99), children: z.number().int().min(0).max(99),
  alternative: z.boolean(), estimate: money, spent: money,
  booking: z.enum(["none", "requested", "booked"]), note: z.string().trim().max(500),
}).refine(a => (a.source === "personal" || a.sourceId) &&
  (a.source === "event" || a.source === "holiday") === !!a.ticket);
export type Activity = z.infer<typeof activitySchema>;
export const vacationSchema = z.object({
  start: dayField, end: dayField, budget: money, items: z.array(activitySchema).max(300),
}).refine(plan => plan.start <= plan.end && daysApart(plan.start, plan.end) < 366 &&
  new Set(plan.items.map(i => i.id)).size === plan.items.length);
export type Vacation = z.infer<typeof vacationSchema>;
export const xof = (v: number) => formatXofAmount(v) ?? "0";
export const daysApart = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / DAY;
export const nextDay = (day: string, offset: number) => holidayDay(new Date(Date.parse(day) + offset * DAY));
export const isInRange = (plan: Pick<Vacation, "start" | "end">, day: string) =>
  day >= plan.start && day <= plan.end;
export const listDays = (start: string, end: string) =>
  Array.from({ length: Math.min(366, daysApart(start, end) + 1) }, (_, n) => nextDay(start, n));

export function newVacation(now = new Date()): Vacation {
  const today = holidayDay(now);
  const festive = isHolidaySeason(now) || (today < HOLIDAY_START && daysApart(today, HOLIDAY_START) <= 21);
  return { start: festive ? HOLIDAY_START : today, end: festive ? HOLIDAY_DAYS.at(-1)! : nextDay(today, 6),
    budget: null, items: [] };
}

export function newActivity(id: string, day: string): Activity {
  return { id, day, source: "personal", sourceId: null, time: null, ticket: null, adults: 1, children: 0,
    placeId: null, title: "", place: "", booking: "none", note: "", alternative: false, estimate: null, spent: null };
}

export type EventIdea = Pick<HolidayEvent, "id" | "title" | "place_id" | "starts_at" | "ends_at" | "adult_xof" |
  "child_xof" | "status" | "places" | "program" | "time_known" | "multiple_days" | "price_label"> &
  { source: "holiday" | "event"; image_url?: string | null };

/** Dans le Fil, le répertoire est publié par lots. Garder chaque ligne et
 * sa source sans déduire une date, une adresse ou un tarif de son libellé. */
export function directoryIdeas(articles: readonly Announcement[]) {
  const found = new Map<string, { title: string; articleId: string }>();
  for (const article of articles) {
    if (!/^Non confirmé\s*·\s*Répertoire des sorties\b/i.test(article.title)) continue;
    for (const line of article.body.split(/\r?\n/)) {
      const title = /^(.+?)\s*·\s*Non confirmé\s*$/i.exec(line)?.[1]?.trim();
      if (title && title.length <= 180 && !found.has(title)) found.set(title, { title, articleId: article.id });
    }
  }
  return [...found.values()].sort((a, b) => a.title.localeCompare(b.title, "fr"));
}

export const searchable = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr").trim();

export function eventDays(event: EventIdea): string[] {
  const first = holidayDay(event.starts_at);
  if (event.program) {
    const last = event.multiple_days && event.ends_at ? holidayDay(event.ends_at) : first;
    return HOLIDAY_DAYS.filter(day => first <= day && day <= last);
  }
  // Une soirée qui se poursuit après minuit conserve un seul créneau.
  if (!event.ends_at || Date.parse(event.ends_at) - Date.parse(event.starts_at) < DAY) return [first];
  return listDays(first, holidayDay(event.ends_at));
}

export function canPlan(event: EventIdea, day: string, now = new Date()) {
  return (event.status === "confirmed" || event.status === "tentative") &&
    eventDays(event).includes(day) && day >= holidayDay(now) && isSessionCurrent(event, now);
}

export function fromEvent(id: string, event: EventIdea, day: string): Activity {
  const activity = { ...newActivity(id, day), sourceId: event.id, title: event.title.slice(0, 180),
    time: sessionClock(event, day), placeId: event.place_id, place: event.places.name.slice(0, 180) };
  // Le programme peut être consulté à nouveau depuis le carnet, sans émettre de billet.
  if (event.program) return activity;
  return { ...activity, source: event.source,
    ticket: { startsAt: event.starts_at, endsAt: event.ends_at ?? null, adult: event.adult_xof ?? null,
      child: event.child_xof ?? null, tentative: event.status === "tentative" } };
}

export function eventWarning(item: Activity, events: EventIdea[], now = new Date()) {
  const program = item.source === "personal" && !!item.sourceId;
  if ((!item.ticket && !program) || item.day < holidayDay(now)) return null;
  const current = events.find(e => e.id === item.sourceId && (program ? e.program : e.source === item.source));
  if (!current) return "unverified";
  if (current.status === "cancelled" || current.status === "sold_out") return current.status;
  if (!item.ticket) {
    if (!eventDays(current).includes(item.day)) return "unverified";
    return current.status === "tentative" ? "tentative" : null;
  }
  const { startsAt, endsAt, adult, child } = item.ticket;
  if (Date.parse(current.starts_at) !== Date.parse(startsAt) ||
    (current.ends_at ? Date.parse(current.ends_at) : null) !== (endsAt ? Date.parse(endsAt) : null) ||
    current.place_id !== item.placeId || (current.adult_xof ?? null) !== adult || (current.child_xof ?? null) !== child ||
    !eventDays(current).includes(item.day)) return "changed";
  return current.status === "tentative" ? "tentative" : null;
}

export function entrance(item: Activity) {
  if (!item.ticket || item.ticket.adult === null || (item.children && item.ticket.child === null)) return null;
  return item.adults * item.ticket.adult + item.children * (item.ticket.child ?? 0);
}
export const cost = (item: Activity) => item.spent ?? item.estimate ?? entrance(item);

export function totals(plan: Vacation) {
  const main = plan.items.filter(i => isInRange(plan, i.day) && !i.alternative);
  const spent = main.reduce((sum, i) => sum + (i.spent ?? 0), 0);
  const known = main.reduce((sum, i) => sum + (cost(i) ?? 0), 0);
  const missing = main.filter(i => cost(i) === null).length;
  return { spent, known, missing, remaining: plan.budget === null ? null : plan.budget - known };
}

export function scheduleConflict(item: Activity, others: readonly Activity[]) {
  if (item.alternative) return undefined;
  const slot = (a: Activity) => Date.parse(a.day + "T" + a.time + ":00Z");
  return others.find(a => !a.alternative && a.id !== item.id && (!a.time || !item.time
    ? a.day === item.day : Math.abs(slot(a) - slot(item)) < 7_200_000));
}

export function putActivity(plan: Vacation, item: Activity): Vacation {
  const rest = plan.items.filter(i => i.id !== item.id);
  if ((item.ticket || (item.source === "personal" && item.sourceId)) &&
    rest.some(a => a.source === item.source && a.sourceId === item.sourceId && a.day === item.day)) {
    throw new Error("duplicate_session");
  }
  return vacationSchema.parse({ ...plan, items: [...rest, item].sort((a, b) =>
    (a.day + (a.time ?? "~")).localeCompare(b.day + (b.time ?? "~"))) });
}

/** Défis personnels recalculés. Ils n’attribuent aucun point ni titre public. */
export function festiveBadges(plan: Vacation, rows: readonly SpawtCheckin[], owner: string, now = new Date()) {
  const main = plan.items.filter(i => !i.alternative && HOLIDAY_DAYS.includes(i.day));
  const tastings = rows.filter(r => journalEntry(r, owner) && r.is_verified && !!r.checked_in_at &&
    Date.parse(r.checked_in_at) >= Date.parse(HOLIDAY_START) && Date.parse(r.checked_in_at) < Date.parse(HOLIDAY_END) &&
    Date.parse(r.checked_in_at) <= now.getTime());
  const goals = [
    { id: "calendar", count: new Set(main.map(i => i.day)).size, goal: 3, pose: "reservation" },
    { id: "budget", count: main.filter(i => cost(i) !== null).length, goal: 3, pose: "gold" },
    { id: "discovery", count: new Set(tastings.map(r => r.place_id)).size, goal: 2, pose: "vadrouille" },
    { id: "eve", count: new Set(tastings.filter(r =>
      ["12-24", "12-25", "12-31", "01-01"].includes(holidayDay(r.checked_in_at!).slice(5))).map(r => r.id)).size,
      goal: 1, pose: "celebration" },
  ] as const;
  return goals.map(goal => ({ ...goal, count: Math.min(goal.count, goal.goal), done: goal.count >= goal.goal }));
}
