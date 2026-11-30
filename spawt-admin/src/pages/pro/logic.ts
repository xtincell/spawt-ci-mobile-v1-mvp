// Espaces Pro — lecture des données d'un espace SPAWT Pro et calculs affichés.
//
// Les calculs du dashboard et de la synthèse des retours sont repris de
// spawt-pro/src/dashboardModel.js et spawt-pro/src/model.js (branche main,
// commit 30b69bc) : l'équipe doit lire exactement les chiffres que voit le
// restaurateur. Toute modification de ces règles côté Pro doit être reportée
// ici, et inversement. Les tests reprennent ceux de Pro.

/** Date de la démonstration de Pro, utilisée quand l'espace n'en porte pas. */
export const PRO_DEMO_TODAY = "2026-11-04";

export interface ProHours { day: string; closed: boolean; open: string; close: string }
export interface ProPlace {
  name: string;
  category: string;
  neighborhood: string;
  address: string;
  phone: string;
  email: string;
  description: string;
  tastes: string[];
  hours: ProHours[];
  photo: string;
}
export interface ProMenuItem { id: string; name: string; category: string; price: number | null; description: string; image: string }
export interface ProProgram { id: string; title: string; kind: string; description: string; date: string; time: string; price: number | null; status: string; image: string }
export interface ProAction { id: string; title: string; category: string; date: string; status: string; source: string; note: string }
export interface ProReview {
  id: string;
  name: string;
  palais: string;
  stage: string;
  tastes: string[];
  specialties: string[];
  badges: string[];
  reputation: string;
  date: string;
  cuisine: number | null;
  cadre: number | null;
  service: number | null;
  theme: string;
  detailed: boolean;
  comment: string;
  detail: string;
  visits: number | null;
  relevant: boolean;
}
export interface ProSpawt { id: string; date: string; personId: string }
export interface ProWorkspaceData {
  /** `null` : fréquentation non renseignée (à distinguer d'une liste vide). */
  activity: { through: string; spawts: ProSpawt[] } | null;
  place: ProPlace;
  menu: ProMenuItem[];
  programs: ProProgram[];
  actions: ProAction[];
  reviews: ProReview[];
  replies: Record<string, string>;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown) => (typeof v === "string" ? v : "");
const day = (v: unknown) => (typeof v === "string" && DAY.test(v) ? v : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const rating = (v: unknown) => { const n = num(v); return n !== null && n >= 0 && n <= 5 ? n : null; };
const texts = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "") : []);
const objects = (v: unknown) => (Array.isArray(v) ? v.filter(isObject) : []);

/**
 * Lit le contenu `data` d'un espace sans lui faire confiance : un champ absent
 * ou d'un autre type devient vide, jamais une valeur inventée.
 */
export function readWorkspaceData(raw: unknown): ProWorkspaceData {
  const data = isObject(raw) ? raw : {};
  const place = isObject(data.place) ? data.place : {};
  const activity = isObject(data.activity) && Array.isArray(data.activity.spawts)
    ? {
        through: day(data.activity.through) || PRO_DEMO_TODAY,
        spawts: objects(data.activity.spawts)
          .map((s) => ({ id: text(s.id), date: day(s.date), personId: text(s.personId) }))
          .filter((s) => s.id && s.date && s.personId),
      }
    : null;
  return {
    activity,
    place: {
      name: text(place.name),
      category: text(place.category),
      neighborhood: text(place.neighborhood),
      address: text(place.address),
      phone: text(place.phone),
      email: text(place.email),
      description: text(place.description),
      tastes: texts(place.tastes),
      hours: objects(place.hours).map((h) => ({ day: text(h.day), closed: h.closed === true, open: text(h.open), close: text(h.close) })),
      photo: text(place.photo),
    },
    menu: objects(data.menu).map((m, i) => ({
      id: text(m.id) || `plat-${i}`, name: text(m.name), category: text(m.category), price: num(m.price), description: text(m.description), image: text(m.image),
    })),
    programs: objects(data.programs).map((p, i) => ({
      id: text(p.id) || `programme-${i}`, title: text(p.title), kind: text(p.kind), description: text(p.description),
      date: day(p.date), time: text(p.time), price: num(p.price), status: text(p.status), image: text(p.image),
    })),
    actions: objects(data.actions).map((a, i) => ({
      id: text(a.id) || `action-${i}`, title: text(a.title), category: text(a.category), date: day(a.date),
      status: text(a.status), source: text(a.source), note: text(a.note),
    })),
    reviews: objects(data.reviews).map((r, i) => ({
      id: text(r.id) || `avis-${i}`, name: text(r.name), palais: text(r.palais), stage: text(r.stage),
      tastes: texts(r.tastes), specialties: texts(r.specialties), badges: texts(r.badges), reputation: text(r.reputation),
      date: day(r.date), cuisine: rating(r.cuisine), cadre: rating(r.cadre), service: rating(r.service),
      theme: text(r.theme), detailed: r.detailed === true, comment: text(r.comment), detail: text(r.detail),
      visits: num(r.visits), relevant: r.relevant !== false,
    })),
    replies: isObject(data.replies)
      ? Object.fromEntries(Object.entries(data.replies).filter((e): e is [string, string] => typeof e[1] === "string" && e[1].trim() !== ""))
      : {},
  };
}

const DAY_MS = 86_400_000;
const iso = (date: Date) => date.toISOString().slice(0, 10);
const noon = (value: string) => new Date(`${value}T12:00:00Z`);

export type RatingKey = "cuisine" | "cadre" | "service";
export const RATINGS: { key: RatingKey; label: string; description: string }[] = [
  { key: "cuisine", label: "Cuisine", description: "Ce qui se passe dans l’assiette" },
  { key: "cadre", label: "Cadre", description: "L’envie de prendre son temps" },
  { key: "service", label: "Service", description: "L’attention, du début à la fin" },
];

/** Moyenne d'un critère ; `null` sans note (jamais un zéro inventé). */
export function average(rows: ProReview[], key: RatingKey): number | null {
  const values = rows.map((r) => r[key]).filter((v): v is number => v !== null);
  return values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null;
}

/** Date d'arrêt de l'espace : celle de son activité, sinon celle de la démonstration. */
export const throughOf = (data: ProWorkspaceData) => data.activity?.through || PRO_DEMO_TODAY;

/** Repris de dashboardSnapshot (spawt-pro/src/dashboardModel.js). */
export function dashboardSnapshot(data: ProWorkspaceData, period: 7 | 30 = 30) {
  const days = period === 7 ? 7 : 30;
  const through = throughOf(data);
  const end = noon(through);
  const start = iso(new Date(end.getTime() - (days - 1) * DAY_MS));
  const seenIds = new Set<string>();
  const seenPeople = new Set<string>();
  const events = [...(data.activity?.spawts ?? [])]
    .filter((e) => e.date <= through)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .filter((e) => !seenIds.has(e.id) && Boolean(seenIds.add(e.id)))
    .map((e) => {
      const returning = seenPeople.has(e.personId);
      seenPeople.add(e.personId);
      return { ...e, returning };
    });
  const selected = events.filter((e) => e.date >= start);
  const unique = new Set(selected.map((e) => e.personId)).size;
  const returning = new Set(selected.filter((e) => e.returning).map((e) => e.personId)).size;
  const daily = Array.from({ length: days }, (_, index) => {
    const date = iso(new Date(end.getTime() - (days - index - 1) * DAY_MS));
    const rows = selected.filter((e) => e.date === date);
    const back = rows.filter((e) => e.returning).length;
    return { date, total: rows.length, returning: back, first: rows.length - back };
  });
  const reviews = data.reviews.filter((r) => r.date && r.date >= start && r.date <= through);
  const ratings = RATINGS.map((r) => ({ ...r, value: average(reviews, r.key) }));
  const weakest = [...ratings].filter((r) => r.value !== null).sort((a, b) => (a.value as number) - (b.value as number))[0];
  const attention = weakest && (weakest.value as number) < 4
    ? reviews.filter((r) => (r[weakest.key] ?? 5) <= 3).sort((a, b) => b.date.localeCompare(a.date))
    : [];
  const actions = data.actions.filter((a) => a.status !== "Terminé").sort((a, b) => a.date.localeCompare(b.date));
  const priority = attention.length ? actions.find((a) => a.category === weakest?.label) : actions[0];
  const upcoming = data.programs
    .filter((p) => p.status === "Publié" && p.date >= through)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const tasteCounts = reviews.reduce<Record<string, number>>((counts, r) => {
    for (const taste of new Set(r.tastes)) counts[taste] = (counts[taste] || 0) + 1;
    return counts;
  }, {});
  const tastes = Object.entries(tasteCounts)
    .map(([label, count]) => ({ label, count, shared: data.place.tastes.includes(label) }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "fr"));
  const profiles = reviews.filter((r) => r.relevant).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const readiness = [
    { label: "Adresse", ready: Boolean(data.place.address.trim()) },
    { label: "Horaires", ready: data.place.hours.length === 7 && data.place.hours.every((h) => h.closed || (h.open && h.close)) },
    { label: "Contact", ready: Boolean(data.place.phone.trim() || data.place.email.trim()) },
    { label: "Menu & tarifs", ready: data.menu.length > 0 && data.menu.every((m) => m.name.trim() && m.price !== null && m.price >= 0) },
    { label: "Photos", ready: Boolean(data.place.photo) },
  ];
  return {
    days, start, through, hasActivity: data.activity !== null,
    spawts: selected.length, unique, returning, returnRate: unique ? Math.round((returning / unique) * 100) : null,
    daily, reviews, ratings, weakest, attention, actions, priority, upcoming, tastes, profiles, readiness,
  };
}
export type DashboardSnapshot = ReturnType<typeof dashboardSnapshot>;

/** Retours d'une période, du plus récent au plus ancien (selectReviews de Pro, filtre de période). */
export function reviewsForPeriod(data: ProWorkspaceData, period: "7" | "30" | "all") {
  const cutoff = noon(throughOf(data));
  cutoff.setUTCDate(cutoff.getUTCDate() - Number(period));
  return data.reviews
    .filter((r) => period === "all" || (r.date && noon(r.date) >= cutoff))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Thèmes des retours, du plus cité au moins cité (synthèse de Feedback.jsx). */
export function themesOf(rows: ProReview[]) {
  const counts = rows.reduce<Record<string, number>>((o, r) => {
    if (r.theme) o[r.theme] = (o[r.theme] || 0) + 1;
    return o;
  }, {});
  return Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr"));
}

export const ACTION_STATUSES = ["À faire", "En cours", "Terminé"] as const;
export const PROGRAM_STATUSES = ["Publié", "Brouillon", "En pause", "Archivé"] as const;

/** Une amélioration non terminée dont l'échéance est passée à la date de l'espace. */
export const isLate = (action: ProAction, through: string) => action.status !== "Terminé" && Boolean(action.date) && action.date < through;

/** Ligne de la vue d'ensemble : ce qui permet de repérer un espace à aider. */
export function overviewOf(data: ProWorkspaceData) {
  const s = dashboardSnapshot(data, 30);
  return {
    through: s.through,
    hasActivity: s.hasActivity,
    spawts: s.spawts,
    unique: s.unique,
    returnRate: s.returnRate,
    reviews: s.reviews.length,
    weakest: s.weakest ?? null,
    openActions: s.actions.length,
    lateActions: s.actions.filter((a) => isLate(a, s.through)).length,
    nextProgram: s.upcoming[0] ?? null,
    missing: s.readiness.filter((r) => !r.ready).map((r) => r.label),
  };
}
export type ProOverview = ReturnType<typeof overviewOf>;
