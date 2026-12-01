// Espaces Pro — contenu des cinq rubriques, en lecture seule. Chaque onglet
// reprend ce que la rubrique correspondante de SPAWT Pro montre au restaurateur.

import { useMemo, useState } from "react";
import {
  ACTION_STATUSES,
  PROGRAM_STATUSES,
  RATINGS,
  average,
  dashboardSnapshot,
  isLate,
  reviewsForPeriod,
  themesOf,
  throughOf,
  type ProReview,
  type ProWorkspaceData,
} from "./logic";
import { Badge, Figures, ProImage, RatingRow, count, dayLong, dayShort, money, plural, score } from "./parts";

const CRITERION_PHRASE: Record<string, string> = { Cuisine: "La cuisine", Cadre: "Le cadre", Service: "Le service" };

// ── Dashboard ─────────────────────────────────────────────────────────
export function DashboardPanel({ data }: { data: ProWorkspaceData }) {
  const [period, setPeriod] = useState<7 | 30>(30);
  const s = useMemo(() => dashboardSnapshot(data, period), [data, period]);
  const max = Math.max(2, ...s.daily.map((d) => d.total));
  const focus = s.attention[0];
  const program = s.upcoming[0];
  return (
    <>
      <header className="pro-mirror__panel-head">
        <div>
          <h2>Dashboard</h2>
          <p>Du {dayShort(s.start)} au {dayLong(s.through)}. Les chiffres que le restaurateur voit sur son accueil.</p>
        </div>
        <label className="pro-mirror__period">
          Période
          <select value={period} onChange={(e) => setPeriod(Number(e.target.value) === 7 ? 7 : 30)}>
            <option value={7}>7 derniers jours</option>
            <option value={30}>30 derniers jours</option>
          </select>
        </label>
      </header>

      <Figures label="Activité du lieu" items={[
        ["Spawts", s.hasActivity ? count(s.spawts) : "—", "Visites confirmées sur place"],
        ["Spawters accueillis", s.hasActivity ? count(s.unique) : "—", "Personnes distinctes sur la période"],
        ["Spawters de retour", s.returnRate === null ? "—" : `${s.returnRate} %`, s.hasActivity ? `${s.returning} sur ${s.unique} ont déjà spawté ici` : "Fréquentation non renseignée"],
        ["Retours partagés", count(s.reviews.length), plural(s.reviews.filter((r) => r.detailed).length, "retour détaillé", "retours détaillés")],
      ]} />

      <section className="pro-mirror__block" aria-label="Les visites au fil des jours">
        <h3>Les visites au fil des jours</h3>
        {!s.hasActivity ? (
          <p className="pro-mirror__empty">La fréquentation n’est pas encore renseignée dans cet espace.</p>
        ) : s.spawts === 0 ? (
          <p className="pro-mirror__empty">Aucun spawt sur la période.</p>
        ) : (
          <>
            <p className="pro-mirror__legend"><span className="is-first">Première visite</span><span className="is-back">De retour</span></p>
            <ol className={`pro-mirror__days pro-mirror__days--${s.days}`}>
              {s.daily.map((d, i) => (
                <li key={d.date} aria-label={`${dayLong(d.date)} : ${d.total} spawts, dont ${d.returning} de retour`}>
                  <span className="pro-mirror__day-bar" aria-hidden="true">
                    <span className="is-first" style={{ height: `${(d.first / max) * 100}%` }} />
                    <span className="is-back" style={{ height: `${(d.returning / max) * 100}%` }} />
                  </span>
                  <span className={s.days === 7 || i % 6 === 0 || i === s.daily.length - 1 ? "pro-mirror__day-label" : "pro-mirror__day-label is-hidden"} aria-hidden="true">
                    {dayShort(d.date)}
                  </span>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>

      <div className="pro-mirror__columns pro-mirror__columns--pair">
        <section className="pro-mirror__block" aria-label="Ce qu’ils ont vécu">
          <h3>Ce qu’ils ont vécu</h3>
          <p className="pro-mirror__meta">{plural(s.reviews.length, "retour", "retours")} sur la période</p>
          <ul className="pro-mirror__ratings">
            {s.ratings.map((r) => <RatingRow key={r.key} label={r.label} value={r.value} hint={r.description} />)}
          </ul>
        </section>

        <section className="pro-mirror__block" aria-label="La prochaine amélioration">
          <h3>La prochaine amélioration</h3>
          <p>
            {focus && s.weakest
              ? `${CRITERION_PHRASE[s.weakest.label] ?? s.weakest.label} mérite l’attention : ${plural(s.attention.length, "retour pointe", "retours pointent")} une expérience à améliorer.`
              : s.priority ? "Une piste est en cours." : "Rien à signaler sur la période."}
          </p>
          {focus && <blockquote className="pro-mirror__quote">« {focus.comment} » <cite>{focus.name}{focus.stage ? `, ${focus.stage}` : ""}</cite></blockquote>}
          {s.priority ? (
            <p className="pro-mirror__pairs-line"><strong>{s.priority.title}</strong> · {s.priority.status} · pour le {dayShort(s.priority.date)}</p>
          ) : focus ? (
            <p className="pro-mirror__meta">Aucune amélioration en cours sur ce critère.</p>
          ) : null}
          <p className="pro-mirror__meta">{plural(s.actions.length, "amélioration à suivre", "améliorations à suivre")}</p>
        </section>

        <section className="pro-mirror__block" aria-label="Des goûts qui se croisent">
          <h3>Des goûts qui se croisent</h3>
          {s.tastes.length === 0 ? (
            <p className="pro-mirror__empty">Les goûts apparaîtront avec les premiers retours.</p>
          ) : (
            <ul className="pro-mirror__tastes">
              {s.tastes.slice(0, 3).map((t) => (
                <li key={t.label}>
                  <span>{t.label}{t.shared && <Badge tone="ok">Goût du lieu</Badge>}</span>
                  <span className="pro-mirror__num">{t.count} sur {s.reviews.length}</span>
                </li>
              ))}
            </ul>
          )}
          {s.profiles.length > 0 && <p className="pro-mirror__meta">Profils pertinents : {s.profiles.slice(0, 3).map((p) => p.name).join(", ")}</p>}
        </section>

        <section className="pro-mirror__block" aria-label="Une raison de revenir">
          <h3>Une raison de revenir</h3>
          {program ? (
            <div className="pro-mirror__program">
              <ProImage value={program.image} alt="" className="pro-mirror__thumb" />
              <div>
                <p><strong>{program.title || "Sans titre"}</strong></p>
                <p className="pro-mirror__meta">{dayLong(program.date)}{program.time ? ` · ${program.time.replace(":", " h ")}` : ""} · {program.kind} · {money(program.price)}</p>
              </div>
            </div>
          ) : (
            <p className="pro-mirror__empty">Aucun programme publié à venir.</p>
          )}
        </section>
      </div>

      <section className="pro-mirror__block" aria-label="Préparer la sortie">
        <h3>{s.readiness.every((r) => r.ready) ? "Fiche prête pour une première visite" : "Fiche à compléter"}</h3>
        <ul className="pro-mirror__checks">
          {s.readiness.map((r) => <li key={r.label} className={r.ready ? "is-ready" : "is-missing"}>{r.label}<span className="pro-mirror__sr"> : {r.ready ? "renseigné" : "à compléter"}</span></li>)}
        </ul>
      </section>
    </>
  );
}

// ── Ma fiche ──────────────────────────────────────────────────────────
export function PlacePanel({ data }: { data: ProWorkspaceData }) {
  const { place, menu } = data;
  return (
    <>
      <header className="pro-mirror__panel-head">
        <div>
          <h2>Ma fiche</h2>
          <p>La fiche du lieu et son menu, tels que le restaurateur les a renseignés.</p>
        </div>
      </header>
      <div className="pro-mirror__place">
        <section className="pro-mirror__block" aria-label="Le lieu">
          <h3>Le lieu</h3>
          <dl className="pro-mirror__pairs">
            <div><dt>Nom</dt><dd>{place.name || "—"}</dd></div>
            <div><dt>Catégorie</dt><dd>{place.category || "—"}</dd></div>
            <div><dt>Quartier</dt><dd>{place.neighborhood || "—"}</dd></div>
            <div><dt>Adresse</dt><dd>{place.address || "—"}</dd></div>
            <div><dt>Téléphone</dt><dd>{place.phone || "—"}</dd></div>
            <div><dt>E-mail</dt><dd>{place.email || "—"}</dd></div>
          </dl>
          {place.description && <p className="pro-mirror__description">{place.description}</p>}
          {place.tastes.length > 0 && (
            <ul className="pro-mirror__chips" aria-label="Goûts du lieu">{place.tastes.map((t) => <li key={t}>{t}</li>)}</ul>
          )}
        </section>
        <figure className="pro-mirror__photo">
          <ProImage value={place.photo} alt={`Photo de la fiche de ${place.name || "l’établissement"}`} />
        </figure>
      </div>

      <section className="pro-mirror__block" aria-label="Horaires">
        <h3>Horaires</h3>
        {place.hours.length === 0 ? (
          <p className="pro-mirror__empty">Horaires non renseignés.</p>
        ) : (
          <table className="pro-mirror__hours">
            <tbody>
              {place.hours.map((h) => (
                <tr key={h.day}>
                  <th scope="row">{h.day}</th>
                  <td>{h.closed ? "Fermé" : h.open && h.close ? `${h.open.replace(":", " h ")} – ${h.close.replace(":", " h ")}` : "À préciser"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="pro-mirror__block" aria-label="Menu">
        <h3>Menu</h3>
        {menu.length === 0 ? (
          <p className="pro-mirror__empty">Aucun plat renseigné.</p>
        ) : (
          <ul className="pro-mirror__menu">
            {menu.map((m) => (
              <li key={m.id}>
                <ProImage value={m.image} alt="" className="pro-mirror__thumb" />
                <div>
                  <p><strong>{m.name || "Plat sans nom"}</strong> <span className="pro-mirror__meta">{m.category}</span></p>
                  {m.description && <p className="pro-mirror__meta">{m.description}</p>}
                </div>
                <span className="pro-mirror__price">{money(m.price)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

// ── Programmes & promos ──────────────────────────────────────────────
const programTone = (status: string) => (status === "Publié" ? "ok" : status === "Archivé" ? "neutral" : "warn");

export function ProgramsPanel({ data }: { data: ProWorkspaceData }) {
  const through = throughOf(data);
  const programs = [...data.programs].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  return (
    <>
      <header className="pro-mirror__panel-head">
        <div>
          <h2>Programmes & promos</h2>
          <p>Les expériences préparées par le lieu, publiées ou non.</p>
        </div>
      </header>
      <ul className="pro-mirror__chips" aria-label="Programmes par statut">
        {PROGRAM_STATUSES.map((status) => <li key={status}>{status} · {data.programs.filter((p) => p.status === status).length}</li>)}
      </ul>
      {programs.length === 0 ? (
        <p className="pro-mirror__empty">Aucun programme pour l’instant.</p>
      ) : (
        <ul className="pro-mirror__programs">
          {programs.map((p) => (
            <li key={p.id}>
              <ProImage value={p.image} alt="" className="pro-mirror__thumb" />
              <div>
                <p><strong>{p.title || "Sans titre"}</strong> <Badge tone={programTone(p.status)}>{p.status || "Statut inconnu"}</Badge>{p.date && p.date < through && p.status === "Publié" && <> <Badge>Passé</Badge></>}</p>
                <p className="pro-mirror__meta">{dayLong(p.date)}{p.time ? ` · ${p.time.replace(":", " h ")}` : ""} · {p.kind || "Programme"} · {money(p.price)}</p>
                {p.description && <p>{p.description}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

// ── Retour des spawters ──────────────────────────────────────────────
export function FeedbackPanel({ data }: { data: ProWorkspaceData }) {
  const [period, setPeriod] = useState<"7" | "30" | "all">("30");
  const rows = useMemo(() => reviewsForPeriod(data, period), [data, period]);
  const themes = themesOf(rows);
  return (
    <>
      <header className="pro-mirror__panel-head">
        <div>
          <h2>Retour des spawters</h2>
          <p>La synthèse et les retours que lit le restaurateur, avec les réponses qu’il a enregistrées.</p>
        </div>
        <label className="pro-mirror__period">
          Période
          <select value={period} onChange={(e) => setPeriod(e.target.value === "7" ? "7" : e.target.value === "all" ? "all" : "30")}>
            <option value="7">7 derniers jours</option>
            <option value="30">30 derniers jours</option>
            <option value="all">Tous les retours</option>
          </select>
        </label>
      </header>

      <div className="pro-mirror__columns pro-mirror__columns--2">
        <section className="pro-mirror__block" aria-label="Synthèse des notes">
          <h3>Synthèse des notes</h3>
          <p className="pro-mirror__meta">{plural(rows.length, "retour", "retours")} sur la période</p>
          <ul className="pro-mirror__ratings">
            {RATINGS.map((r) => <RatingRow key={r.key} label={r.label} value={average(rows, r.key)} />)}
          </ul>
        </section>
        <section className="pro-mirror__block" aria-label="Thèmes qui reviennent">
          <h3>Thèmes qui reviennent</h3>
          {themes.length === 0 ? (
            <p className="pro-mirror__empty">Aucun thème sur la période.</p>
          ) : (
            <ul className="pro-mirror__tastes">
              {themes.map(([theme, n]) => <li key={theme}><span>{theme}</span><span className="pro-mirror__num">{n}</span></li>)}
            </ul>
          )}
        </section>
      </div>

      <section className="pro-mirror__block" aria-label="Retours">
        <h3>Retours</h3>
        {rows.length === 0 ? (
          <p className="pro-mirror__empty">Aucun retour sur la période.</p>
        ) : (
          <ul className="pro-mirror__reviews">
            {rows.map((r) => <ReviewItem key={r.id} review={r} reply={data.replies[r.id]} />)}
          </ul>
        )}
      </section>
    </>
  );
}

function ReviewItem({ review: r, reply }: { review: ProReview; reply?: string }) {
  return (
    <li aria-label={`Retour de ${r.name || "spawter"}`}>
      <div className="pro-mirror__review-head">
        <p>
          <strong>{r.name || "Spawter"}</strong>
          {r.stage && <> <Badge tone="gold">{r.stage}</Badge></>}
          {r.palais && <span className="pro-mirror__meta"> · {r.palais}</span>}
        </p>
        <p className="pro-mirror__meta">{dayLong(r.date)}{r.visits !== null ? ` · ${plural(r.visits, "visite", "visites")}` : ""}</p>
      </div>
      <p className="pro-mirror__scores">
        {RATINGS.map((k) => (
          <span key={k.key} className={r[k.key] !== null && (r[k.key] as number) <= 2 ? "pro-mirror__low" : undefined}>
            {k.label} {score(r[k.key])}
          </span>
        ))}
        {r.theme && <span>Thème : {r.theme}</span>}
      </p>
      {r.comment && <p>{r.comment}</p>}
      {r.detail && (
        <details>
          <summary>Retour détaillé</summary>
          <p>{r.detail}</p>
        </details>
      )}
      <p className={reply ? "pro-mirror__reply" : "pro-mirror__reply is-empty"}>
        {reply ? <><strong>Réponse du lieu :</strong> {reply}</> : "Pas encore de réponse du lieu."}
      </p>
    </li>
  );
}

// ── Améliorer l'expérience ───────────────────────────────────────────
export function ActionsPanel({ data }: { data: ProWorkspaceData }) {
  const through = throughOf(data);
  const authors = Object.fromEntries(data.reviews.map((r) => [r.id, r.name]));
  return (
    <>
      <header className="pro-mirror__panel-head">
        <div>
          <h2>Améliorer l’expérience</h2>
          <p>Le plan d’amélioration du lieu, relié aux retours qui l’ont inspiré. Échéances lues au {dayLong(through)}.</p>
        </div>
      </header>
      <div className="pro-mirror__columns">
        {ACTION_STATUSES.map((status) => {
          const items = data.actions.filter((a) => a.status === status).sort((a, b) => a.date.localeCompare(b.date));
          return (
            <section key={status} className="pro-mirror__block" aria-label={status}>
              <h3>{status} <span className="pro-mirror__meta">· {items.length}</span></h3>
              {items.length === 0 ? (
                <p className="pro-mirror__empty">Rien ici.</p>
              ) : (
                <ul className="pro-mirror__actions">
                  {items.map((a) => (
                    <li key={a.id}>
                      <p><strong>{a.title || "Sans titre"}</strong></p>
                      <p className="pro-mirror__meta">
                        {a.category || "Sans catégorie"} · pour le {dayShort(a.date)}
                        {isLate(a, through) && <> <Badge tone="ko">En retard</Badge></>}
                      </p>
                      {a.note && <p>{a.note}</p>}
                      {a.source && <p className="pro-mirror__meta">Inspirée du retour de {authors[a.source] || "un spawter"}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
