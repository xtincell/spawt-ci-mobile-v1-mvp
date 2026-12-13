// Notifications de l'équipe. Le jeton Expo de ce téléphone va dans staff_push_tokens (migration 0108),
// jamais dans push_tokens (celle des Spawters). L'envoi part du serveur, au moment où la ligne arrive
// dans la base : rien ne dépend d'un téléphone allumé.
// Chaque étape manquante a son état, affiché dans les réglages, sans jamais casser l'app.
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { db, extra } from "./supabase";

export const CANAL = "equipe";

export type EtatPush =
  | { etat: "pret" }
  | { etat: "refuse" } // l'autorisation Android a été refusée
  | { etat: "firebase" } // l'app n'est pas encore déclarée dans Firebase / Expo
  | { etat: "serveur" } // la table des jetons d'équipe n'existe pas encore (migration 0108)
  | { etat: "erreur"; detail: string };

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

let dernierEtat: EtatPush | null = null;
const abonnes = new Set<(e: EtatPush) => void>();
function publier(e: EtatPush) { dernierEtat = e; abonnes.forEach((f) => f(e)); }
export function useEtatPush(): EtatPush | null {
  const [e, setE] = useState(dernierEtat);
  useEffect(() => { abonnes.add(setE); return () => { abonnes.delete(setE); }; }, []);
  return e;
}

/** Enregistre ce téléphone pour le membre connecté. Ne lève jamais. */
export async function enregistrer(membreId: string): Promise<EtatPush> {
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(CANAL, {
        name: "Actions de l'équipe",
        importance: Notifications.AndroidImportance.HIGH,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
      });
    }
    let perm = await Notifications.getPermissionsAsync();
    if (perm.status !== "granted" && perm.canAskAgain) perm = await Notifications.requestPermissionsAsync();
    if (perm.status !== "granted") return fin({ etat: "refuse" });
    const projectId = extra.eas?.projectId;
    if (!projectId) return fin({ etat: "firebase" });
    let jeton: string;
    try {
      jeton = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    } catch {
      return fin({ etat: "firebase" });
    }
    // claim_staff_push_token rattache le jeton au membre connecté, même si le téléphone a changé de main.
    void membreId;
    const r = await db.rpc("claim_staff_push_token", { p_token: jeton, p_platform: Platform.OS === "ios" ? "ios" : "android", p_label: "SPAWT Admin" });
    if (r.error) return fin(/does not exist|schema cache|PGRST202|42883/.test(`${r.error.code} ${r.error.message}`) ? { etat: "serveur" } : { etat: "erreur", detail: r.error.message });
    return fin({ etat: "pret" });
  } catch (e) {
    return fin({ etat: "erreur", detail: e instanceof Error ? e.message : String(e) });
  }
}
function fin(e: EtatPush): EtatPush { publier(e); return e; }

/** Un toucher sur une notification ouvre l'élément dans sa file. */
function ouvrir(reponse: Notifications.NotificationResponse | null) {
  const lien = reponse?.notification.request.content.data?.lien;
  if (typeof lien === "string" && lien.startsWith("/")) router.push(lien as never);
}

export function useNotificationsEquipe(membreId: string | null) {
  useEffect(() => {
    if (!membreId) return;
    void enregistrer(membreId);
    const sub = Notifications.addNotificationResponseReceivedListener(ouvrir);
    void Notifications.getLastNotificationResponseAsync().then(ouvrir);
    return () => sub.remove();
  }, [membreId]);
}

// ── Réglages par type (staff_notification_prefs, migration 0108) ──────────
export const TYPES_NOTIF = [
  { code: "avis_signale", libelle: "Avis signalés", ico: "star" },
  { code: "avis_photo", libelle: "Avis avec photo", ico: "camera" },
  { code: "bug", libelle: "Bugs", ico: "bug" },
  { code: "retour", libelle: "Idées et avis sur l'app", ico: "send" },
  { code: "changement", libelle: "Quelque chose a changé ?", ico: "clock" },
  { code: "proposition", libelle: "Propositions de fiche", ico: "pencil" },
  { code: "lieu_propose", libelle: "Lieux proposés", ico: "pin" },
  { code: "suppression", libelle: "Suppressions de compte", ico: "user" },
  { code: "paiement", libelle: "Paiements Gold", ico: "crown" },
  { code: "revendication", libelle: "Revendications", ico: "doc" },
] as const;

export async function lireCoupes(membreId: string): Promise<string[] | null> {
  const r = await db.from("staff_notification_prefs").select("muted").eq("staff_id", membreId).maybeSingle();
  if (r.error) return null;
  return ((r.data as { muted: string[] } | null)?.muted ?? []);
}
export async function ecrireCoupes(membreId: string, muted: string[]): Promise<boolean> {
  const r = await db.from("staff_notification_prefs").upsert({ staff_id: membreId, muted }, { onConflict: "staff_id" });
  return !r.error;
}
export async function notificationEssai(): Promise<string | null> {
  const r = await db.rpc("staff_notify_test");
  if (r.error) return /does not exist|schema cache|PGRST202/.test(`${r.error.code} ${r.error.message}`) ? "La notification d'essai attend la migration 0108." : "L'essai n'est pas parti.";
  return null;
}

// ── Journal des envois (staff_notifications, migration 0108) ─────────────
export interface Alerte { id: string; kind: string; title: string; body: string; tokens: number; error: string | null; created_at: string }
export async function dernieresAlertes(): Promise<Alerte[] | null> {
  const r = await db.from("staff_notifications").select("id,kind,title,body,tokens,error,created_at").order("created_at", { ascending: false }).limit(10);
  return r.error ? null : (r.data as Alerte[]);
}
