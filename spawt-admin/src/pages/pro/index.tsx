// Espaces Pro — vue d'ensemble : un espace SPAWT Pro par ligne, pour repérer
// ceux qui ont besoin d'aide. Lecture seule. Le détail de chaque espace est
// dans show.tsx (miroir des cinq rubriques de Pro).

import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { getProWorkspace, listProWorkspaces, proFailure, type ProFailure, type ProWorkspaceSummary } from "../../lib/proWorkspaces";
import { overviewOf, type ProOverview } from "./logic";
import { Badge, FailureNotice, count, dayMedium, dayShort, plural, proLink, score } from "./parts";
import "./pro.css";

type Row = ProWorkspaceSummary & { overview: ProOverview | null; failure: ProFailure | null };

export function ProWorkspacesPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failure, setFailure] = useState<ProFailure | null>(null);
  const [loading, setLoading] = useState(true);
  const alive = useRef(true);

  const load = useCallback(async () => {
    setLoading(true);
    setFailure(null);
    try {
      const list = await listProWorkspaces();
      // Chaque espace est lu à part : un espace illisible n'empêche pas de voir les autres.
      const details = await Promise.allSettled(list.map((w) => getProWorkspace(w.id)));
      if (!alive.current) return;
      setRows(list.map((w, i) => {
        const result = details[i];
        return result.status === "fulfilled"
          ? { ...w, overview: overviewOf(result.value.data), failure: null }
          : { ...w, overview: null, failure: proFailure(result.reason) };
      }));
    } catch (error) {
      if (alive.current) setFailure(proFailure(error));
    } finally {
      if (alive.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    void load();
    return () => { alive.current = false; };
  }, [load]);

  return (
    <div className="pro-mirror">
      <header className="pro-mirror__head">
        <h1>Espaces Pro</h1>
        <p>
          Ce que voient les restaurateurs dans SPAWT Pro, espace par espace. Lecture seule : rien ne se modifie d’ici.
          {" "}{proLink}
        </p>
      </header>

      {failure ? (
        <FailureNotice failure={failure} onRetry={() => void load()} busy={loading} />
      ) : !rows ? (
        <p role="status">Chargement des espaces…</p>
      ) : rows.length === 0 ? (
        <p className="pro-mirror__empty" role="status">Aucun espace Pro pour l’instant.</p>
      ) : (
        <section className="pro-mirror__block" aria-label="Vue d’ensemble des espaces">
          <div className="pro-mirror__overview-head">
            <p className="pro-mirror__meta">
              {plural(rows.length, "espace", "espaces")} · 30 jours qui précèdent la date de chaque espace, calculés comme dans SPAWT Pro.
            </p>
            <button type="button" onClick={() => void load()} disabled={loading}>{loading ? "Actualisation…" : "Actualiser"}</button>
          </div>
          <div className="pro-mirror__table">
            <table>
              <thead>
                <tr>
                  <th scope="col">Établissement</th>
                  <th scope="col" className="pro-mirror__num">Spawts</th>
                  <th scope="col" className="pro-mirror__num">De retour</th>
                  <th scope="col" className="pro-mirror__num">Avis</th>
                  <th scope="col">Point faible</th>
                  <th scope="col">Améliorations</th>
                  <th scope="col">Prochain programme</th>
                  <th scope="col">Fiche</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => <OverviewRow key={row.id} row={row} />)}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function OverviewRow({ row }: { row: Row }) {
  const o = row.overview;
  const place = (
    <th scope="row">
      <Link to={`/espaces-pro/${row.id}`} className="pro-mirror__place-link">{row.placeName || row.slug || "Espace sans nom"}</Link>
      <span className="pro-mirror__place-meta">
        {row.neighborhood || "Quartier à préciser"}
        {row.isDemo && <Badge>Démo</Badge>}
      </span>
      {o && <span className="pro-mirror__place-meta pro-mirror__nowrap">Données au {dayMedium(o.through)}</span>}
    </th>
  );
  if (!o) {
    return (
      <tr>
        {place}
        <td colSpan={7} className="pro-mirror__row-error">
          {row.failure === "not_found" ? "Espace retiré depuis l’ouverture de la liste." : "Lecture impossible pour le moment."}
        </td>
      </tr>
    );
  }
  return (
    <tr>
      {place}
      <td className="pro-mirror__num">{o.hasActivity ? count(o.spawts) : "—"}</td>
      <td className="pro-mirror__num">{o.returnRate === null ? "—" : `${o.returnRate} %`}</td>
      <td className="pro-mirror__num">{count(o.reviews)}</td>
      <td>
        {o.weakest ? (
          <span className={o.weakest.value !== null && o.weakest.value < 4 ? "pro-mirror__low" : undefined}>
            {o.weakest.label} {score(o.weakest.value)}<small> / 5</small>
          </span>
        ) : "Aucune note"}
      </td>
      <td>
        {o.openActions === 0 ? "Aucune en cours" : plural(o.openActions, "à suivre", "à suivre")}
        {o.lateActions > 0 && <> <Badge tone="ko">{plural(o.lateActions, "en retard", "en retard")}</Badge></>}
      </td>
      <td>
        {o.nextProgram ? (
          <><span className="pro-mirror__nowrap">{dayShort(o.nextProgram.date)}</span> · {o.nextProgram.title || "Sans titre"}</>
        ) : "Aucun publié"}
      </td>
      <td>{o.missing.length === 0 ? <Badge tone="ok">Complète</Badge> : <>À compléter : {o.missing.join(", ")}</>}</td>
    </tr>
  );
}
