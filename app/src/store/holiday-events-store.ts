import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect } from "react";
import { create } from "zustand";
import { useContentRevision } from "../lib/content-sync";
import { dataSourceMode } from "../lib/data-source";
import { withReadTimeout } from "../lib/data-read-error";
import {
  HOLIDAY_END,
  HOLIDAY_FLAG,
  HOLIDAY_START,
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
  status: Status;
  load: (owner: string, revision: number, retry?: boolean) => Promise<void>;
}

const cacheKey = (owner: string) => `@spawt/holiday-events/${HOLIDAY_YEAR}/${owner}`;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
let requestedRevision: number | null = null;
let requestId = 0;

async function readEvents(): Promise<HolidayEvent[]> {
  if (dataSourceMode !== "supabase") return [];
  const query = supabase
    .from("place_events")
    .select(`
      id, place_id, title, description, starts_at, ends_at, image_url, kind, status,
      verified_at, source, commune, editorial_on, editorial_byline, adult_xof, child_xof, price_label, phone, booking_url, includes,
      places!inner(name, neighborhood, city)
    `)
    .eq("holiday_season", HOLIDAY_YEAR)
    .eq("is_published", true)
    .eq("places.is_published", true)
    .not("verified_at", "is", null)
    .gte("starts_at", HOLIDAY_START)
    .lt("starts_at", HOLIDAY_END)
    .order("starts_at");
  const { data, error } = await withReadTimeout("holiday_events", (signal) => query.abortSignal(signal));
  if (error || !data) throw error ?? new Error("holiday_events_unavailable");
  return parseHolidayEvents(data);
}

async function readCache(owner: string): Promise<HolidayEvent[]> {
  const raw = await AsyncStorage.getItem(cacheKey(owner));
  if (!raw) return [];
  const cache = JSON.parse(raw) as { fetchedAt?: unknown; events?: unknown };
  if (
    typeof cache.fetchedAt !== "number" ||
    Date.now() - cache.fetchedAt > CACHE_TTL_MS ||
    !Array.isArray(cache.events)
  ) return [];
  return parseHolidayEvents(cache.events);
}

const useHolidayEventsStore = create<HolidayState>((set, get) => ({
  owner: null,
  events: [],
  status: "idle",
  async load(owner, revision, retry = false) {
    if (!retry && get().owner === owner && requestedRevision === revision) return;

    const request = ++requestId;
    requestedRevision = revision;
    const current = () => request === requestId;
    const sameOwner = get().owner === owner;
    set({ owner, status: "loading", events: sameOwner ? get().events : [] });

    const cached = await readCache(owner).catch(() => []);
    if (!current()) return;
    if (cached.length > 0) set({ events: cached, status: "offline" });

    try {
      const events = await readEvents();
      if (!current()) return;
      set({ events, status: "ready" });
      void AsyncStorage.setItem(cacheKey(owner), JSON.stringify({ fetchedAt: Date.now(), events })).catch(() => {});
    } catch {
      if (current()) set({ events: cached, status: cached.length > 0 ? "offline" : "unavailable" });
    }
  },
}));

const NO_EVENTS: HolidayEvent[] = [];

export function useHolidayEvents() {
  const enabled = useFlag(HOLIDAY_FLAG) && isHolidaySeason();
  const owner = useSpawterStore((state) => state.spawter?.id ?? null);
  const { events, status, owner: storedOwner, load } = useHolidayEventsStore();
  const revision = useContentRevision();

  useEffect(() => {
    if (enabled && owner) void load(owner, revision);
  }, [enabled, load, owner, revision]);

  const ownEvents = enabled && owner !== null && owner === storedOwner;
  return {
    enabled,
    events: ownEvents ? events : NO_EVENTS,
    status: ownEvents ? status : "idle",
    retry: () => {
      if (enabled && owner) void load(owner, revision, true);
    },
  };
}
