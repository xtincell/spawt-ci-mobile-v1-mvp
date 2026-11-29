// Section Quiz — le back-office du Quiz Palais dans l'admin général.
// Reprend, onglet par onglet, ce que montre `public/admin.html` du quiz :
// mêmes lectures (aperçu, leads, export) et même action (version des tables).
// L'accès passe par la session de cet admin (voir src/lib/quizAdmin.ts) ; le
// mot de passe et le code de récupération de l'ancien back-office n'y sont pas.

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import {
  QUIZ_ARCHETYPES,
  checkQuizAccess,
  downloadQuizExport,
  loadQuizGallery,
  loadQuizLeads,
  loadQuizStats,
  quizAdminUrl,
  quizFailure,
  quizTableImage,
  setQuizTableVersion,
  type QuizAccess,
  type QuizFailure,
  type QuizGalleryVersions,
  type QuizLeads,
  type QuizStats,
  type QuizTableVersion,
} from "../../lib/quizAdmin";
import "./quiz.css";

const TABS = [
  ["apercu", "Aperçu"],
  ["leads", "Leads"],
  ["contacts", "Contacts"],
  ["galerie", "Galerie"],
  ["acces", "Accès"],
] as const;
type TabKey = (typeof TABS)[number][0];
const isTab = (value: string | null): value is TabKey => TABS.some(([key]) => key === value);

const LEADS_REFRESH_MS = 30_000;
const numberFormat = new Intl.NumberFormat("fr-FR");
const timeFormat = new Intl.DateTimeFormat("fr-FR", { timeStyle: "medium", timeZone: "Africa/Abidjan" });
const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Africa/Abidjan" });
const dateTimeFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Abidjan" });
const weekdayFormat = new Intl.DateTimeFormat("fr-FR", { weekday: "short", timeZone: "UTC" });
const dayNumberFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", timeZone: "UTC" });

function formatDate(iso: string | null | undefined, format: Intl.DateTimeFormat): string {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "—" : format.format(date);
}

const FAILURES: Record<QuizFailure, { title: string; detail: string; retry: boolean }> = {
  not_configured: {
    title: "La section Quiz n’est pas configurée dans cette version de l’admin.",
    detail: "L’adresse du quiz (VITE_QUIZ_ADMIN_URL) doit être posée au moment de construire l’admin.",
    retry: false,
  },
  bridge_off: {
    title: "Le quiz n’accepte pas encore la connexion de l’admin.",
    detail: "Le pont équipe n’est pas activé sur le serveur du quiz : STAFF_AUTH_URL et STAFF_AUTH_ANON_KEY sont à poser dans Coolify, puis le quiz est à redéployer.",
    retry: true,
  },
  session: {
    title: "Ta session n’est plus valable pour le quiz.",
    detail: "Déconnecte-toi puis reconnecte-toi à l’admin, et reviens sur cette page.",
    retry: true,
  },
  forbidden: {
    title: "Ton rôle ne donne pas accès au quiz.",
    detail: "Le quiz n’ouvre son back-office qu’aux rôles choisis par l’équipe (administrateurs par défaut).",
    retry: false,
  },
  rate_limited: {
    title: "Trop de demandes refusées depuis cette connexion.",
    detail: "Le quiz bloque les nouvelles tentatives pendant une minute. Réessaie ensuite.",
    retry: true,
  },
  unavailable: {
    title: "Le quiz ne répond pas pour le moment.",
    detail: "Aucun chiffre n’est remplacé par zéro. Réessaie dans un instant.",
    retry: true,
  },
};

function FailureNotice({ failure, onRetry, busy }: { failure: QuizFailure; onRetry?: () => void; busy?: boolean }) {
  const copy = FAILURES[failure];
  return (
    <div className="quiz-admin__notice" role="alert">
      <p className="quiz-admin__notice-title">{copy.title}</p>
      <p>{copy.detail}</p>
      <div className="quiz-admin__notice-actions">
        {copy.retry && onRetry && (
          <button type="button" onClick={onRetry} disabled={busy}>
            {busy ? "Nouvel essai…" : "Réessayer"}
          </button>
        )}
        {quizAdminUrl && failure !== "forbidden" && (
          <a href={`${quizAdminUrl}/admin`} target="_blank" rel="noreferrer">Ouvrir l’ancien back-office du quiz</a>
        )}
      </div>
    </div>
  );
}

type Loaded<T> = { data: T | null; failure: QuizFailure | null; loading: boolean; at: Date | null };

/** Charge une lecture du quiz ; en cas d'échec, les derniers chiffres reçus restent affichés. */
function useQuizData<T>(load: () => Promise<T>, refreshMs?: number) {
  const [state, setState] = useState<Loaded<T>>({ data: null, failure: null, loading: true, at: null });
  const alive = useRef(true);
  const reload = useCallback(async () => {
    setState((current) => ({ ...current, loading: true }));
    try {
      const data = await load();
      if (alive.current) setState({ data, failure: null, loading: false, at: new Date() });
    } catch (error) {
      if (alive.current) setState((current) => ({ ...current, failure: quizFailure(error), loading: false }));
    }
  }, [load]);
  useEffect(() => {
    alive.current = true;
    void reload();
    const timer = refreshMs ? setInterval(() => void reload(), refreshMs) : null;
    return () => {
      alive.current = false;
      if (timer) clearInterval(timer);
    };
  }, [reload, refreshMs]);
  return { ...state, reload };
}

function PanelStatus<T>({ query, children }: { query: Loaded<T> & { reload: () => void }; children: (data: T) => ReactNode }) {
  if (!query.data) {
    if (query.failure) return <FailureNotice failure={query.failure} onRetry={query.reload} busy={query.loading} />;
    return <p role="status">Chargement…</p>;
  }
  return (
    <>
      {query.failure && (
        <div className="quiz-admin__stale" role="alert">
          <p>
            Actualisation impossible : {FAILURES[query.failure].title.replace(/\.$/, "")}.
            {query.at ? ` Chiffres affichés : ceux de ${timeFormat.format(query.at)}.` : ""}
          </p>
          <button type="button" onClick={query.reload} disabled={query.loading}>Réessayer</button>
        </div>
      )}
      {children(query.data)}
    </>
  );
}

function Figures({ items }: { items: readonly (readonly [label: string, value: number, hint: string])[] }) {
  return (
    <dl className="quiz-admin__figures">
      {items.map(([label, value, hint]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{numberFormat.format(value)}</dd>
          <dd className="quiz-admin__figure-hint">{hint}</dd>
        </div>
      ))}
    </dl>
  );
}

function Bars({ title, items, empty }: { title: string; items: { label: string; n: number }[]; empty: string }) {
  const max = Math.max(1, ...items.map((item) => item.n));
  return (
    <section className="quiz-admin__block" aria-label={title}>
      <h3>{title}</h3>
      {items.length === 0 ? (
        <p className="quiz-admin__empty">{empty}</p>
      ) : (
        <ul className="quiz-admin__bars">
          {items.map((item, index) => (
            <li key={`${item.label}-${index}`}>
              <span className="quiz-admin__bar-label">{item.label}</span>
              <span className="quiz-admin__bar-track" aria-hidden="true">
                <span style={{ width: `${Math.round((item.n / max) * 100)}%` }} />
              </span>
              <span className="quiz-admin__bar-count">{numberFormat.format(item.n)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Refreshed({ query, auto }: { query: Loaded<unknown> & { reload: () => void }; auto?: boolean }) {
  return (
    <div className="quiz-admin__refresh">
      <p role="status">
        {query.loading && !query.at ? "Chargement…" : query.at ? `Actualisé à ${timeFormat.format(query.at)}, heure d’Abidjan` : ""}
        {auto && query.at ? " · mise à jour toutes les 30 secondes" : ""}
      </p>
      <button type="button" onClick={query.reload} disabled={query.loading}>
        {query.loading ? "Actualisation…" : "Actualiser"}
      </button>
    </div>
  );
}

function OverviewPanel() {
  const query = useQuizData<QuizStats>(loadQuizStats);
  return (
    <>
      <header className="quiz-admin__panel-head">
        <div>
          <h2>Aperçu général</h2>
          <p>Vue d’ensemble des inscrits à La Meute.</p>
        </div>
        <Refreshed query={query} />
      </header>
      <PanelStatus query={query}>
        {(stats) => (
          <>
            <Figures items={[
              ["Total inscrits", stats.total, "Spawters de La Meute"],
              ["Via parrainage", stats.via_parrainage, "Ont été recommandés"],
              ["Archétypes", stats.par_archetype.length, "Profils différents"],
            ]} />
            <Bars
              title="Répartition par archétype"
              items={stats.par_archetype.map((row) => ({ label: row.archetype_name ?? "—", n: row.n }))}
              empty="Aucun inscrit pour l’instant."
            />
            <section className="quiz-admin__block" aria-label="Derniers inscrits">
              <h3>Derniers inscrits</h3>
              {stats.recent.length === 0 ? (
                <p className="quiz-admin__empty">Aucun inscrit pour l’instant.</p>
              ) : (
                <div className="quiz-admin__table">
                  <table>
                    <thead>
                      <tr><th scope="col">E-mail</th><th scope="col">Archétype</th><th scope="col">Inscrit le</th></tr>
                    </thead>
                    <tbody>
                      {stats.recent.map((row, index) => (
                        <tr key={`${row.email}-${row.created_at}-${index}`}>
                          <td>{row.email ?? "—"}</td>
                          <td>{row.archetype_name ?? "—"}</td>
                          <td>{formatDate(row.created_at, dateFormat)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </PanelStatus>
    </>
  );
}

const OBSERVATION_LABELS: Record<string, string> = {
  NOT_CONNECTED: "Connexion à établir",
  CONFIG_ERROR: "Connexion à corriger",
  UNAVAILABLE: "État momentanément indisponible",
  WAITING: "Première réception en attente",
  PENDING: "Transmission en cours",
  RETRYING: "Réception non confirmée · reprise automatique",
  REFUSED: "Réception refusée · connexion à corriger",
  RECEIVED: "Dernière observation reçue",
};

function Badge({ tone, children }: { tone: "ok" | "ko" | "off"; children: ReactNode }) {
  return <span className={`quiz-admin__badge quiz-admin__badge--${tone}`}>{children}</span>;
}

function LeadsPanel() {
  const query = useQuizData<QuizLeads>(loadQuizLeads, LEADS_REFRESH_MS);
  return (
    <>
      <header className="quiz-admin__panel-head">
        <div>
          <h2>Leads en direct</h2>
          <p>Source de vérité de l’acquisition. Les sondes « smoke-test » sont exclues des compteurs.</p>
        </div>
        <Refreshed query={query} auto />
      </header>
      <PanelStatus query={query}>
        {(leads) => {
          const maxDay = Math.max(1, ...leads.per_day.map((day) => day.n));
          const observation = leads.brand_observation ?? { state: "UNAVAILABLE" };
          const brevo = leads.brevo;
          return (
            <>
              <Figures items={[
                ["Total leads", leads.total, "Depuis le lancement"],
                ["Aujourd’hui", leads.today, "Inscrits du jour"],
                ["7 derniers jours", leads.last7, "Semaine glissante"],
                ["Via parrainage", leads.via_parrainage, "Arrivés par un lien ?ref="],
              ]} />
              <section className="quiz-admin__block" aria-label="Inscriptions des 7 derniers jours">
                <h3>Inscriptions, 7 derniers jours</h3>
                <ol className="quiz-admin__days">
                  {leads.per_day.map((day) => (
                    <li key={day.day}>
                      <span className="quiz-admin__day-count">{numberFormat.format(day.n)}</span>
                      <span className="quiz-admin__day-track" aria-hidden="true">
                        <span style={{ height: `${Math.max(2, Math.round((day.n / maxDay) * 100))}%` }} />
                      </span>
                      <span className="quiz-admin__day-label">
                        <span className="quiz-admin__day-name">{weekdayFormat.format(new Date(`${day.day}T00:00:00Z`))} </span>
                        {dayNumberFormat.format(new Date(`${day.day}T00:00:00Z`))}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
              <Bars
                title="Répartition par source"
                items={leads.by_source.map((row) => ({ label: row.source ?? "direct", n: row.n }))}
                empty="Aucun lead pour l’instant."
              />
              <Bars
                title="Répartition par archétype"
                items={leads.by_archetype.map((row) => ({ label: row.archetype_name ?? "—", n: row.n }))}
                empty="Aucun archétype pour l’instant."
              />
              <section className="quiz-admin__block" aria-label="Top parrains">
                <h3>Top parrains</h3>
                {leads.top_parrains.length === 0 ? (
                  <p className="quiz-admin__empty">Aucun parrainage pour l’instant.</p>
                ) : (
                  <div className="quiz-admin__table">
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">Rang</th><th scope="col">Code</th><th scope="col">Archétype</th>
                          <th scope="col">Pionnier n°</th><th scope="col" className="quiz-admin__num">Parrainages</th>
                        </tr>
                      </thead>
                      <tbody>
                        {leads.top_parrains.map((row, index) => (
                          <tr key={row.referral_code}>
                            <td>{index + 1}</td>
                            <td className="quiz-admin__code">{row.referral_code}</td>
                            <td>{row.archetype_name ?? "—"}</td>
                            <td>{row.pionnier}</td>
                            <td className="quiz-admin__num">{numberFormat.format(row.referral_count)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
              <section className="quiz-admin__block" aria-label="Dossier de marque">
                <h3>Dossier de marque, résultats du quiz</h3>
                <Badge tone={observation.state === "RECEIVED" ? "ok" : ["REFUSED", "CONFIG_ERROR", "UNAVAILABLE"].includes(observation.state) ? "ko" : "off"}>
                  {OBSERVATION_LABELS[observation.state] ?? "État à vérifier"}
                </Badge>
                <p className="quiz-admin__meta">
                  {"last_received_at" in observation && observation.last_received_at
                    ? `${observation.verified ?? 0} cartes à six réponses vérifiables · ${observation.unknown ?? 0} sans questionnaire vérifiable · ${observation.inconsistent ?? 0} résultats à rapprocher. Observation du ${formatDate(observation.observed_at, dateTimeFormat)}, reçue le ${formatDate(observation.last_received_at, dateTimeFormat)}. ${observation.pending ? "Une nouvelle observation attend sa réception. " : ""}Les contacts et les réponses individuelles restent dans le quiz ; le dossier reçoit leur répartition mesurée.`
                    : "La répartition des réponses et profils déclarés rejoint le dossier après confirmation de sa réception. Les anciennes cartes sans réponses conservées restent identifiées comme telles."}
                </p>
              </section>
              <section className="quiz-admin__block" aria-label="Brevo">
                <h3>Brevo, e-mails de suivi</h3>
                <Badge tone={!brevo.configured ? "off" : brevo.last_ok === false ? "ko" : brevo.last_ok === true ? "ok" : "off"}>
                  {!brevo.configured ? "Non configuré" : brevo.last_ok === false ? "Dernier envoi en échec" : brevo.last_ok === true ? "Dernier envoi réussi" : "Configuré · aucun envoi encore"}
                </Badge>
                {brevo.configured ? (
                  <dl className="quiz-admin__pairs">
                    <div><dt>Liste</dt><dd>{brevo.list_id ?? "—"}</dd></div>
                    <div><dt>Envoyés</dt><dd>{numberFormat.format(brevo.pushed)}</dd></div>
                    <div><dt>Échecs</dt><dd>{numberFormat.format(brevo.failed)}</dd></div>
                    <div><dt>En file</dt><dd>{numberFormat.format(brevo.queued)}</dd></div>
                    {brevo.last_at && <div><dt>Dernier essai</dt><dd>{formatDate(brevo.last_at, dateTimeFormat)}</dd></div>}
                    {brevo.last_error && <div><dt>Dernière erreur</dt><dd>{brevo.last_error}</dd></div>}
                  </dl>
                ) : (
                  <p className="quiz-admin__meta">
                    La clé brevo_api_key est à insérer dans la table app_config du quiz (ou la variable BREVO_API_KEY) pour activer les e-mails de suivi.
                  </p>
                )}
              </section>
            </>
          );
        }}
      </PanelStatus>
    </>
  );
}

function ContactsPanel() {
  const stats = useQuizData<QuizStats>(loadQuizStats);
  const [state, setState] = useState<{ busy: boolean; done: boolean; failure: QuizFailure | null }>({ busy: false, done: false, failure: null });

  async function onExport() {
    setState({ busy: true, done: false, failure: null });
    try {
      const blob = await downloadQuizExport();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `spawt-meute-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setState({ busy: false, done: true, failure: null });
    } catch (error) {
      setState({ busy: false, done: false, failure: quizFailure(error) });
    }
  }

  const total = stats.data?.total;
  return (
    <>
      <header className="quiz-admin__panel-head">
        <div>
          <h2>Export des contacts et du questionnaire</h2>
          <p>La liste complète des inscrits, avec leurs données.</p>
        </div>
      </header>
      <section className="quiz-admin__block quiz-admin__export" aria-label="Fichier CSV complet">
        <h3>Fichier CSV complet</h3>
        <p>
          Contacts, profil déclaré, parrainage, ville, source et date d’inscription, ainsi que les six réponses
          retenues et la version du questionnaire quand elles sont disponibles. Les réponses historiques manquantes
          restent vides. Encodé en UTF-8 avec BOM : le fichier s’ouvre dans Excel sans problème d’accents.
        </p>
        <p className="quiz-admin__meta">
          Ce fichier contient des téléphones et des adresses e-mail : garde-le sur un poste de l’équipe.
        </p>
        <div className="quiz-admin__export-actions">
          <button type="button" className="btn-primary" onClick={() => void onExport()} disabled={state.busy}>
            {state.busy ? "Préparation…" : "Télécharger le CSV"}
          </button>
          <p role="status">
            {state.done
              ? "Fichier téléchargé."
              : total === undefined
                ? ""
                : total > 0
                  ? `${numberFormat.format(total)} contact${total > 1 ? "s" : ""} dans la base`
                  : "Aucun contact pour l’instant"}
          </p>
        </div>
        {state.failure && <FailureNotice failure={state.failure} onRetry={() => void onExport()} busy={state.busy} />}
      </section>
    </>
  );
}

function TableImage({ archetype, version }: { archetype: string; version: QuizTableVersion }) {
  const [missing, setMissing] = useState(false);
  if (missing) return <span className="quiz-admin__table-missing">Image absente</span>;
  return <img src={quizTableImage(archetype, version)} alt="" loading="lazy" onError={() => setMissing(true)} />;
}

function GalleryPanel() {
  const query = useQuizData<QuizGalleryVersions>(loadQuizGallery);
  const [versions, setVersions] = useState<QuizGalleryVersions | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [result, setResult] = useState<{ archetype: string; failure: QuizFailure | null } | null>(null);
  useEffect(() => {
    if (query.data) setVersions(query.data);
  }, [query.data]);

  async function onChoose(archetype: string, version: QuizTableVersion) {
    setSaving(archetype);
    setResult(null);
    try {
      setVersions(await setQuizTableVersion(archetype, version));
      setResult({ archetype, failure: null });
    } catch (error) {
      setResult({ archetype, failure: quizFailure(error) });
    } finally {
      setSaving(null);
    }
  }

  return (
    <>
      <header className="quiz-admin__panel-head">
        <div>
          <h2>Galerie des tables</h2>
          <p>La version active (A ou B) de chaque table d’archétype. Le choix est visible aussitôt dans le quiz public.</p>
        </div>
        <Refreshed query={query} />
      </header>
      <PanelStatus query={query}>
        {(loaded) => {
          const current = versions ?? loaded;
          return (
            <ul className="quiz-admin__gallery">
              {QUIZ_ARCHETYPES.map(([key, name]) => {
                // Même défaut que le quiz public : sans réglage, la version B est servie.
                const active = current[key] ?? "b";
                const busy = saving === key;
                return (
                  <li key={key} aria-label={name}>
                    <div className="quiz-admin__gallery-head">
                      <h3>{name}</h3>
                      <span className="quiz-admin__code">{key}</span>
                    </div>
                    <div className="quiz-admin__versions">
                      {(["a", "b"] as const).map((version) => {
                        const isActive = active === version;
                        const label = `Version ${version.toUpperCase()}`;
                        return (
                          <div key={version} className={isActive ? "quiz-admin__version is-active" : "quiz-admin__version"}>
                            <TableImage archetype={key} version={version} />
                            <p className="quiz-admin__version-name">{label}</p>
                            {isActive ? (
                              <p className="quiz-admin__version-state">Active</p>
                            ) : (
                              <button
                                type="button"
                                disabled={saving !== null}
                                aria-label={`Activer la version ${version.toUpperCase()} pour ${name}`}
                                onClick={() => void onChoose(key, version)}
                              >
                                {busy ? "Enregistrement…" : "Activer"}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    {result?.archetype === key && (
                      result.failure ? (
                        <p className="quiz-admin__gallery-error" role="alert">
                          Le choix n’a pas été enregistré. {FAILURES[result.failure].title}
                        </p>
                      ) : (
                        <p className="quiz-admin__gallery-ok" role="status">
                          Version {active.toUpperCase()} activée pour {name}.
                        </p>
                      )
                    )}
                  </li>
                );
              })}
            </ul>
          );
        }}
      </PanelStatus>
    </>
  );
}

function AccessPanel({ access }: { access: QuizAccess }) {
  return (
    <>
      <header className="quiz-admin__panel-head">
        <div>
          <h2>Accès au quiz</h2>
          <p>Cette section s’ouvre avec ta connexion à l’admin SPAWT : aucun mot de passe propre au quiz n’est demandé ici.</p>
        </div>
      </header>
      <section className="quiz-admin__block" aria-label="Ta connexion">
        <h3>Ta connexion</h3>
        <dl className="quiz-admin__pairs">
          <div><dt>Membre de l’équipe</dt><dd>{access.name || "—"}</dd></div>
          <div><dt>Rôle reconnu par le quiz</dt><dd>{access.role}</dd></div>
          <div><dt>Serveur du quiz</dt><dd>{quizAdminUrl}</dd></div>
        </dl>
      </section>
      <section className="quiz-admin__block" aria-label="Ancien back-office">
        <h3>Ancien back-office du quiz</h3>
        <p>
          Il reste en service à son adresse habituelle. Son mot de passe partagé et son code de récupération se
          gèrent toujours là-bas : ils ne sont ni affichés ni modifiables depuis l’admin SPAWT.
        </p>
        {quizAdminUrl && (
          <p><a href={`${quizAdminUrl}/admin`} target="_blank" rel="noreferrer">Ouvrir l’ancien back-office du quiz</a></p>
        )}
      </section>
    </>
  );
}

export function QuizPage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("onglet");
  const tab: TabKey = isTab(requested) ? requested : "apercu";
  const access = useQuizData<QuizAccess>(checkQuizAccess);
  const tabRefs = useRef<Partial<Record<TabKey, HTMLButtonElement | null>>>({});

  function select(next: TabKey, focus = false) {
    setParams(next === "apercu" ? {} : { onglet: next }, { replace: true });
    if (focus) tabRefs.current[next]?.focus();
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const index = TABS.findIndex(([key]) => key === tab);
    const target =
      event.key === "ArrowRight" ? TABS[(index + 1) % TABS.length]
      : event.key === "ArrowLeft" ? TABS[(index - 1 + TABS.length) % TABS.length]
      : event.key === "Home" ? TABS[0]
      : event.key === "End" ? TABS[TABS.length - 1]
      : null;
    if (!target) return;
    event.preventDefault();
    select(target[0], true);
  }

  return (
    <div className="quiz-admin">
      <header className="quiz-admin__head">
        <h1>Quiz Palais</h1>
        <p>
          Le back-office du quiz, avec ta connexion à l’admin SPAWT.
          {quizAdminUrl && (
            <> <a href={quizAdminUrl} target="_blank" rel="noreferrer">Voir le quiz public</a></>
          )}
        </p>
      </header>

      {!access.data ? (
        access.failure ? (
          <FailureNotice failure={access.failure} onRetry={access.reload} busy={access.loading} />
        ) : (
          <p role="status">Vérification de l’accès au quiz…</p>
        )
      ) : (
        <>
          <div className="quiz-admin__tabs" role="tablist" aria-label="Sections du quiz">
            {TABS.map(([key, label]) => (
              <button
                key={key}
                ref={(node) => { tabRefs.current[key] = node; }}
                type="button"
                role="tab"
                id={`quiz-tab-${key}`}
                aria-selected={tab === key}
                aria-controls="quiz-panel"
                tabIndex={tab === key ? 0 : -1}
                onClick={() => select(key)}
                onKeyDown={onTabKeyDown}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="quiz-admin__panel" role="tabpanel" id="quiz-panel" aria-labelledby={`quiz-tab-${tab}`} tabIndex={0}>
            {tab === "apercu" && <OverviewPanel />}
            {tab === "leads" && <LeadsPanel />}
            {tab === "contacts" && <ContactsPanel />}
            {tab === "galerie" && <GalleryPanel />}
            {tab === "acces" && <AccessPanel access={access.data} />}
          </div>
        </>
      )}
    </div>
  );
}
