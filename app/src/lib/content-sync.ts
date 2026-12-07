import { useSyncExternalStore } from "react";
import { AppState } from "react-native";

let revision = 0;
const listeners = new Set<() => void>();
export function invalidatePublishedContent(): void {
  revision += 1;
  listeners.forEach(listener => listener());
}
export function subscribePublishedContent(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function useContentRevision(): number {
  return useSyncExternalStore(subscribePublishedContent, () => revision, () => 0);
}

/** Un changement publié (lieu, avis, menu, annonce) est relu au plus toutes les deux minutes. */
export const CHANGE_REFRESH_MS = 2 * 60_000;
/** Annonces, événements et offres programmés : leur heure de début est rattrapée tous les quarts d'heure. */
export const SCHEDULE_REFRESH_MS = 15 * 60_000;

/**
 * Le serveur répond « révision:minute » (`public_content_status`). La minute change à chaque
 * appel : la suivre telle quelle relisait TOUT le contenu chaque minute, dont l'inventaire des
 * lieux (210 Ko, une fois par écran ouvert). Sur une liaison mobile, ces lectures se gênaient
 * jusqu'à dépasser 15 s, et l'accueil affichait « Je n'ai pas pu charger les données »
 * (relevé d'Alexandre du 07/12/2026). On ne relit donc qu'à un vrai changement de révision,
 * au plus toutes les deux minutes, et sinon tous les quarts d'heure pour les contenus programmés.
 */
export function startContentSync(readStatus: () => Promise<string>, now: () => number = Date.now): () => void {
  let stopped = false;
  let busy = false;
  let known: string | null = null;
  let pending = false;
  // Les écrans viennent de lire le contenu en s'ouvrant : l'horloge part de là.
  let lastRefresh = now();
  const refresh = () => {
    pending = false;
    lastRefresh = now();
    invalidatePublishedContent();
  };
  const poll = async () => {
    if (stopped || busy || AppState.currentState !== "active") return;
    busy = true;
    try {
      const next = (await readStatus()).split(":")[0] ?? "";
      if (stopped) return;
      if (known !== null && next !== known) pending = true;
      known = next;
      const age = now() - lastRefresh;
      if ((pending && age >= CHANGE_REFRESH_MS) || age >= SCHEDULE_REFRESH_MS) refresh();
    } catch { /* Existing content remains readable; next poll retries. */ }
    finally { busy = false; }
  };
  void poll();
  const timer = setInterval(() => { void poll(); }, 30_000);
  const sub = AppState.addEventListener("change", state => {
    if (state !== "active") return;
    // Retour au premier plan après une longue absence : on relit même sans réseau pour le statut.
    if (now() - lastRefresh >= SCHEDULE_REFRESH_MS) refresh();
    void poll();
  });
  return () => { stopped = true; clearInterval(timer); sub.remove(); };
}
