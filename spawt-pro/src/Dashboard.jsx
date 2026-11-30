import { useMemo, useState } from "react";
import { ArrowRight, CalendarDays, Check, ChevronRight, CircleHelp, Leaf, MapPin, MessageCircle, Plus, RotateCcw, Sparkles, Sprout, Users, Utensils } from "lucide-react";
import { dashboardSnapshot } from "./dashboardModel.js";
import { money } from "./model.js";
import { ProfilePeek } from "./Feedback.jsx";
import "./dashboard.css";

const date = (value, long = false) => new Date(value + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: long ? "long" : "short", ...(long ? { year: "numeric" } : {}) });
const score = (value) => value === null ? "—" : value.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export default function Dashboard({ data, onNavigate, onFeedback, onProfile, onAction, onPrepareAction, onProgram, onCreateProgram }) {
  const [period, setPeriod] = useState(30);
  const [activeDate, setActiveDate] = useState(null);
  const snapshot = useMemo(() => dashboardSnapshot(data, period), [data, period]);
  const active = snapshot.daily.find((d) => d.date === activeDate) || snapshot.daily.at(-1);
  const max = Math.ceil(Math.max(2, ...snapshot.daily.map((d) => d.total)) / 2) * 2;
  const program = snapshot.upcoming[0];
  const topTastes = snapshot.tastes.slice(0, 3);
  const ready = snapshot.readiness.every((item) => item.ready);
  const focusReview = snapshot.attention[0];
  const reviewLink = (options = {}) => onFeedback({ period: String(period), ...options });
  const stats = [
    { label: "Spawts", value: snapshot.hasActivity ? snapshot.spawts : "—", detail: "Visites confirmées sur place", Icon: MapPin },
    { label: "Spawters accueillis", value: snapshot.hasActivity ? snapshot.unique : "—", detail: "Personnes distinctes sur la période", Icon: Users },
    { label: "Spawters de retour", value: snapshot.hasActivity && snapshot.returnRate !== null ? `${snapshot.returnRate} %` : "—", detail: snapshot.hasActivity ? `${snapshot.returning} sur ${snapshot.unique} ont déjà spawté ici` : "Fréquentation à renseigner", Icon: RotateCcw },
    { label: "Retours partagés", value: snapshot.reviews.length, detail: `${snapshot.reviews.filter((r) => r.detailed).length} retours détaillés à écouter`, Icon: MessageCircle },
  ];
  return (
    <div className="dashboard">
      <div className="dashboard-heading">
        <div>
          <p className="page-intro">Ton lieu, ta voix, tes chiffres.</p>
          <h1>Dashboard</h1>
          <p>Les bons palais. Les bons moments. L’envie de revenir.</p>
        </div>
        <label className="dashboard-period">
          <CalendarDays size={17} />
          <select aria-label="Période du dashboard" value={period} onChange={(e) => { setPeriod(Number(e.target.value)); setActiveDate(null); }}>
            <option value={7}>7 derniers jours</option>
            <option value={30}>30 derniers jours</option>
          </select>
        </label>
      </div>
      <div className="dashboard-context">
        <span><span className="live-dot" />{data.place.name} · {date(snapshot.start)} au {date(snapshot.through, true)}</span>
        <span className="dashboard-demo">Données fictives de démonstration</span>
      </div>

      <section className="dashboard-stats" aria-label="Activité du lieu">
        {stats.map(({ label, value, detail, Icon }) => (
          <article className="dashboard-stat" key={label}>
            <div><Icon size={17} /><h2>{label}</h2></div>
            <strong>{value}</strong>
            <p>{detail}</p>
          </article>
        ))}
      </section>

      <div className="dashboard-main-grid">
        <section className="dashboard-panel dashboard-activity" aria-label="Les visites au fil des jours">
          <div className="dashboard-section-heading">
            <div><h2>Ils viennent. Ils reviennent.</h2><p>Chaque spawt raconte une visite dans ton lieu.</p></div>
            <span className="dashboard-chart-unit">Spawts / jour</span>
          </div>
          {snapshot.hasActivity && snapshot.spawts > 0 ? (
            <>
              <div className="dashboard-chart-legend"><span><i />Première visite</span><span><i />De retour</span></div>
              <div className={`dashboard-chart days-${period}`}>
                <div className="dashboard-chart-axis" aria-hidden="true"><span>{max}</span><span>{Math.round(max / 2)}</span><span>0</span></div>
                <div className="dashboard-chart-plot">
                  {[0, 1, 2].map((n) => <div key={n} className="dashboard-gridline" style={{ top: `${n * 50}%` }} />)}
                  <div className="dashboard-chart-bars">
                    {snapshot.daily.map((day, index) => (
                      <button key={day.date} className={`dashboard-day ${active.date === day.date ? "active" : ""}`} aria-label={`${date(day.date, true)} : ${day.total} spawts, dont ${day.returning} visites de retour`} aria-pressed={active.date === day.date} onMouseEnter={() => setActiveDate(day.date)} onFocus={() => setActiveDate(day.date)} onClick={() => setActiveDate(day.date)}>
                        <span className="dashboard-bar-space"><span className="dashboard-bar" style={{ height: `${day.total / max * 100}%`, minHeight: day.total ? 3 : 2 }}>
                          <span className="returning" style={{ flex: day.returning }} /><span className="first" style={{ flex: day.first }} />
                        </span></span>
                        <span className={`dashboard-day-label ${period === 7 || index % 6 === 0 || index === snapshot.daily.length - 1 ? "show" : ""}`}>{date(day.date)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="dashboard-chart-readout" aria-live="polite"><strong>{date(active.date)}</strong><span>{active.total} spawts</span><span>{active.first} premières visites</span><span>{active.returning} de retour</span></div>
            </>
          ) : <div className="dashboard-empty"><MapPin size={26} /><h3>{snapshot.hasActivity ? "Les prochains spawts arrivent." : "La fréquentation n’est pas encore renseignée."}</h3><p>Un spawt confirme qu’une personne a vécu ton lieu.</p><button className="text-link" onClick={() => onNavigate("place")}>Préparer ma fiche<ArrowRight size={14} /></button></div>}
          <p className="dashboard-chart-note"><MapPin size={14} />Spawter, c’est confirmer sa visite. Un retour au lieu compte comme un nouveau spawt.</p>
        </section>

        <section className="dashboard-priority" aria-label="La prochaine amélioration">
          <span className="dashboard-priority-label"><Sprout size={18} />Pour le prochain bon moment</span>
          <h2>{focusReview ? `${snapshot.weakest.label === "Service" ? "Le service" : snapshot.weakest.label === "Cuisine" ? "La cuisine" : "Le cadre"} mérite ton attention.` : snapshot.priority ? "Une piste à faire avancer." : "La suite se prépare ici."}</h2>
          <p>{focusReview ? `${snapshot.attention.length} ${snapshot.attention.length > 1 ? "retours pointent" : "retour pointe"} une expérience à améliorer. Un bon point de départ pour donner envie de revenir.` : snapshot.priority ? "Les idées des spawters deviennent des améliorations concrètes pour ton lieu." : "Un programme, une nouvelle formule : donne une nouvelle raison de venir."}</p>
          {focusReview && <blockquote><p>« {focusReview.comment} »</p><button onClick={() => onProfile(focusReview)}>{focusReview.name}<span>{focusReview.stage}</span><ArrowRight size={13} /></button></blockquote>}
          {snapshot.priority ? <button className="dashboard-priority-action" onClick={() => onAction(snapshot.priority)}><span><small>{snapshot.priority.status} · pour le {date(snapshot.priority.date)}</small><strong>{snapshot.priority.title}</strong></span><ChevronRight size={20} /></button> : focusReview ? <button className="button dashboard-gold" onClick={() => onPrepareAction(focusReview)}>Préparer une amélioration<ArrowRight size={16} /></button> : <button className="button dashboard-gold" onClick={onCreateProgram}>Créer une expérience<Plus size={16} /></button>}
          <button className="dashboard-priority-footer" onClick={() => onNavigate("actions")}>Mon plan d’amélioration<span>{snapshot.actions.length} à suivre<ArrowRight size={14} /></span></button>
        </section>
      </div>

      <div className="dashboard-detail-grid">
        <section className="dashboard-panel dashboard-experience">
          <div className="dashboard-section-heading"><div><h2>Ce qu’ils ont vécu</h2><p>{snapshot.reviews.length} retours sur la période</p></div><Leaf size={20} /></div>
          <div className="dashboard-ratings">
            {snapshot.ratings.map((rating) => {
              const Icon = rating.key === "cuisine" ? Utensils : rating.key === "cadre" ? Leaf : Users;
              return <div key={rating.key} className={rating.value !== null && rating.value < 4 ? "attention" : ""}><div><Icon size={16} /><span>{rating.label}</span><strong>{score(rating.value)}<small> / 5</small></strong></div><div className="dashboard-rating-track"><span style={{ width: `${(rating.value || 0) * 20}%` }} /></div></div>;
            })}
          </div>
          <p className="dashboard-card-caption">Le plaisir de l’assiette, du lieu et du moment, vus par les spawters.</p>
          <button className="dashboard-card-link" onClick={() => reviewLink()}>Lire la synthèse des retours<ArrowRight size={16} /></button>
        </section>

        <section className="dashboard-panel dashboard-audience">
          <div className="dashboard-section-heading"><div><h2>Des goûts qui se croisent</h2><p>Ce qui intéresse tes spawters</p></div><Users size={20} /></div>
          {topTastes.length ? <div className="dashboard-tastes">{topTastes.map((taste) => <div key={taste.label}><div><span>{taste.label}</span><small>{taste.count} sur {snapshot.reviews.length}</small></div><div className="dashboard-taste-track"><span style={{ width: `${taste.count / snapshot.reviews.length * 100}%` }} /></div></div>)}</div> : <p className="dashboard-card-caption">Leurs goûts apparaîtront avec les premiers retours.</p>}
          <div className="dashboard-people" aria-label="Quelques profils à connaître">
            {snapshot.profiles.slice(0, 3).map((person) => <div key={person.id}><span className={`avatar ${person.color}`}>{person.initials}</span><ProfilePeek person={person} place={data.place} onOpen={onProfile} /></div>)}
          </div>
          <button className="dashboard-card-link" onClick={() => reviewLink({ tab: "people" })}>Voir les spawters pertinents<ArrowRight size={16} /></button>
        </section>

        <section className="dashboard-panel dashboard-next">
          <div className="dashboard-section-heading"><div><h2>Une raison de revenir</h2><p>Le prochain programme publié</p></div><CalendarDays size={20} /></div>
          {program ? <><div className="dashboard-program-image"><img src={`/brand/${program.image}.webp`} alt={`${program.title} · image générée`} /><span>{date(program.date)}<small>{program.time.replace(":", " h ")}</small></span></div><h3>{program.title}</h3><p className="dashboard-program-meta">{program.kind} · {money(program.price)}</p><button className="dashboard-card-link" onClick={() => onProgram(program)}>Préparer ce moment<ArrowRight size={16} /></button></> : <div className="dashboard-empty"><Sparkles size={25} /><p>Une occasion de se retrouver commence par une idée.</p><button className="button" onClick={onCreateProgram}>Créer une expérience<Plus size={15} /></button></div>}
        </section>
      </div>

      <section className="dashboard-readiness" aria-label="Préparer la sortie">
        <div className="dashboard-readiness-title"><span><Check size={20} /></span><div><h2>{ready ? "Prêts pour leur première visite." : "Préparons leur première visite."}</h2><p>Les informations utiles pour choisir sans mauvaise surprise.</p></div></div>
        <div className="dashboard-readiness-checks">{snapshot.readiness.map((item) => <span key={item.label} className={item.ready ? "ready" : "missing"}>{item.ready ? <Check size={13} /> : <CircleHelp size={13} />}{item.label}</span>)}</div>
        <button className="button" onClick={() => onNavigate("place")}>Ma fiche<ArrowRight size={15} /></button>
      </section>
      <details className="dashboard-definitions"><summary><CircleHelp size={14} />Comment lire ce dashboard</summary><p>La promesse SPAWT : « Plus jamais le goumin d’un mauvais restau ». Les spawts sont des visites confirmées ; un même spawter peut en réaliser plusieurs. Le pourcentage de retour compte les personnes ayant déjà spawté ici, sur les personnes accueillies pendant la période. Les goûts décrivent les auteurs des retours affichés, pas toute la clientèle. Les notes sont les moyennes des avis sur la période. Programmes et améliorations reflètent leur état actuel.</p><p>Le Jardin, les spawts, les profils et les avis sont fictifs. La démonstration est arrêtée au {date(snapshot.through, true)}. Ces chiffres ne représentent pas la fréquentation d’un établissement réel.</p></details>
    </div>
  );
}
