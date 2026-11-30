// Espaces Pro — miroir d'un espace : les cinq rubriques de SPAWT Pro, dans le
// même ordre, en lecture seule, pour suivre ce que voit le restaurateur.

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { getProWorkspace, proFailure, type ProFailure, type ProWorkspace } from "../../lib/proWorkspaces";
import { throughOf } from "./logic";
import { ActionsPanel, DashboardPanel, FeedbackPanel, PlacePanel, ProgramsPanel } from "./panels";
import { Badge, FailureNotice, dayLong, proLink, savedOn } from "./parts";
import "./pro.css";

// Même ordre que le menu de SPAWT Pro.
const TABS = [
  ["dashboard", "Dashboard"],
  ["fiche", "Ma fiche"],
  ["programmes", "Programmes & promos"],
  ["retours", "Retour des spawters"],
  ["ameliorations", "Améliorer l’expérience"],
] as const;
type TabKey = (typeof TABS)[number][0];
const isTab = (value: string | null): value is TabKey => TABS.some(([key]) => key === value);

export function ProWorkspacePage() {
  const { id = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const requested = params.get("onglet");
  const tab: TabKey = isTab(requested) ? requested : "dashboard";
  const [workspace, setWorkspace] = useState<ProWorkspace | null>(null);
  const [failure, setFailure] = useState<ProFailure | null>(null);
  const [loading, setLoading] = useState(true);
  const alive = useRef(true);
  const tabRefs = useRef<Partial<Record<TabKey, HTMLButtonElement | null>>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setFailure(null);
    try {
      const result = await getProWorkspace(id);
      if (alive.current) setWorkspace(result);
    } catch (error) {
      if (alive.current) setFailure(proFailure(error));
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    alive.current = true;
    void load();
    return () => { alive.current = false; };
  }, [load]);

  function select(next: TabKey, focus = false) {
    setParams(next === "dashboard" ? {} : { onglet: next }, { replace: true });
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

  const back = <Link to="/espaces-pro" className="pro-mirror__back">Tous les espaces Pro</Link>;

  if (!workspace) {
    return (
      <div className="pro-mirror">
        {back}
        {failure ? (
          <FailureNotice failure={failure} onRetry={() => void load()} busy={loading} backLink={failure === "not_found"} />
        ) : (
          <p role="status">Chargement de l’espace…</p>
        )}
      </div>
    );
  }

  const { data } = workspace;
  const name = data.place.name || workspace.placeName || "Espace sans nom";
  return (
    <div className="pro-mirror">
      {back}
      <header className="pro-mirror__head">
        <h1>{name}</h1>
        <p className="pro-mirror__identity">
          {workspace.isDemo && <Badge tone="gold">Démonstration</Badge>}
          <Badge>Lecture seule</Badge>
          <span>{[data.place.category, data.place.neighborhood].filter(Boolean).join(" · ") || "Catégorie et quartier à préciser"}</span>
        </p>
        <p className="pro-mirror__meta">
          Données au {dayLong(throughOf(data))} · version {workspace.version}, enregistrée le {savedOn(workspace.updatedAt)}.
          {" "}{proLink}
        </p>
      </header>

      {failure && (
        <div className="pro-mirror__stale" role="alert">
          <p>Actualisation impossible. L’espace affiché est celui de la dernière lecture.</p>
          <button type="button" onClick={() => void load()} disabled={loading}>Réessayer</button>
        </div>
      )}

      <div className="pro-mirror__tabbar">
        <div className="pro-mirror__tabs" role="tablist" aria-label="Rubriques de SPAWT Pro">
          {TABS.map(([key, label]) => (
            <button
              key={key}
              ref={(node) => { tabRefs.current[key] = node; }}
              type="button"
              role="tab"
              id={`pro-tab-${key}`}
              aria-selected={tab === key}
              aria-controls="pro-panel"
              tabIndex={tab === key ? 0 : -1}
              onClick={() => select(key)}
              onKeyDown={onTabKeyDown}
            >
              {label}
            </button>
          ))}
        </div>
        <button type="button" className="pro-mirror__tabs-refresh" onClick={() => void load()} disabled={loading}>
          {loading ? "Actualisation…" : "Actualiser"}
        </button>
      </div>
      <div className="pro-mirror__panel" role="tabpanel" id="pro-panel" aria-labelledby={`pro-tab-${tab}`} tabIndex={0}>
        {tab === "dashboard" && <DashboardPanel data={data} />}
        {tab === "fiche" && <PlacePanel data={data} />}
        {tab === "programmes" && <ProgramsPanel data={data} />}
        {tab === "retours" && <FeedbackPanel data={data} />}
        {tab === "ameliorations" && <ActionsPanel data={data} />}
      </div>
    </div>
  );
}
