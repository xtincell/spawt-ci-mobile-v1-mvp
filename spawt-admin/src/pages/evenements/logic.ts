// Console admin 07/2026 — logique pure de la page Événements (testable sans
// Refine, pattern signalements/logic.ts). Table place_events (migration 0049).
//
// Sémantique « à venir » alignée sur la policy RLS place_events_select_published :
// un événement est d'actualité tant que coalesce(ends_at, starts_at) >= now
// (à venir OU en cours). Passé = tout le reste.

import { HOLIDAY_END, HOLIDAY_START, HOLIDAY_YEAR, HOLIDAY_KINDS, HOLIDAY_STATUSES } from "../../../../shared/holiday-events";

interface HolidayColumns {
  holiday_season?: number | null;
  kind?: typeof HOLIDAY_KINDS[number] | null;
  status?: typeof HOLIDAY_STATUSES[number];
  verified_at?: string | null;
  source?: string | null;
  commune?: string | null;
  adult_xof?: number | null;
  child_xof?: number | null;
  price_label?: string | null;
  phone?: string | null;
  booking_url?: string | null;
  includes?: string[] | null;
  tags?: string[] | null;
  editorial_on?: string | null;
  editorial_byline?: string | null;
}

export interface PlaceEventRow extends HolidayColumns {
  id: string;
  place_id: string;
  title: string;
  description: string | null;
  starts_at: string;
  ends_at: string | null;
  image_url: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  places?: { name: string } | null;
}

export type EventTense = "upcoming" | "past" | "all";

/** Un événement est-il encore d'actualité (à venir ou en cours) ? */
export function isUpcoming(
  row: Pick<PlaceEventRow, "starts_at" | "ends_at">,
  now: Date = new Date(),
): boolean {
  const horizon = row.ends_at ?? row.starts_at;
  return new Date(horizon).getTime() >= now.getTime();
}

/** Filtre lieu + temporalité (pure — l'état UI pilote, pas de re-query). */
export function filterEvents(
  rows: PlaceEventRow[],
  placeId: string | "all",
  tense: EventTense,
  now: Date = new Date(),
): PlaceEventRow[] {
  return rows.filter((r) => {
    if (placeId !== "all" && r.place_id !== placeId) return false;
    if (tense === "upcoming") return isUpcoming(r, now);
    if (tense === "past") return !isUpcoming(r, now);
    return true;
  });
}

// ── Conversions datetime-local ↔ ISO ────────────────────────────────────────
// <input type="datetime-local"> parle en heure locale « YYYY-MM-DDTHH:mm » ;
// la DB parle timestamptz ISO. Round-trip garanti à la minute près.

export function toDatetimeLocal(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromDatetimeLocal(value: string): string | null {
  if (!value) return null;
  const d = new Date(value); // interprété en heure locale (spec datetime-local)
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

// ── Validation formulaire ───────────────────────────────────────────────────

export interface HolidayForm {
  kind: NonNullable<HolidayColumns["kind"]> | "";
  status: NonNullable<HolidayColumns["status"]>;
  verified_at: string;
  source: string;
  commune: string;
  adult_xof: string;
  child_xof: string;
  price_label: string;
  phone: string;
  booking_url: string;
  includes: string;
  tags: string;
  editorial_on: string;
  editorial_byline: string;
}

export const EMPTY_HOLIDAY_FORM: HolidayForm = {
  kind: "", status: "confirmed", verified_at: "", source: "", commune: "",
  adult_xof: "", child_xof: "", price_label: "", phone: "", booking_url: "", includes: "", tags: "", editorial_on: "", editorial_byline: "",
};

function holidayDateTime(value: string): string | null {
  if (!value) return null;
  const date = new Date(value + "Z");
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function trimmed(value: string): string | null {
  return value.trim() || null;
}

function list(value: string, separator: string): string[] | null {
  const values = value.split(separator).map(item => item.trim()).filter(Boolean);
  return values.length > 0 ? values : null;
}

function isPrice(value: string): boolean {
  return !value.trim() || (/^\d+$/.test(value.trim()) && Number(value) <= 2_147_483_647);
}

export interface EventFormValues {
  place_id: string;
  title: string;
  description: string;
  /** Format datetime-local (heure locale). */
  starts_at: string;
  /** Format datetime-local, vide = sans fin déclarée. */
  ends_at: string;
  image_url: string;
  is_published: boolean;
  holiday?: HolidayForm | null;
}

export const EMPTY_EVENT_FORM: EventFormValues = {
  place_id: "",
  title: "",
  description: "",
  starts_at: "",
  ends_at: "",
  image_url: "",
  is_published: false,
};

export interface EventDbRow extends HolidayColumns {
  place_id: string;
  title: string;
  description: string | null;
  starts_at: string;
  ends_at: string | null;
  image_url: string | null;
  is_published: boolean;
}

export type EventValidation =
  | { ok: true; row: EventDbRow }
  | { ok: false; errors: string[] };

/** Miroir client des CHECKs 0049 (title non vide, ends_at >= starts_at). */
export function validateEventForm(v: EventFormValues): EventValidation {
  const errors: string[] = [];
  if (!v.place_id) errors.push("Choisis le lieu concerné.");
  if (v.title.trim().length === 0) errors.push("Le titre est obligatoire.");
  const parseDate = v.holiday ? holidayDateTime : fromDatetimeLocal;
  const startsIso = parseDate(v.starts_at);
  if (!startsIso) errors.push("La date de début est obligatoire.");
  const endsIso = v.ends_at ? parseDate(v.ends_at) : null;
  if (v.ends_at && !endsIso) errors.push("Date de fin invalide.");
  if (startsIso && endsIso && new Date(endsIso) < new Date(startsIso)) {
    errors.push("La fin ne peut pas précéder le début.");
  }
  if (v.image_url && !/^https?:\/\//.test(v.image_url.trim())) {
    errors.push("L'URL de l'image doit commencer par http(s)://");
  }
  const holiday = v.holiday;
  const verifiedAt = holiday ? holidayDateTime(holiday.verified_at) : null;
  if (holiday) {
    if (startsIso && (startsIso < HOLIDAY_START || startsIso.slice(0, 10) >= HOLIDAY_END)) {
      errors.push("La date doit être comprise entre le 15 décembre et le 5 janvier.");
    }
    if (!isPrice(holiday.adult_xof) || !isPrice(holiday.child_xof)) {
      errors.push("Saisis les prix en francs CFA entiers, avec 0 pour une entrée gratuite.");
    }
    if (holiday.booking_url.trim() && !/^https:\/\/[^/\s]+/.test(holiday.booking_url.trim())) {
      errors.push("Le lien de réservation doit commencer par https://.");
    }
    if (holiday.editorial_on || holiday.editorial_byline.trim()) {
      if (!holiday.editorial_byline.trim() || holiday.editorial_on < "2026-12-20" || holiday.editorial_on >= HOLIDAY_END) {
        errors.push("Pour la Une, indique une signature et une date du 20 décembre au 5 janvier.");
      }
    }
    if (v.is_published && (!holiday.kind || !holiday.source.trim() || !verifiedAt ||
      Date.parse(verifiedAt) > Date.now() || !/^https:\/\/[^/\s]+/.test(v.image_url.trim()))) {
      errors.push("Pour publier cette sortie, indique un type, une source, une vérification passée et une image HTTPS.");
    }
  }
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    row: {
      place_id: v.place_id,
      title: v.title.trim(),
      description: v.description.trim() || null,
      starts_at: startsIso as string,
      ends_at: endsIso,
      image_url: v.image_url.trim() || null,
      is_published: v.is_published,
      ...(holiday ? {
        holiday_season: HOLIDAY_YEAR,
        kind: holiday.kind || null,
        status: holiday.status,
        verified_at: verifiedAt,
        source: trimmed(holiday.source),
        commune: trimmed(holiday.commune),
        adult_xof: holiday.adult_xof.trim() ? Number(holiday.adult_xof) : null,
        child_xof: holiday.child_xof.trim() ? Number(holiday.child_xof) : null,
        price_label: trimmed(holiday.price_label),
        phone: trimmed(holiday.phone),
        booking_url: trimmed(holiday.booking_url),
        includes: list(holiday.includes, "\n"),
        tags: list(holiday.tags, ","),
        editorial_on: trimmed(holiday.editorial_on),
        editorial_byline: trimmed(holiday.editorial_byline),
      } : v.holiday === null ? { holiday_season: null, editorial_on: null, editorial_byline: null } : {}),
    },
  };
}

/** Row DB → valeurs formulaire (édition). */
export function eventRowToForm(row: PlaceEventRow): EventFormValues {
  const isHoliday = row.holiday_season === HOLIDAY_YEAR;
  const toFormDate = isHoliday ? (value: string) => new Date(value).toISOString().slice(0, 16) : toDatetimeLocal;
  return {
    place_id: row.place_id,
    title: row.title,
    description: row.description ?? "",
    starts_at: toFormDate(row.starts_at),
    ends_at: row.ends_at ? toFormDate(row.ends_at) : "",
    image_url: row.image_url ?? "",
    is_published: row.is_published,
    ...(isHoliday ? { holiday: {
      kind: row.kind ?? "", status: row.status ?? "confirmed",
      verified_at: row.verified_at ? toFormDate(row.verified_at) : "", source: row.source ?? "",
      commune: row.commune ?? "", adult_xof: row.adult_xof?.toString() ?? "",
      child_xof: row.child_xof?.toString() ?? "", price_label: row.price_label ?? "",
      phone: row.phone ?? "", booking_url: row.booking_url ?? "",
      includes: row.includes?.join("\n") ?? "", tags: row.tags?.join(", ") ?? "",
      editorial_on: row.editorial_on ?? "", editorial_byline: row.editorial_byline ?? "",
    } } : {}),
  };
}
