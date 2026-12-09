// Fiche fraîche (bêta 1, drapeau `beta-fiche-fraiche`) : la logique pure du bloc « Le lieu » et de
// l'itinéraire. Rien ici ne lit le réseau : les lectures et l'envoi sont dans place-freshness.ts.
//
// Règle de la bêta : rien d'inventé. Pas d'horaire, de durée ni de tracé sans source :
// - l'état des horaires vient des créneaux publiés (`openingStatus`, la même règle que la fiche 63) ;
// - la durée du trajet est celle de la case « Trajet » de la fiche (`travelEstimate`) ;
// - un tracé n'existe que s'il vient d'un service d'itinéraire (réponse OSRM validée ici).

import type { DayOfWeek, OpeningSlot } from "../types/place";
import { openingStatus } from "./opening-status";

export const BETA_FICHE_FLAG = "beta-fiche-fraiche";

type Hours = Partial<Record<DayOfWeek, OpeningSlot[]>> | null | undefined;

/** Lundi d'abord, comme la semaine de l'onglet Infos. */
export const WEEK: readonly DayOfWeek[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const JS_DAYS: readonly DayOfWeek[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

/** Sous ce délai avant la fermeture, la ligne dit « Ferme bientôt ». */
export const CLOSING_SOON_MINUTES = 60;

export type HoursLine =
  | { state: "open"; until: string }
  | { state: "soon"; until: string; minutes: number }
  | { state: "closed"; next: { inDays: number; day: DayOfWeek; at: string } | null }
  | { state: "unknown" };

function minutesOf(hhmm: string): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/**
 * L'état du moment, à l'heure du lieu : ouvert jusqu'à…, ferme bientôt (dans N min), fermé (ouvre…).
 * Sans horloge du lieu ou sans horaires publiés pour le jour et la veille, on ne dit rien (« unknown »).
 */
export function hoursLine(hours: Hours, local: Date | undefined, soon = CLOSING_SOON_MINUTES): HoursLine {
  if (!local) return { state: "unknown" };
  const status = openingStatus(hours, local);
  if (status.state !== "open") return status;
  const close = minutesOf(status.until);
  if (close === null) return status;
  const now = local.getHours() * 60 + local.getMinutes();
  const left = (close - now + 1440) % 1440;
  return left > 0 && left <= soon ? { state: "soon", until: status.until, minutes: left } : status;
}

export interface WeekDay {
  day: DayOfWeek;
  today: boolean;
  /** Le lieu a publié ce jour sans aucun créneau : fermé. Un jour non publié n'est pas « fermé ». */
  closed: boolean;
}

/** Les sept pastilles de la ligne des horaires : aujourd'hui marqué, jours fermés barrés. */
export function weekDays(hours: Hours, local: Date | undefined): WeekDay[] {
  const today = local ? JS_DAYS[local.getDay()] : undefined;
  return WEEK.map((day) => {
    const slots = hours?.[day];
    const usable = (slots ?? []).filter((s) => {
      const open = minutesOf(s.open);
      const close = minutesOf(s.close);
      return open !== null && close !== null && open !== close;
    });
    return { day, today: day === today, closed: Array.isArray(slots) && usable.length === 0 };
  });
}

export function hasPublishedHours(hours: Hours): boolean {
  return !!hours && WEEK.some((day) => Array.isArray(hours[day]));
}

export type HoursSource = "equipe" | "lieu" | "signalement";
export const HOURS_SOURCES: readonly HoursSource[] = ["equipe", "lieu", "signalement"];

export type FreshnessAge =
  | { kind: "today" }
  | { kind: "yesterday" }
  | { kind: "days"; days: number }
  | { kind: "date"; date: Date };

/** « Horaires vus il y a 3 jours » : l'écart en jours de calendrier, la date au-delà d'un mois. */
export function freshnessAge(confirmedAt: string | null | undefined, now: Date): FreshnessAge | null {
  if (!confirmedAt) return null;
  const seen = new Date(confirmedAt);
  if (!Number.isFinite(seen.getTime())) return null;
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((day(now) - day(seen)) / 86_400_000);
  if (days <= 0) return { kind: "today" };
  if (days === 1) return { kind: "yesterday" };
  if (days <= 30) return { kind: "days", days };
  return { kind: "date", date: seen };
}

/**
 * Un repère dans l'adresse (« face à… », « derrière… », « carrefour… ») : l'adresse ouest-africaine
 * le porte souvent. Sans repère, la tuile « Repère » invite à le dire.
 */
export function hasLandmark(address: string | null | undefined): boolean {
  if (!address) return false;
  const plain = address.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  return /\b(face|cote|pres|derriere|non loin|carrefour|entre|apres|avant|rond-point|immeuble|angle)\b/.test(plain);
}

export type FreshTile = "numero" | "repere" | "ouvert" | "change";

/** Les invitations de « À toi de le dire », seulement pour ce qui manque en base. */
export function missingTiles(input: {
  phone: string | null | undefined;
  address: string | null | undefined;
  hoursDated: boolean;
  canReport: boolean;
}): FreshTile[] {
  const tiles: FreshTile[] = [];
  if (!input.phone?.trim()) tiles.push("numero");
  if (!hasLandmark(input.address)) tiles.push("repere");
  if (!input.hoursDated) tiles.push("ouvert");
  if (input.canReport) tiles.push("change");
  return tiles;
}

export interface LatLng { lat: number; lng: number }

const coord = (n: number) => Number(n.toFixed(6));

/**
 * « Démarrer le trajet » : le lien d'itinéraire de la 63 (Google Maps), qui ouvre l'app de cartes
 * du téléphone, plus `dir_action=navigate` pour lancer le guidage depuis la position du téléphone.
 */
export function directionsUrl(to: LatLng): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${coord(to.lat)},${coord(to.lng)}&dir_action=navigate`;
}

export const YANGO_ANDROID_PACKAGE = "com.yandex.yango";

/**
 * « Y aller en Yango » : d'abord le lien profond de l'app (course vers le lieu, départ de ta position
 * si on la connaît), puis, si l'app n'est pas là, sa page de téléchargement. Format non documenté
 * publiquement pour Yango : à essayer sur un vrai téléphone.
 */
export function yangoUrls(to: LatLng, from: LatLng | null, os: string): string[] {
  const start = from ? `start-lat=${coord(from.lat)}&start-lon=${coord(from.lng)}&` : "";
  const deep = `yango://route?${start}end-lat=${coord(to.lat)}&end-lon=${coord(to.lng)}`;
  if (os === "android") {
    return [deep, `market://details?id=${YANGO_ANDROID_PACKAGE}`, `https://play.google.com/store/apps/details?id=${YANGO_ANDROID_PACKAGE}`];
  }
  return [deep, "https://yango.com/"];
}

/** La requête d'un service compatible OSRM (`/route/v1/driving/lng,lat;lng,lat`). HTTPS seulement. */
export function routeRequestUrl(base: string | null | undefined, from: LatLng, to: LatLng): string | null {
  const root = (base ?? "").trim().replace(/\/+$/, "");
  if (!/^https:\/\/[^\s/?#]+/i.test(root)) return null;
  return `${root}/route/v1/driving/${coord(from.lng)},${coord(from.lat)};${coord(to.lng)},${coord(to.lat)}?overview=full&geometries=geojson`;
}

export interface RouteLine {
  /** Points [lng, lat], dans l'ordre du trajet. */
  coordinates: [number, number][];
  durationS: number | null;
  distanceM: number | null;
}

const isLngLat = (p: unknown): p is [number, number] =>
  Array.isArray(p) && p.length >= 2 && typeof p[0] === "number" && typeof p[1] === "number"
  && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90;

/** Une réponse OSRM n'est retenue que si elle porte un vrai tracé ; sinon pas de trait du tout. */
export function parseRoute(json: unknown): RouteLine | null {
  if (!json || typeof json !== "object") return null;
  const body = json as { code?: unknown; routes?: unknown };
  if (body.code !== "Ok" || !Array.isArray(body.routes) || !body.routes.length) return null;
  const route = body.routes[0] as { geometry?: { type?: unknown; coordinates?: unknown }; duration?: unknown; distance?: unknown };
  const geometry = route?.geometry;
  if (!geometry || geometry.type !== "LineString" || !Array.isArray(geometry.coordinates)) return null;
  const points = geometry.coordinates;
  if (points.length < 2 || !points.every(isLngLat)) return null;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
  return { coordinates: points.map((p) => [p[0], p[1]] as [number, number]), durationS: num(route.duration), distanceM: num(route.distance) };
}

/** Le cadre [ouest, sud, est, nord] qui contient tous les points ; un point seul reçoit une marge. */
export function boundsOf(points: readonly [number, number][]): [number, number, number, number] | null {
  if (!points.length) return null;
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const [lng, lat] of points) {
    w = Math.min(w, lng); e = Math.max(e, lng);
    s = Math.min(s, lat); n = Math.max(n, lat);
  }
  const pad = 0.002;
  if (e - w < pad) { w -= pad / 2; e += pad / 2; }
  if (n - s < pad) { s -= pad / 2; n += pad / 2; }
  return [w, s, e, n];
}
