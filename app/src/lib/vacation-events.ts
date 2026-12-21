import { useEffect, useState } from "react";
import { z } from "zod";
import { dataSourceMode } from "./data-source";
import { withReadTimeout } from "./data-read-error";
import { supabase } from "./supabase";
import { useContentRevision } from "./content-sync";
import { useFlag } from "../store/feature-flags";
import { useHolidayEvents } from "../store/holiday-events-store";
import type { EventIdea } from "./vacation";

const place = z.object({ name: z.string(), neighborhood: z.string().nullable() });
const event = z.object({
  id: z.uuid(), place_id: z.uuid(), title: z.string().trim().min(1),
  starts_at: z.iso.datetime({ offset: true }), ends_at: z.iso.datetime({ offset: true }).nullable(),
  places: z.union([place, z.tuple([place])]).transform(v => Array.isArray(v) ? v[0] : v),
  image_url: z.url().startsWith("https://").nullable().catch(null),
  status: z.enum(["confirmed", "tentative", "sold_out", "cancelled"]),
  adult_xof: z.number().int().nonnegative().nullable(), child_xof: z.number().int().nonnegative().nullable(),
});

async function readUpcoming(): Promise<EventIdea[]> {
  const { data, error } = await withReadTimeout("vacation_events", signal => supabase.from("place_events")
    .select("id,place_id,title,starts_at,ends_at,places!inner(name,neighborhood),image_url,status,adult_xof,child_xof")
    .eq("is_published", true).eq("places.is_published", true).is("holiday_season", null)
    .order("starts_at").limit(300).abortSignal(signal));
  if (error || !Array.isArray(data)) throw new Error("events_unavailable");
  return data.flatMap(row => {
    const parsed = event.safeParse(row);
    if (!parsed.success || Date.parse(parsed.data.ends_at ?? parsed.data.starts_at) < Date.now()) return [];
    return [{ ...parsed.data, source: "event" as const }];
  });
}

export function useVacationEvents() {
  const holidays = useHolidayEvents();
  const enabled = useFlag("evenements-promos") && dataSourceMode === "supabase";
  const revision = useContentRevision();
  const [reload, setReload] = useState(0);
  const [rows, setRows] = useState<EventIdea[]>([]);
  const [status, setStatus] = useState<"loading" | "failed" | "ready">("loading");
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setStatus("loading");
    void readUpcoming().then(value => {
      if (active) { setRows(value); setStatus("ready"); }
    }).catch(() => {
      if (active) { setRows([]); setStatus("failed"); }
    });
    return () => { active = false; };
  }, [enabled, revision, reload]);
  const events: EventIdea[] = [
    ...holidays.events.map(item => ({ ...item, source: "holiday" as const })),
    ...(enabled ? rows : []),
  ].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  return { events, seasonal: holidays.enabled, loading: (enabled && status === "loading") ||
    (holidays.enabled && (holidays.status === "idle" || holidays.status === "loading")),
    failed: (enabled && status === "failed") || holidays.status === "unavailable",
    offline: holidays.status === "offline", retry: () => { holidays.retry(); setReload(n => n + 1); } };
}
