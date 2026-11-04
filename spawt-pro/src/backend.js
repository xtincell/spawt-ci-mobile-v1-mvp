import { createClient } from "@supabase/supabase-js";
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const backend =
  url && key
    ? createClient(url, key, {
        auth: {
          storageKey: "spawt-pro-auth",
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
        },
      })
    : null;
export async function readWorkspace() {
  const { data, error } = await backend
    .from("pro_workspaces")
    .select("id, data, version, updated_at")
    .single();
  if (error) throw error;
  return data;
}
