// Numéro « à vérifier » (onboarding v2, migration 0109) : rangé dans `pending_phone_numbers`,
// jamais dans `spawters.phone_e164`. Il n'ouvre aucun compte et n'est pas unique.
// Module à part, sans Google ni écran : le magasin du Spawter s'en sert à la fin de l'onboarding.
import { supabase } from "./supabase";

/** Écrit (ou remplace) le numéro à vérifier du compte connecté. Ne lève jamais. */
export async function enregistrerNumeroAVerifier(phone_e164: string): Promise<boolean> {
  try {
    const { data } = await supabase.auth.getUser();
    const id = data.user?.id;
    if (!id) return false;
    const { error } = await supabase
      .from("pending_phone_numbers")
      .upsert({ spawter_id: id, phone_e164 }, { onConflict: "spawter_id" });
    return !error;
  } catch {
    return false;
  }
}
