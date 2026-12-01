// Repère d'horaires des cartes et de la fiche : « Ouvert jusqu'à 23 h », « Fermé · demain à 12 h ».
// Logique pure, posée sur les mêmes créneaux que `isOpenAt` (opening-hours.ts).
// Sans horaires publiés pour le jour et la veille, on ne dit ni ouvert ni fermé.

import type { DayOfWeek, OpeningSlot } from "../types/place";

type Hours = Partial<Record<DayOfWeek, OpeningSlot[]>> | null | undefined;

const KEYS: readonly DayOfWeek[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

export type OpeningStatus =
  | { state: "open"; until: string }
  | { state: "closed"; next: { inDays: number; day: DayOfWeek; at: string } | null }
  | { state: "unknown" };

function minutes(hhmm: string): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

function keyAt(now: Date, offset: number): DayOfWeek {
  const day = new Date(now);
  day.setDate(day.getDate() + offset);
  return KEYS[day.getDay()] ?? "mon";
}

/** Créneaux d'un jour, bornes lues en minutes ; les créneaux illisibles ou de durée nulle sont écartés. */
function slots(hours: NonNullable<Hours>, key: DayOfWeek) {
  return (hours[key] ?? []).flatMap((slot) => {
    const open = minutes(slot.open);
    const close = minutes(slot.close);
    return open === null || close === null || open === close ? [] : [{ open, close, slot }];
  });
}

export function openingStatus(hours: Hours, now: Date): OpeningStatus {
  if (!hours) return { state: "unknown" };
  const today = keyAt(now, 0);
  const yesterday = keyAt(now, -1);
  const t = now.getHours() * 60 + now.getMinutes();

  // Fin d'un service de nuit commencé la veille.
  for (const { open, close, slot } of slots(hours, yesterday)) {
    if (open > close && t < close) return { state: "open", until: slot.close };
  }
  for (const { open, close, slot } of slots(hours, today)) {
    if (open < close ? t >= open && t < close : t >= open) return { state: "open", until: slot.close };
  }

  // « Fermé » ne se dit que si le lieu a publié ce jour et la veille (même règle que la fiche).
  if (hours[today] === undefined || hours[yesterday] === undefined) return { state: "unknown" };

  for (let inDays = 0; inDays <= 7; inDays += 1) {
    const day = keyAt(now, inDays);
    const upcoming = slots(hours, day)
      .filter(({ open }) => inDays > 0 || open > t)
      .sort((a, b) => a.open - b.open)[0];
    if (upcoming) return { state: "closed", next: { inDays, day, at: upcoming.slot.open } };
  }
  return { state: "closed", next: null };
}

/** « 23:00 » → « 23 h », « 12:30 » → « 12 h 30 », espaces insécables : l'heure ne se coupe jamais en fin de ligne. */
export function formatHour(hhmm: string): string {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm);
  if (!m) return hhmm;
  const hour = String(Number(m[1]));
  return m[2] === "00" ? `${hour} h` : `${hour} h ${m[2]}`;
}
