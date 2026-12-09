// Story 4.3 — Wire-up entre `offline-queue.ts` et `@react-native-community/netinfo`.
// Séparé pour rester :
//   - testable (le core `offline-queue.ts` reste pur, sans dépendance native)
//   - tolérant en mode web/test où NetInfo peut être absent

import { Platform } from "react-native";

import { isSupabaseConfigured, upsertSpawt, updateSpawt, saveSpawter, savePalais } from "./data-source";
import { supabase } from "./supabase";
import {
  initOfflineQueue,
  setSyncBackend,
  type SyncBackend,
} from "./offline-queue";

let unsubscribe: (() => void) | null = null;

const backend: SyncBackend = {
  upsertSpawt: (row) => upsertSpawt(row),
  updateSpawt: (id, patch) => updateSpawt(id, patch),
  // `saveSpawter` ne renvoie rien : une résolution sans exception vaut succès,
  // un rejet est capté par `tryDrainEntry` et l'entrée sera retentée.
  upsertSpawter: (row) => saveSpawter(row).then(() => true),
  upsertPalais: (row) => savePalais(row).then(() => true),
  currentOwner: async () => {
    const { data, error } = await supabase.auth.getSession();
    return error ? null : data.session?.user.id ?? null;
  },
};

/**
 * À appeler une seule fois au Root layout. No-op en mode démo (pas de Supabase
 * configuré → rien à synchroniser) ou si NetInfo est indisponible.
 */
export async function bootOfflineQueue(): Promise<void> {
  if (!isSupabaseConfigured) return;
  setSyncBackend(backend);
  // Avis structurés de la bêta (0101) : le plat, le prix et les ambiances partis sans
  // leurs colonnes attendent sur le téléphone ; ils repartent ici, une fois par lancement.
  // Rien n'attend pour un avis de la 63 : la lecture locale ne trouve rien et s'arrête.
  void backend.currentOwner?.().then(async (owner) => {
    if (!owner) return;
    const { resendPendingStructured } = await import("./data-source.supabase");
    await resendPendingStructured(owner);
  }).catch((err) => {
    if (__DEV__) console.warn("[offline-queue] structured resend skipped", err);
  });

  // Import dynamique — évite que les builds web/tests sans NetInfo crashent.
  let NetInfoMod: typeof import("@react-native-community/netinfo") | null = null;
  try {
    NetInfoMod = await import("@react-native-community/netinfo");
  } catch (err) {
    if (__DEV__) console.info("[offline-queue] NetInfo unavailable — skipping wire", err);
    return;
  }
  if (!NetInfoMod) return;

  const NetInfo = NetInfoMod.default ?? NetInfoMod;

  // Note Platform — sur web, NetInfo a un fallback navigator.onLine, OK.
  if (__DEV__) console.info("[offline-queue] init for platform", Platform.OS);

  let wasOnline = true;
  unsubscribe = initOfflineQueue({
    subscribe: (cb) => {
      const sub = NetInfo.addEventListener?.((state) => {
        const online = state.isConnected !== false;
        // Trigger seulement sur transitions false → true.
        if (!wasOnline && online) {
          cb();
          // Même déclencheur réseau, sans second listener ni attente de la
          // file des spawts : les favoris reprennent leurs choix en attente.
          void import("../store/spawter-store").then(({ useSpawterStore }) =>
            useSpawterStore.getState().refreshSaved(),
          ).catch((err) => {
            if (__DEV__) console.warn("[saved-places] network resume failed", err);
          });
          void import("../store/outings-store").then(({ refreshCurrentOutings }) => refreshCurrentOutings()).catch(() => undefined);
        }
        wasOnline = online;
      });
      return () => {
        if (typeof sub === "function") sub();
        else if (sub && typeof sub === "object" && "remove" in sub) {
          (sub as { remove: () => void }).remove();
        }
      };
    },
    isOnline: async () => {
      try {
        const state = await NetInfo.fetch?.();
        return state?.isConnected !== false;
      } catch {
        return false;
      }
    },
  });
}

export function shutdownOfflineQueue(): void {
  unsubscribe?.();
  unsubscribe = null;
  setSyncBackend(null);
}
