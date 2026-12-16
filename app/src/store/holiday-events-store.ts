import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect } from "react";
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
import { useFlag } from "./feature-flags";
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

async function readEvents(): Promise<HolidayEvent[]> {
  if (dataSourceMode !== "supabase") return [];
  const { data, error } = await withReadTimeout("holiday_events", signal =>
    supabase.rpc("holiday_agenda", { p_year: HOLIDAY_YEAR }).abortSignal(signal)
  );
  if (error || !Array.isArray(data)) throw error ?? new Error("holiday_events_unavailable");
  return parseHolidayEvents(data);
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
  const enabled = useFlag(HOLIDAY_FLAG) && isHolidaySeason();
  const owner = useSpawterStore((state) => state.spawter?.id ?? null);
  const { events, status, fetchedAt, owner: storedOwner, load } = useHolidayEventsStore();
  const revision = useContentRevision();

  useEffect(() => {
    if (enabled && owner) void load(owner, revision);
  }, [enabled, load, owner, revision]);

  const ownEvents = enabled && owner !== null && owner === storedOwner;
  return {
    enabled,
    events: ownEvents ? events : NO_EVENTS,
    status: ownEvents ? status : "idle",
    fetchedAt: ownEvents ? fetchedAt : null,
    retry: () => {
      if (enabled && owner) void load(owner, revision, true);
    },
  };
}
