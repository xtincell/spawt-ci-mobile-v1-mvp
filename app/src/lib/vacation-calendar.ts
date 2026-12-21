import { Platform } from "react-native";
import { randomUUID } from "expo-crypto";
import { eventWarning, type Activity, type EventIdea } from "./vacation";

const escapeText = (text: string) => text.replace(/\\/g, "\\\\").replace(/\r\n|\n|\r/g, "\\n").replace(/[,;]/g, "\\$&");
const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
const start = (a: Activity) => a.time ? Date.parse(a.day + "T" + a.time + ":00Z") : NaN;

function fold(line: string) {
  let out = "", bytes = 0;
  for (const point of line) {
    const cp = point.codePointAt(0)!;
    const length = cp < 128 ? 1 : cp < 2048 ? 2 : cp < 65536 ? 3 : 4;
    if (bytes + length > 75) { out += "\r\n "; bytes = 1; }
    bytes += length;
    out += point;
  }
  return out;
}

export function canExport(a: Activity, events: EventIdea[], now = new Date()) {
  return !a.alternative && a.source !== "article" && start(a) > now.getTime() && !eventWarning(a, events, now);
}

export function calendarFile(a: Activity, events: EventIdea[], remind: boolean, now = new Date()) {
  if (!canExport(a, events, now)) throw Error("calendar_unavailable");
  const begins = start(a);
  const end = a.ticket?.endsAt ? Date.parse(a.ticket.endsAt) : 0;
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SPAWT//Vacances//FR", "BEGIN:VEVENT",
    "UID:" + escapeText(a.id) + "@spawt.online", "DTSTAMP:" + stamp(now),
    "DTSTART:" + stamp(new Date(begins)),
    ...(end > begins && end - begins < 86_400_000 ? ["DTEND:" + stamp(new Date(end))] : []),
    "SUMMARY:" + escapeText(a.title), ...(a.place ? ["LOCATION:" + escapeText(a.place)] : []),
    "CLASS:PRIVATE",
    ...(remind && begins - now.getTime() > 3_600_000 ? [
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + escapeText(a.title), "TRIGGER:-PT1H", "END:VALARM",
    ] : []),
    "END:VEVENT", "END:VCALENDAR", "",
  ].map(fold).join("\r\n");
}

export async function openCalendarFile(a: Activity, events: EventIdea[], remind: boolean, title: string) {
  const content = calendarFile(a, events, remind);
  const name = "SPAWT-" + randomUUID() + ".ics";
  if (Platform.OS === "web") {
    const link = document.createElement("a");
    link.href = "data:text/calendar;charset=utf-8," + encodeURIComponent(content);
    link.download = name;
    link.click();
    return;
  }
  const sharing = await import("expo-sharing");
  if (!await sharing.isAvailableAsync()) throw Error("calendar_unavailable");
  const { File, Paths } = await import("expo-file-system");
  const file = new File(Paths.cache, name);
  file.create();
  file.write(content);
  await sharing.shareAsync(file.uri, { mimeType: "text/calendar", UTI: "com.apple.ical.ics", dialogTitle: title });
}
