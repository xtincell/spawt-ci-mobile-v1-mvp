import { withReadTimeout } from "./data-read-error";
import { isSupabaseConfigured } from "./data-source";

/** Programme de la rédaction, y compris les lieux sans fiche. Les sorties
 * liées à place_events sont exclues par le serveur pour éviter tout doublon. */
export async function loadProgram(): Promise<unknown[]> {
  if (!isSupabaseConfigured) return [];
  const { supabase } = await import("./supabase");
  const { data, error } = await withReadTimeout("holiday_program", signal =>
    supabase.rpc("holiday_program", { p_year: 2026 }).abortSignal(signal)
  );
  if (error || !Array.isArray(data)) throw new Error("PROGRAM_UNAVAILABLE");
  return data;
}
