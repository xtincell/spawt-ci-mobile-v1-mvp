// Client du serveur SPAWT (api.spawt.online), le même que l'app et l'admin web.
// Seule la clé publique anon est embarquée : chaque lecture et chaque geste repassent par la RLS,
// qui vérifie le rôle d'équipe côté serveur (is_active_staff, is_admin_staff, current_staff).
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import Constants from "expo-constants";

type Extra = { supabaseUrl?: string; supabaseAnonKey?: string; googleWebClientId?: string; googleAndroidPret?: boolean; eas?: { projectId?: string } };
export const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

export const SUPABASE_URL = extra.supabaseUrl ?? "";
const ANON = extra.supabaseAnonKey ?? "";

export const configure = SUPABASE_URL.startsWith("https://") && ANON.length > 100;

export const db = createClient(configure ? SUPABASE_URL : "https://absent.invalid", configure ? ANON : "absent", {
  auth: {
    // Sans adaptateur, supabase-js chercherait localStorage, absent sur téléphone : la session
    // serait perdue au redémarrage (piège déjà rencontré dans l'app SPAWT).
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

/** URL publique d'un fichier d'un seau public (photos de couverture, logos). */
export function urlPublique(seau: string, chemin: string): string {
  return db.storage.from(seau).getPublicUrl(chemin).data.publicUrl;
}
