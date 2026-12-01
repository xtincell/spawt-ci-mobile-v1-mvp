// Espaces Pro — éléments communs à la vue d'ensemble et au miroir d'un espace.

import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { proImageSources, proUrl, type ProFailure } from "../../lib/proWorkspaces";

const numberFormat = new Intl.NumberFormat("fr-FR");
const scoreFormat = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const shortDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const longDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const mediumDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const savedAt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Abidjan" });

export const count = (n: number) => numberFormat.format(n);
export const score = (n: number | null) => (n === null ? "—" : scoreFormat.format(n));
export const money = (n: number | null) => (n === null ? "Tarif à préciser" : `${numberFormat.format(n)} FCFA`);
const atNoon = (iso: string) => new Date(`${iso}T12:00:00Z`);
export const dayShort = (iso: string) => (iso ? shortDate.format(atNoon(iso)) : "—");
export const dayLong = (iso: string) => (iso ? longDate.format(atNoon(iso)) : "—");
export const dayMedium = (iso: string) => (iso ? mediumDate.format(atNoon(iso)) : "—");
export function savedOn(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "—" : savedAt.format(date);
}
export const plural = (n: number, one: string, many: string) => `${count(n)} ${n > 1 ? many : one}`;

const FAILURES: Record<ProFailure, { title: string; detail: string; retry: boolean }> = {
  not_enabled: {
    title: "La lecture des espaces Pro n’est pas encore activée.",
    detail: "Les fonctions de lecture réservées à l’équipe (spawt-pro/deploy/staff-read.sql) ne sont pas installées sur la base. Elles sont prêtes et attendent d’être appliquées.",
    retry: true,
  },
  forbidden: {
    title: "Ton compte n’a pas accès aux espaces Pro.",
    detail: "Seuls les membres actifs de l’équipe peuvent les lire.",
    retry: false,
  },
  not_found: {
    title: "Cet espace Pro n’existe pas, ou plus.",
    detail: "Il a pu être retiré depuis l’ouverture de la liste.",
    retry: false,
  },
  unavailable: {
    title: "La base ne répond pas pour le moment.",
    detail: "Aucun chiffre n’est remplacé par zéro. Réessaie dans un instant.",
    retry: true,
  },
};

export function FailureNotice({ failure, onRetry, busy, backLink }: { failure: ProFailure; onRetry?: () => void; busy?: boolean; backLink?: boolean }) {
  const copy = FAILURES[failure];
  return (
    <div className="pro-mirror__notice" role="alert">
      <p className="pro-mirror__notice-title">{copy.title}</p>
      <p>{copy.detail}</p>
      {((copy.retry && onRetry) || backLink) && (
        <div className="pro-mirror__notice-actions">
          {copy.retry && onRetry && (
            <button type="button" onClick={onRetry} disabled={busy}>{busy ? "Nouvel essai…" : "Réessayer"}</button>
          )}
          {backLink && <Link to="/espaces-pro">Tous les espaces Pro</Link>}
        </div>
      )}
    </div>
  );
}

export function Figures({ items, label }: { items: readonly (readonly [label: string, value: string, hint: string])[]; label: string }) {
  return (
    <dl className="pro-mirror__figures" aria-label={label}>
      {items.map(([name, value, hint]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
          <dd className="pro-mirror__figure-hint">{hint}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "ok" | "warn" | "ko" | "gold"; children: ReactNode }) {
  return <span className={`pro-mirror__badge pro-mirror__badge--${tone}`}>{children}</span>;
}

/** Note sur 5 en barre, pour comparer les trois critères d'un coup d'œil. */
export function RatingRow({ label, value, hint }: { label: string; value: number | null; hint?: string }) {
  return (
    <li className={value !== null && value < 4 ? "pro-mirror__rating is-low" : "pro-mirror__rating"}>
      <span className="pro-mirror__rating-label">
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <span className="pro-mirror__track" aria-hidden="true"><span style={{ width: `${(value ?? 0) * 20}%` }} /></span>
      <span className="pro-mirror__rating-value">{score(value)}<small> / 5</small></span>
    </li>
  );
}

/** Image servie par SPAWT Pro : vignette légère, sinon photo complète, sinon un cadre neutre « Image absente ». */
export function ProImage({ value, alt, className }: { value: string; alt: string; className?: string }) {
  const sources = proImageSources(value);
  const [attempt, setAttempt] = useState(0);
  const src = sources[attempt];
  if (!src) return <span className={`${className ?? ""} pro-mirror__image-missing`}>Image absente</span>;
  return <img key={src} className={className} src={src} alt={alt} loading="lazy" onError={() => setAttempt((n) => n + 1)} />;
}

export const proLink = <a href={proUrl} target="_blank" rel="noreferrer">Ouvrir SPAWT Pro</a>;
