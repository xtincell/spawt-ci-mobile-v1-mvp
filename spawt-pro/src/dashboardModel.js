import { affinity, average, DEMO_TODAY, reviews as defaultReviews } from "./model.js";
const dayMs = 86400000;
const iso = (date) => date.toISOString().slice(0, 10);
export function dashboardSnapshot(data, period = 30) {
  const days = Number(period) === 7 ? 7 : 30;
  const through = data.activity?.through || DEMO_TODAY;
  const end = new Date(through + "T12:00:00Z");
  const start = iso(new Date(end.getTime() - (days - 1) * dayMs));
  const seenIds = new Set(), seenPeople = new Set();
  const events = [...(data.activity?.spawts || [])]
    .filter((e) => e.id && e.personId && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && e.date <= through)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .filter((e) => !seenIds.has(e.id) && seenIds.add(e.id))
    .map((e) => {
      const returning = seenPeople.has(e.personId);
      seenPeople.add(e.personId);
      return { ...e, returning };
    });
  const selected = events.filter((e) => e.date >= start);
  const unique = new Set(selected.map((e) => e.personId)).size;
  const returning = new Set(selected.filter((e) => e.returning).map((e) => e.personId)).size;
  const daily = Array.from({ length: days }, (_, index) => {
    const date = iso(new Date(end.getTime() - (days - index - 1) * dayMs));
    const rows = selected.filter((e) => e.date === date);
    return { date, total: rows.length, returning: rows.filter((e) => e.returning).length, first: rows.filter((e) => !e.returning).length };
  });
  const reviews = (data.reviews || defaultReviews).filter((r) => r.date >= start && r.date <= through);
  const ratings = [
    { key: "cuisine", label: "Cuisine", description: "Ce qui se passe dans l’assiette" },
    { key: "cadre", label: "Cadre", description: "L’envie de prendre son temps" },
    { key: "service", label: "Service", description: "L’attention, du début à la fin" },
  ].map((r) => ({ ...r, value: average(reviews, r.key) }));
  const weakest = [...ratings].filter((r) => r.value !== null).sort((a, b) => a.value - b.value)[0];
  const attention = weakest && weakest.value < 4 ? reviews.filter((r) => r[weakest.key] <= 3).sort((a, b) => b.date.localeCompare(a.date)) : [];
  const actions = data.actions.filter((a) => a.status !== "Terminé").sort((a, b) => a.date.localeCompare(b.date));
  const priority = attention.length ? actions.find((a) => a.category === weakest?.label) : actions[0];
  const upcoming = data.programs.filter((p) => p.status === "Publié" && p.date >= through).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const tastes = Object.entries(reviews.reduce((counts, r) => {
    for (const taste of new Set(r.tastes)) counts[taste] = (counts[taste] || 0) + 1;
    return counts;
  }, {})).map(([label, count]) => ({ label, count, shared: data.place.tastes.includes(label) })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "fr"));
  const profiles = reviews.filter((r) => r.relevant !== false).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const readiness = [
    { label: "Adresse", ready: Boolean(data.place.address?.trim()) },
    { label: "Horaires", ready: data.place.hours?.length === 7 && data.place.hours.every((h) => h.closed || (h.open && h.close)) },
    { label: "Contact", ready: Boolean(data.place.phone?.trim() || data.place.email?.trim()) },
    { label: "Menu & tarifs", ready: data.menu.length > 0 && data.menu.every((m) => m.name?.trim() && Number.isFinite(Number(m.price)) && Number(m.price) >= 0) },
    { label: "Photos", ready: Boolean(data.place.photo) },
  ];
  return { days, start, through, hasActivity: Array.isArray(data.activity?.spawts), spawts: selected.length, unique, returning, returnRate: unique ? Math.round(returning / unique * 100) : null, daily, reviews, ratings, weakest, attention, actions, priority, upcoming, tastes, profiles, strongAffinities: reviews.filter((r) => affinity(r, data.place.tastes).strong).length, readiness };
}
