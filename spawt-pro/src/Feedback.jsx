import { useState } from "react";
import {
  ArrowRight,
  Award,
  CalendarDays,
  CheckCheck,
  Clock3,
  Leaf,
  MessageCircle,
  Search,
  ShieldCheck,
  Sprout,
  Star,
  Users,
  Utensils,
  X,
} from "lucide-react";
import { affinity, average } from "./model.js";
const number = (n) =>
  n === null
    ? "—"
    : n.toLocaleString("fr-FR", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      });
const date = (d) =>
  new Date(d + "T12:00:00Z").toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
  });
export function Reputation({ person, compact = false }) {
  return (
    <div className={`reputation ${compact ? "compact" : ""}`}>
      <span
        className={`stage ${["Djidji", "Guide"].includes(person.stage) ? "experienced" : ""}`}
      >
        <Award size={13} />
        {person.stage || "Explorateur"}
      </span>
      {!compact && (
        <>
          <span>
            <ShieldCheck size={13} />
            {person.reputation || "Contributeur"}
          </span>
          <span>{person.reviewCount || person.visits} retours partagés</span>
        </>
      )}
    </div>
  );
}
export function ProfilePeek({ person, place, onOpen }) {
  const common = affinity(person, place.tastes).matching;
  return (
    <span className="profile-peek">
      <button className="name-button" onClick={() => onOpen(person)}>
        {person.name}
        <Reputation person={person} compact />
      </button>
      <span className="peek-bubble" role="tooltip">
        <strong>
          {person.name} · {person.stage}
        </strong>
        <span>{person.specialties?.join(" · ")}</span>
        <span>
          {person.reputation} · {person.reviewCount} retours
        </span>
        <span>
          {common.length
            ? common.join(" · ")
            : "De nouvelles occasions à explorer"}
        </span>
        <span className="peek-badges">
          {person.badges?.map((b) => (
            <i key={b}>
              <Award size={12} />
              {b}
            </i>
          ))}
        </span>
      </span>
    </span>
  );
}
export default function Feedback({
  initialTab = "summary",
  rows,
  allReviews,
  visibleReviews,
  place,
  period,
  setPeriod,
  query,
  setQuery,
  filter,
  setFilter,
  sort,
  setSort,
  onProfile,
  onAction,
  onPlan,
}) {
  const [tab, setTab] = useState(initialTab),
    [peopleFilter, setPeopleFilter] = useState("relevant");
  const themes = Object.entries(
    rows.reduce((o, r) => ((o[r.theme] = (o[r.theme] || 0) + 1), o), {}),
  ).sort((a, b) => b[1] - a[1]);
  const gotoPeople = () => {
    setTab("people");
    setQuery("");
    setFilter("all");
  };
  const people = allReviews
    .filter(
      (r) =>
        peopleFilter === "all" ||
        (peopleFilter === "experienced" &&
          ["Djidji", "Guide"].includes(r.stage)) ||
        (peopleFilter === "relevant" && r.relevant !== false),
    )
    .filter((r) =>
      (r.name + " " + r.specialties?.join(" ") + " " + r.tastes.join(" "))
        .toLocaleLowerCase("fr")
        .includes(query.toLocaleLowerCase("fr")),
    )
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
  return (
    <>
      <div
        className="feedback-sections"
        role="tablist"
        aria-label="Vues des retours"
      >
        <button
          role="tab"
          aria-selected={tab === "summary"}
          className={tab === "summary" ? "active" : ""}
          onClick={() => {
            setTab("summary");
            setQuery("");
            setFilter("all");
          }}
        >
          <MessageCircle size={17} />
          Synthèse des retours
        </button>
        <button
          role="tab"
          aria-selected={tab === "people"}
          className={tab === "people" ? "active" : ""}
          onClick={gotoPeople}
        >
          <Users size={17} />
          Spawters pertinents
          <span>{allReviews.filter((p) => p.relevant !== false).length}</span>
        </button>
      </div>
      {tab === "summary" ? (
        <section aria-label="Synthèse des retours">
          <div className="section-line">
            <span>
              <span className="live-dot" />
              {rows.length} retours · Le Jardin
              <span className="subtle"> · données fictives</span>
            </span>
            <label className="select-wrap">
              <CalendarDays size={16} />
              <select
                aria-label="Période des retours"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
              >
                <option value="7">7 derniers jours</option>
                <option value="30">30 derniers jours</option>
                <option value="all">Tous les retours</option>
              </select>
            </label>
          </div>
          <div className="rating-summary">
            {[
              ["cuisine", "Cuisine", Utensils, "Les saveurs dans l’assiette"],
              ["cadre", "Cadre", Leaf, "L’ambiance et le lieu"],
              ["service", "Service", Users, "L’attention et le rythme"],
            ].map(([k, title, Icon, caption]) => (
              <article className={`rating-card ${k}`} key={k}>
                <div className="rating-top">
                  <span className="rating-icon">
                    <Icon size={21} />
                  </span>
                  <h2>{title}</h2>
                  <span className="subtle">{rows.length} avis</span>
                </div>
                <div className="rating-value">
                  <strong>{number(average(rows, k))}</strong>
                  <span>/ 5</span>
                  <span className="stars">
                    {Array.from({ length: 5 }, (_, i) => (
                      <Star
                        key={i}
                        size={15}
                        fill={
                          (average(rows, k) || 0) >= i + 0.5
                            ? "currentColor"
                            : "none"
                        }
                      />
                    ))}
                  </span>
                </div>
                <p>{caption}</p>
              </article>
            ))}
          </div>
          <div className="synthesis-panels">
            <section className="insight-panel">
              <div className="small-heading">
                <MessageCircle size={18} />
                <h2>Ce que racontent les sorties</h2>
              </div>
              <p>Les thèmes qui reviennent dans les retours.</p>
              {themes.map(([theme, count]) => (
                <button
                  className={`theme-row ${query === theme ? "active" : ""}`}
                  key={theme}
                  onClick={() => setQuery(query === theme ? "" : theme)}
                >
                  <span>{theme}</span>
                  <span className="theme-track">
                    <i
                      style={{
                        width:
                          (count / Math.max(...themes.map((t) => t[1]))) * 100 +
                          "%",
                      }}
                    />
                  </span>
                  <b>{count}</b>
                </button>
              ))}
            </section>
            <section className="people-invitation">
              <div className="avatar-stack">
                {allReviews
                  .filter((r) => r.relevant !== false)
                  .slice(0, 4)
                  .map((p) => (
                    <span className={`avatar ${p.color}`} key={p.id}>
                      {p.initials}
                    </span>
                  ))}
              </div>
              <h2>Des voix à mieux connaître.</h2>
              <p>
                Djidjis, Guides, passionnés de brunch ou de cuisine locale :
                repère les profils qui éclairent ton expérience.
              </p>
              <button className="button primary" onClick={gotoPeople}>
                Voir les spawters pertinents
                <ArrowRight size={16} />
              </button>
              <span className="invitation-note">
                Statut, spécialités et badges visibles dès la lecture.
              </span>
            </section>
          </div>
          <section className="summary-verbatims">
            <div className="verbatim-heading">
              <div>
                <h2>Les retours, en contexte</h2>
                <p>Les points appréciés et les pistes pour progresser.</p>
              </div>
              <button className="text-link" onClick={onPlan}>
                Mon plan d’amélioration
                <ArrowRight size={14} />
              </button>
            </div>
            <div className="search-toolbar">
              <label className="search">
                <Search size={17} />
                <input
                  aria-label="Rechercher un spawter ou un retour"
                  placeholder="Un plat, un sujet, un retour…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                {query && (
                  <button
                    className="icon-button"
                    aria-label="Effacer la recherche"
                    onClick={() => setQuery("")}
                  >
                    <X size={14} />
                  </button>
                )}
              </label>
              <div className="verbatim-filters">
                <select
                  aria-label="Filtrer les retours"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="all">Tous les retours</option>
                  <option value="detailed">Retours détaillés</option>
                  <option value="critical">Pistes d’amélioration</option>
                </select>
                <select
                  aria-label="Trier les retours"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  <option value="recent">Plus récents</option>
                  <option value="lowest">Points à améliorer</option>
                </select>
              </div>
            </div>
            <div className="verbatim-grid">
              {visibleReviews.map((r) => (
                <article className="verbatim-card" key={r.id}>
                  <div className="verbatim-top">
                    <span className={`avatar ${r.color}`}>{r.initials}</span>
                    <ProfilePeek person={r} place={place} onOpen={onProfile} />
                    <time>{date(r.date)}</time>
                  </div>
                  <blockquote>« {r.comment} »</blockquote>
                  <div className="verbatim-bottom">
                    <span className="badge">{r.theme}</span>
                    {r.detailed && (
                      <span className="quality">
                        <CheckCheck size={14} />
                        Retour détaillé
                      </span>
                    )}
                    <button className="text-link" onClick={() => onProfile(r)}>
                      Lire le retour
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
            {!visibleReviews.length && (
              <div className="empty">
                <h3>Aucun retour avec ces critères</h3>
                <button
                  className="button"
                  onClick={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                >
                  Réinitialiser les filtres
                </button>
              </div>
            )}
          </section>
        </section>
      ) : (
        <section className="people-view" aria-label="Spawters pertinents">
          <div className="people-heading">
            <div>
              <h2>Les bons profils pour ton lieu</h2>
              <p>
                Leurs goûts, leur expérience et leurs spécialités expliquent
                leur pertinence.
              </p>
            </div>
            <button
              className="text-link"
              onClick={() => {
                setTab("summary");
                setQuery("");
              }}
            >
              Revenir à la synthèse
              <ArrowRight size={15} />
            </button>
          </div>
          <div className="people-tools">
            <div className="tabs">
              {[
                ["relevant", "Pour Le Jardin"],
                ["experienced", "Djidjis & Guides"],
                ["all", "Tous les profils"],
              ].map(([v, l]) => (
                <button
                  key={v}
                  className={peopleFilter === v ? "selected" : ""}
                  aria-pressed={peopleFilter === v}
                  onClick={() => setPeopleFilter(v)}
                >
                  {l}
                </button>
              ))}
            </div>
            <label className="search">
              <Search size={16} />
              <input
                aria-label="Rechercher un profil ou une spécialité"
                value={query}
                placeholder="Un nom, une spécialité…"
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </div>
          <div className="people-grid">
            {people.map((person) => {
              const common = affinity(person, place.tastes).matching;
              return (
                <article className="person-card" key={person.id}>
                  <div className="person-heading">
                    <span className={`avatar large ${person.color}`}>
                      {person.initials}
                    </span>
                    <div>
                      <ProfilePeek
                        person={person}
                        place={place}
                        onOpen={onProfile}
                      />
                      <p>{person.palais}</p>
                    </div>
                  </div>
                  <Reputation person={person} />
                  <h3>Ses spécialités</h3>
                  <div className="specialties">
                    {person.specialties?.map((t) => (
                      <span key={t}>{t}</span>
                    ))}
                  </div>
                  <div className="person-badges">
                    {person.badges?.map((b) => (
                      <span key={b}>
                        <Award size={15} />
                        {b}
                      </span>
                    ))}
                  </div>
                  <div className="person-fit">
                    <Sprout size={17} />
                    <p>
                      {common.length ? (
                        <>
                          Vous partagez <strong>{common.join(" et ")}</strong>.
                        </>
                      ) : (
                        <>
                          Un regard pour explorer{" "}
                          <strong>
                            {person.specialties?.[0]?.toLowerCase()}
                          </strong>
                          .
                        </>
                      )}
                    </p>
                  </div>
                  <button className="button" onClick={() => onProfile(person)}>
                    Ouvrir le Palais et ses retours
                    <ArrowRight size={15} />
                  </button>
                </article>
              );
            })}
          </div>
          {!people.length && (
            <div className="empty">
              <h3>Aucun profil avec ces critères</h3>
              <button
                className="button"
                onClick={() => {
                  setQuery("");
                  setPeopleFilter("all");
                }}
              >
                Voir tous les profils
              </button>
            </div>
          )}
          <p className="affinity-note">
            <ShieldCheck size={15} />
            Les repères de pertinence décrivent des expériences et des goûts
            complémentaires. Un avis critique reste utile.
          </p>
        </section>
      )}
    </>
  );
}
