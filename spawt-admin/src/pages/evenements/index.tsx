// Console admin 07/2026 — Événements de lieux (table place_events, 0049).
// CRUD par lieu : liste filtrable (lieu / à venir / passés), création avec
// datetime, bascule de publication. Chaque mutation est auditée (event_*).
// Query directe Supabase, même voie que fonctionnalites/index.tsx.

import { FormEvent, useCallback, useEffect, useState } from "react";
import { HOLIDAY_KINDS, HOLIDAY_STATUSES, HOLIDAY_YEAR } from "../../../../shared/holiday-events";
import { supabaseClient } from "../../utility/supabaseClient";
import { logAuditActionBestEffort } from "../../lib/audit";
import { usePlaces, placeLabel } from "../../lib/usePlaces";
import {
  EMPTY_EVENT_FORM,
  EMPTY_HOLIDAY_FORM,
  type HolidayForm,
  eventRowToForm,
  filterEvents,
  isUpcoming,
  validateEventForm,
  type EventFormValues,
  type EventTense,
  type PlaceEventRow,
} from "./logic";

const EVENT_COLUMNS = "*, places(name)";
const HOLIDAY_KIND_LABELS = {
  brunch: "Brunch", table: "À table", reveillon: "Réveillon", marche: "Marché", offre: "Offre", sortie: "Sortie",
};
const HOLIDAY_STATUS_LABELS = { confirmed: "Confirmé", tentative: "À confirmer", cancelled: "Annulé", sold_out: "Complet" };

interface Toast {
  kind: "success" | "error";
  message: string;
}

export const EvenementsList = () => {
  const { places, error: placesError } = usePlaces();
  const [rows, setRows] = useState<PlaceEventRow[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [placeFilter, setPlaceFilter] = useState<string>("all");
  const [tense, setTense] = useState<EventTense>("upcoming");
  const [form, setForm] = useState<EventFormValues>(EMPTY_EVENT_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabaseClient
      .from("place_events")
      .select(EVENT_COLUMNS)
      .order("starts_at", { ascending: false });
    if (error) {
      setLoadError(error.message);
      return;
    }
    setLoadError(null);
    setRows((data ?? []) as unknown as PlaceEventRow[]);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function showToast(t: Toast) {
    setToast(t);
    setTimeout(() => setToast((cur) => (cur === t ? null : cur)), 4000);
  }

  function updateHoliday<Key extends keyof HolidayForm>(key: Key, value: HolidayForm[Key]) {
    setForm(current => current.holiday ? { ...current, holiday: { ...current.holiday, [key]: value } } : current);
  }

  function resetForm() {
    setForm(EMPTY_EVENT_FORM);
    setEditingId(null);
    setFormErrors([]);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const validated = validateEventForm(form);
    if (!validated.ok) {
      setFormErrors(validated.errors);
      return;
    }
    setFormErrors([]);
    setBusy(true);
    try {
      if (editingId) {
        const before = rows?.find((r) => r.id === editingId) ?? null;
        const { data, error } = await supabaseClient
          .from("place_events")
          .update(validated.row)
          .eq("id", editingId)
          .select("id");
        if (error) throw new Error(error.message);
        if ((data?.length ?? 0) === 0) throw new Error("Réservé aux admins");
        await logAuditActionBestEffort({
          action: "event_update",
          entity_type: "place_event",
          entity_id: editingId,
          payload_before: before,
          payload_after: validated.row,
        });
        showToast({ kind: "success", message: "Événement mis à jour." });
      } else {
        const { data, error } = await supabaseClient
          .from("place_events")
          .insert(validated.row)
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        await logAuditActionBestEffort({
          action: "event_create",
          entity_type: "place_event",
          entity_id: (data as { id: string }).id,
          payload_before: null,
          payload_after: validated.row,
        });
        showToast({ kind: "success", message: "Événement créé." });
      }
      resetForm();
      await load();
    } catch (err) {
      showToast({
        kind: "error",
        message: err instanceof Error ? err.message : "Erreur inattendue",
      });
    } finally {
      setBusy(false);
    }
  }

  /** Bascule publication — auditée en event_update (payload ciblé). */
  async function onTogglePublish(row: PlaceEventRow) {
    if (row.holiday_season === HOLIDAY_YEAR && !row.is_published) {
      const validated = validateEventForm({ ...eventRowToForm(row), is_published: true });
      if (!validated.ok) {
        showToast({ kind: "error", message: validated.errors.join(" ") });
        return;
      }
    }
    setBusy(true);
    try {
      const { data, error } = await supabaseClient
        .from("place_events")
        .update({ is_published: !row.is_published })
        .eq("id", row.id)
        .select("id");
      if (error) throw new Error(error.message);
      if ((data?.length ?? 0) === 0) throw new Error("Réservé aux admins");
      await logAuditActionBestEffort({
        action: "event_update",
        entity_type: "place_event",
        entity_id: row.id,
        payload_before: { is_published: row.is_published },
        payload_after: { is_published: !row.is_published },
      });
      await load();
    } catch (err) {
      showToast({
        kind: "error",
        message: err instanceof Error ? err.message : "Erreur inattendue",
      });
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(row: PlaceEventRow) {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Supprimer l'événement « ${row.title} » ? (irréversible)`)
    ) {
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabaseClient.from("place_events").delete().eq("id", row.id);
      if (error) throw new Error(error.message);
      await logAuditActionBestEffort({
        action: "event_delete",
        entity_type: "place_event",
        entity_id: row.id,
        payload_before: { title: row.title, place_id: row.place_id, starts_at: row.starts_at },
        payload_after: null,
      });
      showToast({ kind: "success", message: "Événement supprimé." });
      if (editingId === row.id) resetForm();
      await load();
    } catch (err) {
      showToast({
        kind: "error",
        message: err instanceof Error ? err.message : "Erreur inattendue",
      });
    } finally {
      setBusy(false);
    }
  }

  if (loadError) {
    return (
      <div>
        <h1>Événements</h1>
        <p style={{ color: "var(--danger)" }}>Erreur : {loadError}</p>
        <button type="button" onClick={() => void load()}>Réessayer</button>
      </div>
    );
  }
  if (!rows) return <p>Chargement…</p>;

  const visible = filterEvents(rows, placeFilter, tense);

  return (
    <div>
      <h1>Événements</h1>
      <p style={{ color: "var(--ink-mute)", fontSize: 12, maxWidth: 720 }}>
        Événements ponctuels des lieux (soirée, live, dégustation…). Côté app, la Meute ne voit
        que les événements <strong>publiés</strong> encore d&apos;actualité.
      </p>
      {placesError ? (
        <p style={{ color: "var(--danger)", fontSize: 12 }}>Lieux indisponibles : {placesError}</p>
      ) : null}
      {toast ? (
        <div
          role="status"
          style={{
            margin: "12px 0",
            padding: 10,
            borderRadius: 6,
            background: toast.kind === "success" ? "#1c3a1c" : "#3a1c1c",
            color: "#fff",
          }}
        >
          {toast.message}
        </div>
      ) : null}

      {/* ── Formulaire création / édition ── */}
      <form onSubmit={onSubmit} style={{ display: "grid", gap: 8, maxWidth: 560, margin: "16px 0", background: "var(--bg-card)", padding: 16, borderRadius: 8, border: "1px solid var(--line)" }}>
        <h2 style={{ margin: 0, fontSize: 16 }}>{editingId ? "Éditer l'événement" : "Nouvel événement"}</h2>
        {formErrors.length > 0 ? (
          <div style={{ background: "var(--bg-warm)", padding: 8, borderRadius: 6 }}>
            {formErrors.map((er) => (
              <div key={er} style={{ color: "var(--danger)", fontSize: 13 }}>• {er}</div>
            ))}
          </div>
        ) : null}
        <label>Lieu
          <select value={form.place_id} onChange={(e) => setForm({ ...form, place_id: e.target.value })} style={{ width: "100%" }}>
            <option value="">— choisir un lieu —</option>
            {places.map((p) => (
              <option key={p.id} value={p.id}>{placeLabel(p)}</option>
            ))}
          </select>
        </label>
        <label>Titre
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} style={{ width: "100%" }} />
        </label>
        <label>Description
          <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} style={{ width: "100%" }} />
        </label>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <label>{form.holiday ? "Début (heure d’Abidjan)" : "Début"}
            <input type="datetime-local" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
          </label>
          <label>{form.holiday ? "Fin (heure d’Abidjan)" : "Fin (optionnelle)"}
            <input type="datetime-local" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} />
          </label>
        </div>
        <label>Image (URL)
          <input value={form.image_url} placeholder="https://…" onChange={(e) => setForm({ ...form, image_url: e.target.value })} style={{ width: "100%" }} />
        </label>
        <label>
          <input type="checkbox" checked={Boolean(form.holiday)} onChange={(event) => {
            const enabled = event.target.checked;
            const wasHoliday = rows.find(row => row.id === editingId)?.holiday_season === HOLIDAY_YEAR;
            setForm(current => ({ ...current, holiday: enabled ? EMPTY_HOLIDAY_FORM : wasHoliday ? null : undefined }));
          }} />{" "}Fêtes à Abidjan {HOLIDAY_YEAR}
        </label>
        {form.holiday ? (
          <fieldset style={{ display: "grid", gap: 8 }}>
            <legend>Vérification de la sortie</legend>
            <label>Type
              <select value={form.holiday.kind} onChange={e => updateHoliday("kind", e.target.value as HolidayForm["kind"])}>
                <option value="">Choisir un type</option>
                {HOLIDAY_KINDS.map(kind => <option key={kind} value={kind}>{HOLIDAY_KIND_LABELS[kind]}</option>)}
              </select>
            </label>
            <label>Statut
              <select value={form.holiday.status} onChange={e => updateHoliday("status", e.target.value as HolidayForm["status"])}>
                {HOLIDAY_STATUSES.map(status => <option key={status} value={status}>{HOLIDAY_STATUS_LABELS[status]}</option>)}
              </select>
            </label>
            <label>Source du relevé <input value={form.holiday.source} onChange={e => updateHoliday("source", e.target.value)} /></label>
            <label>Vérifié le (heure d’Abidjan)
              <input type="datetime-local" value={form.holiday.verified_at} onChange={e => updateHoliday("verified_at", e.target.value)} />
            </label>
            <label>Commune <input value={form.holiday.commune} onChange={e => updateHoliday("commune", e.target.value)} /></label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <label>Tarif adulte (F CFA)
                <input type="number" min={0} step={1} value={form.holiday.adult_xof} onChange={e => updateHoliday("adult_xof", e.target.value)} />
              </label>
              <label>Tarif enfant (F CFA)
                <input type="number" min={0} step={1} value={form.holiday.child_xof} onChange={e => updateHoliday("child_xof", e.target.value)} />
              </label>
            </div>
            <label>Précision tarifaire <input value={form.holiday.price_label} onChange={e => updateHoliday("price_label", e.target.value)} /></label>
            <label>Téléphone <input type="tel" value={form.holiday.phone} onChange={e => updateHoliday("phone", e.target.value)} /></label>
            <label>Lien de réservation <input type="url" value={form.holiday.booking_url} onChange={e => updateHoliday("booking_url", e.target.value)} /></label>
            <label>Ce qui est inclus, une ligne par élément
              <textarea rows={3} value={form.holiday.includes} onChange={e => updateHoliday("includes", e.target.value)} />
            </label>
            <label>Étiquettes, séparées par des virgules
              <input value={form.holiday.tags} onChange={e => updateHoliday("tags", e.target.value)} />
            </label>
            <label>Date de la Une de saison (facultative)
              <input type="date" min="2026-12-20" max="2027-01-05" value={form.holiday.editorial_on}
                onChange={e => updateHoliday("editorial_on", e.target.value)} />
            </label>
            <label>Signature de la rédaction
              <input value={form.holiday.editorial_byline} onChange={e => updateHoliday("editorial_byline", e.target.value)} />
            </label>
          </fieldset>
        ) : null}
        <label>
          <input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />{" "}
          Publié (visible côté app)
        </label>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="submit" className="btn-primary" disabled={busy}>
            {editingId ? "Enregistrer" : "Créer"}
          </button>
          {editingId ? (
            <button type="button" onClick={resetForm}>Annuler l&apos;édition</button>
          ) : null}
        </div>
      </form>

      {/* ── Filtres ── */}
      <div style={{ display: "flex", gap: 12, margin: "16px 0", flexWrap: "wrap" }}>
        <select value={placeFilter} onChange={(e) => setPlaceFilter(e.target.value)}>
          <option value="all">Tous les lieux</option>
          {places.map((p) => (
            <option key={p.id} value={p.id}>{placeLabel(p)}</option>
          ))}
        </select>
        <select value={tense} onChange={(e) => setTense(e.target.value as EventTense)}>
          <option value="upcoming">À venir / en cours</option>
          <option value="past">Passés</option>
          <option value="all">Tous</option>
        </select>
      </div>

      <table>
        <thead>
          <tr>
            <th>Lieu</th>
            <th>Titre</th>
            <th>Début</th>
            <th>Fin</th>
            <th>Statut</th>
            <th>Publication</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((row) => (
            <tr key={row.id}>
              <td>{row.places?.name ?? row.place_id.slice(0, 8)}</td>
              <td>{row.title}{row.holiday_season === HOLIDAY_YEAR ? " · Fêtes" : ""}</td>
              <td>{new Date(row.starts_at).toLocaleString("fr-FR")}</td>
              <td>{row.ends_at ? new Date(row.ends_at).toLocaleString("fr-FR") : "—"}</td>
              <td>{isUpcoming(row) ? "À venir / en cours" : "Passé"}</td>
              <td>
                <button type="button" disabled={busy} onClick={() => void onTogglePublish(row)}>
                  {row.is_published ? "Publié ✓ (dépublier)" : "Brouillon (publier)"}
                </button>
              </td>
              <td style={{ display: "flex", gap: 4 }}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setEditingId(row.id);
                    setForm(eventRowToForm(row));
                    setFormErrors([]);
                  }}
                >
                  Éditer
                </button>
                <button type="button" disabled={busy} onClick={() => void onDelete(row)}>
                  Supprimer
                </button>
              </td>
            </tr>
          ))}
          {visible.length === 0 ? (
            <tr>
              <td colSpan={7} style={{ color: "var(--ink-mute)" }}>Aucun événement pour ce filtre.</td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
};
