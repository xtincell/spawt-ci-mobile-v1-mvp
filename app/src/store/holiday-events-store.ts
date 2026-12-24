import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { create } from "zustand";
import { useContentRevision } from "../lib/content-sync";
import { dataSourceMode } from "../lib/data-source";
import { withReadTimeout } from "../lib/data-read-error";
import {
  HOLIDAY_FLAG,
  HOLIDAY_YEAR,
  isHolidaySeason,
  parseHolidayEvents,
  type HolidayEvent,
} from "../lib/holiday-season";
import { supabase } from "../lib/supabase";
import { loadProgram } from "../lib/load-program";
import { useFeatureFlagsStore, useFlag } from "./feature-flags";
import { useSpawterStore } from "./spawter-store";

type Status = "idle" | "loading" | "ready" | "offline" | "unavailable";

interface HolidayState {
  owner: string | null;
  events: HolidayEvent[];
  fetchedAt: number | null;
  status: Status;
  load: (owner: string, revision: number, retry?: boolean) => Promise<void>;
}

const cacheKey = (owner: string) => `@spawt/holiday-events/${HOLIDAY_YEAR}/${owner}`;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
let requestedRevision: number | null = null;
let requestId = 0;

async function readAgenda(): Promise<unknown[]> {
  const { data, error } = await withReadTimeout("holiday_events", signal =>
    supabase.rpc("holiday_agenda", { p_year: HOLIDAY_YEAR }).abortSignal(signal)
  );
  if (error || !Array.isArray(data)) throw error ?? new Error("holiday_events_unavailable");
  return data;
}

async function readEvents(): Promise<HolidayEvent[]> {
  if (dataSourceMode !== "supabase") return [];
  const [agenda, program] = await Promise.allSettled([readAgenda(), loadProgram()]);
  // Une interruption de la sélection éditoriale ne doit pas vider l'agenda historique.
  const rows = agenda.status === "fulfilled" ? agenda.value : [];
  const additional = program.status === "fulfilled" ? program.value.flatMap(row =>
    row && typeof row === "object" ? [{ ...row, program: true }] : []) : [];
  const events = parseHolidayEvents([...rows, ...additional]);
  if (!events.length && (agenda.status === "rejected" || program.status === "rejected")) {
    throw new Error("holiday_events_unavailable");
  }
  return events;
}

async function readCache(owner: string): Promise<{ events: HolidayEvent[]; fetchedAt: number } | null> {
  const raw = await AsyncStorage.getItem(cacheKey(owner));
  if (!raw) return null;
  const cache = JSON.parse(raw) as { fetchedAt?: unknown; events?: unknown };
  if (
    typeof cache.fetchedAt !== "number" ||
    Date.now() - cache.fetchedAt > CACHE_TTL_MS || cache.fetchedAt > Date.now() ||
    !Array.isArray(cache.events)
  ) return null;
  return { events: parseHolidayEvents(cache.events), fetchedAt: cache.fetchedAt };
}

const useHolidayEventsStore = create<HolidayState>((set, get) => ({
  owner: null,
  events: [],
  fetchedAt: null,
  status: "idle",
  async load(owner, revision, retry = false) {
    if (!retry && get().owner === owner && requestedRevision === revision) return;

    const request = ++requestId;
    requestedRevision = revision;
    const current = () => request === requestId;
    const sameOwner = get().owner === owner;
    set({ owner, status: "loading", events: sameOwner ? get().events : [], fetchedAt: sameOwner ? get().fetchedAt : null });

    const cached = await readCache(owner).catch(() => null);
    if (!current()) return;
    if (cached?.events.length) set({ ...cached, status: "offline" });

    try {
      const events = await readEvents();
      if (!current()) return;
      const fetchedAt = Date.now();
      set({ events, fetchedAt, status: "ready" });
      void AsyncStorage.setItem(cacheKey(owner), JSON.stringify({ fetchedAt, events })).catch(() => {});
    } catch {
      if (current()) set({ events: cached?.events ?? [], fetchedAt: cached?.fetchedAt ?? null, status: cached?.events.length ? "offline" : "unavailable" });
    }
  },
}));

const NO_EVENTS: HolidayEvent[] = [];

export function useHolidayEvents() {
  const inSeason = isHolidaySeason();
  const flagEnabled = useFlag(HOLIDAY_FLAG);
  const owner = useSpawterStore((state) => state.spawter?.id ?? null);
  const flagsChecked = useFeatureFlagsStore(state => state.spawterId === owner && state.lastSyncAt !== null);
  const { events, status, fetchedAt, owner: storedOwner, load } = useHolidayEventsStore();
  const revision = useContentRevision();
  const [cached, setCached] = useState<{ owner: string; events: HolidayEvent[]; fetchedAt: number } | null>(null);

  useEffect(() => {
    if (inSeason && flagEnabled && owner) void load(owner, revision);
  }, [flagEnabled, inSeason, load, owner, revision]);

  useEffect(() => {
    if (!inSeason || !owner || flagsChecked || flagEnabled) {
      setCached(null);
      if (owner && flagsChecked && !flagEnabled) void AsyncStorage.removeItem(cacheKey(owner)).catch(() => {});
      return;
    }
    // Au démarrage hors ligne, le flag n'a pas encore pu être relu.
    // Le cache du compte reste disponible pendant sa fenêtre de 24 heures.
    let active = true;
    void readCache(owner).then(value => {
      if (active) setCached(value?.events.length ? { owner, ...value } : null);
    }).catch(() => {
      if (active) setCached(null);
    });
    return () => { active = false; };
  }, [flagEnabled, flagsChecked, inSeason, owner, revision]);

  const cachedOffline = inSeason && !flagEnabled && !flagsChecked && cached !== null
    && cached.owner === owner && Date.now() - cached.fetchedAt <= CACHE_TTL_MS ? cached : null;
  const enabled = inSeason && (flagEnabled || cachedOffline !== null);
  const ownEvents = enabled && owner !== null && owner === storedOwner;
  return {
    enabled,
    events: cachedOffline?.events ?? (ownEvents ? events : NO_EVENTS),
    status: cachedOffline ? "offline" : ownEvents ? status : "idle",
    fetchedAt: cachedOffline?.fetchedAt ?? (ownEvents ? fetchedAt : null),
    retry: () => {
      if (inSeason && owner && flagEnabled) void load(owner, revision, true);
      else if (inSeason && owner) void useFeatureFlagsStore.getState().hydrate(owner);
    },
  };
}
