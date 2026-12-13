// Journal de l'admin (admin_audit_log), comme l'admin web : qui, quoi, quand.
// Les valeurs d'action et de type doivent exister dans les CHECK de la table, sinon l'écriture échoue.
import { db } from "./supabase";

export type ActionJournal =
  | "login"
  | "review_keep"
  | "review_delete"
  | "spawter_warning"
  | "spawter_ban"
  | "spawter_unban"
  | "report_kept"
  | "report_removed"
  | "report_warned"
  | "place_update"
  | "place_adn_update"
  | "suggestion_reject"
  | "payment_request_approve"
  | "payment_request_reject";

export type TypeJournal = "session" | "spawt_checkin" | "spawter" | "review_reports" | "place" | "place_adn" | "place_suggestion" | "payment_request";

export interface EntreeJournal {
  action: ActionJournal;
  type: TypeJournal;
  id?: string | null;
  avant?: unknown;
  apres?: unknown;
  motif?: string | null;
}

/** Écrit une ligne au journal. Renvoie false si l'écriture a échoué (l'écran le dit). */
export async function journaliser(e: EntreeJournal): Promise<boolean> {
  const { data } = await db.auth.getUser();
  const moi = data.user?.id;
  if (!moi) return false;
  const { error } = await db.from("admin_audit_log").insert({
    spawt_staff_id: moi,
    action: e.action,
    entity_type: e.type,
    entity_id: e.id ?? null,
    payload_before: e.avant ?? null,
    payload_after: e.apres ?? null,
    reason: e.motif ?? null,
    user_agent: "SPAWT Admin (Android)",
  });
  return !error;
}
