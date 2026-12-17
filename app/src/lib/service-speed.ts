import { dataSourceMode } from "./data-source";
import { MAX_SERVICE_MINUTES } from "./review-structured";
import { supabase } from "./supabase";

export const MIN_SERVICE_SAMPLES = 3;

export type ServiceSpeed = Readonly<Record<string, { minutes: number; samples: number }>>;

export async function listServiceSpeed(cityCode: string): Promise<ServiceSpeed> {
  if (dataSourceMode !== "supabase") return {};
  const { data, error } = await supabase.rpc("place_service_speed", { p_city_code: cityCode });
  if (error) throw error;
  const result: Record<string, { minutes: number; samples: number }> = {};
  for (const row of data ?? []) {
    if (typeof row.place_id !== "string" || typeof row.median_minutes !== "number"
      || !Number.isFinite(row.median_minutes) || row.median_minutes < 1 || row.median_minutes > MAX_SERVICE_MINUTES
      || !Number.isInteger(row.sample_count) || row.sample_count < MIN_SERVICE_SAMPLES) continue;
    result[row.place_id] = { minutes: row.median_minutes, samples: row.sample_count };
  }
  return result;
}
