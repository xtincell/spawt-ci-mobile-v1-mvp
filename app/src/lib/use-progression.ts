// Lectures communes des écrans de progression (bêta 2, `beta-progression`) : les spawts du store,
// les lieux de l'inventaire, le top et les duels gardés sur le téléphone, les coups de cœur.

import { useCallback, useEffect, useMemo, useState } from "react";
import type { useTranslation } from "react-i18next";
import { useSpawterStore } from "../store/spawter-store";
import { usePlaces } from "./use-places";
import { listMyCoupsDeCoeur, type MonCoupDeCoeur, type PlaceWithAdn } from "./data-source";
import { loadDuels, loadTop, syncProgression, type StoredDuel } from "./palais-duels-store";
import { verifiedPlaces, type ProgressPlace } from "./progression-palais";
import type { TopEntry } from "./palais-duel";

type Translate = ReturnType<typeof useTranslation>["t"];

export function toProgressPlace(p: PlaceWithAdn): ProgressPlace {
  return { id: p.id, name: p.name, cuisine: p.cuisine ?? [], neighborhood: p.location?.neighborhood ?? "",
    cover_photo_url: p.cover_photo_url ?? null, total_reviews: p.adn?.total_reviews ?? 0 };
}

/** « 18 nov. » (heure d'Abidjan = UTC). */
export function shortDate(iso: string, t: Translate): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return t("betaProgression.short_date", { day: d.getUTCDate(), month: t(`betaProgression.month_short.${String(d.getUTCMonth() + 1).padStart(2, "0")}`) });
}

/** « novembre » pour « 2026-11 ». */
export function monthName(key: string, t: Translate, title = false): string {
  return t(`betaProgression.${title ? "month_title" : "month"}.${key.slice(5, 7)}`);
}

export function useProgressionBase() {
  const spawter = useSpawterStore((s) => s.spawter);
  const spawts = useSpawterStore((s) => s.spawts);
  const { places } = usePlaces();
  const createdAt = spawter?.created_at ?? null;
  const progressPlaces = useMemo(() => places.map(toProgressPlace), [places]);
  const byId = useMemo(() => new Map(progressPlaces.map((p) => [p.id, p])), [progressPlaces]);
  const fullById = useMemo(() => new Map(places.map((p) => [p.id, p])), [places]);
  const mine = useMemo(() => spawts.filter((s) => s.spawter_id === spawter?.id), [spawts, spawter?.id]);
  const verified = useMemo(() => verifiedPlaces(mine, createdAt), [mine, createdAt]);
  return { spawter, spawts: mine, places: progressPlaces, byId, fullById, createdAt, verified };
}

/** Le top et les duels du compte ; relit le serveur quand il sait (0105), sinon le téléphone suffit. */
export function useTopAndDuels(owner: string | null | undefined) {
  const [state, setState] = useState<{ owner: string; entries: TopEntry[]; duels: StoredDuel[] } | null>(null);
  const read = useCallback(async (id: string) => {
    const [top, duels] = await Promise.all([loadTop(id), loadDuels(id)]);
    setState({ owner: id, entries: top.entries, duels });
  }, []);
  useEffect(() => {
    if (!owner) return;
    let active = true;
    void read(owner).then(() => syncProgression(owner)).then((r) => { if (active && r === "synced") void read(owner); }).catch(() => undefined);
    return () => { active = false; };
  }, [owner, read]);
  const mine = state && state.owner === owner ? state : null;
  return { entries: mine?.entries ?? [], duels: mine?.duels ?? [], loaded: mine !== null };
}

/** Mes coups de cœur ; `null` tant que la liste n'est pas revenue (« 0 » avant de savoir serait faux). */
export function useMyCoeurs() {
  const [list, setList] = useState<MonCoupDeCoeur[] | null>(null);
  const reload = useCallback(async () => {
    const res = await listMyCoupsDeCoeur().catch(() => null);
    setList(res ?? []);
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  return { coeurs: list, reload };
}
