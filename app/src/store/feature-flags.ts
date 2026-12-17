// Store Zustand léger pour les feature flags runtime — Story 1.8.
//
// Architecture §3 l266 : store séparé de spawter-store, hydraté depuis la
// table feature_flags via l'adapter data-source, polling TTL < 60s.
//
// Résolution :
//   1. Override spawter (spawter_id = current) prime.
//   2. Sinon, flag global (spawter_id IS NULL) pour le scope courant.
//   3. Sinon, false.
//
// Public « beta » (APK SPAWT Bêta, hors Play Store) : il hérite des drapeaux de prod, puis les
// fonctions de la bêta (BETA_FEATURES) s'allument d'office, sauf ligne contraire en base pour
// le scope beta. Aucune écriture en base n'est donc nécessaire pour allumer la bêta. L'app du
// Play Store (scope prod) n'allume d'office que RELEASE_FEATURES. Le scope de départ vient de
// EXPO_PUBLIC_FLAG_SCOPE (profil EAS « beta ») ; sans lui, c'est « prod ».
//
// V1 : pas de polling automatique au Root layout. Les consumers appellent
// `hydrate()` quand ils ont besoin (ex : Splash, Settings dev menu). Câblage
// auto = follow-up quand un premier consumer apparaît + listener
// `supabase.auth.onAuthStateChange` (Story 2.3 OTP).

import { create } from "zustand";

import { listFeatureFlags } from "../lib/data-source";
import type { FeatureFlag, FeatureFlagScope } from "../types/feature-flag";

const SCOPES: readonly FeatureFlagScope[] = ["internal", "alpha", "beta", "prod"];
const envScope = process.env.EXPO_PUBLIC_FLAG_SCOPE as FeatureFlagScope | undefined;
/** Scope de départ : celui de la variante compilée (beta pour SPAWT Bêta), sinon prod. */
export const DEFAULT_SCOPE: FeatureFlagScope = envScope && SCOPES.includes(envScope) ? envScope : "prod";

/** Fonctions de la bêta hors Play Store, allumées d'office pour le scope beta, éteintes en prod. */
export const BETA_FEATURES = [
  "beta-gout", // Palais, ADN du lieu et score visibles, avec la phrase « pourquoi »
  "beta-ambiances", // ambiances, occasions et « Ouvert maintenant » sur l'accueil
  "beta-fiche-fraiche", // horaires datés, signalement en un geste, Itinéraire unique, Appeler, WhatsApp
  "beta-avis-structure", // plat à prendre, prix payé, une phrase
  "beta-jauge", // jauge de netteté du Palais
  "matching-v2", // le modèle v2 Palais × ADN range les suggestions
  // Bêta 2
  "beta-google", // connexion Google en premier, le numéro en secours
  "beta-bug", // « Signaler un bug » en évidence, capture jointe
  "beta-social", // la Bande de la maquette : fil, avis complet, page d'un Spawter, décider ensemble, commune, choix du Chat, inviter
  "beta-progression", // stades et titres, duel après l'avis, ton top, ta commune, ton mois
  "onboarding-v2", // Google d'abord, deux accords, numéro à vérifier, carte de Spawter, Palais en tuiles
  "beta-accueil", // accueil compact, Rapide, Ton gbonhi et temps de service
] as const;

/**
 * Fonctions sorties de la bêta avec la 1.2.0 : allumées d'office dans tous les scopes, Play Store compris.
 * L'accueil les lit avant toute connexion, donc avant la lecture des drapeaux en base : elles ne peuvent
 * pas attendre une ligne de la table. Une ligne globale `enabled = false` du scope courant les éteint
 * encore (interrupteur de secours, sans nouvelle version).
 */
export const RELEASE_FEATURES = [
  "beta-google", // connexion Google en premier
  "onboarding-v2", // Google d'abord, deux accords, numéro à vérifier, carte de Spawter, Palais en tuiles
] as const;

/** Drapeaux connus avant toute lecture en base (avant la connexion) : ceux de la version, puis ceux de la bêta pour le scope beta. */
const initialFlags = (): Record<string, boolean> => resolveFlags([], null, DEFAULT_SCOPE, {});

interface FeatureFlagsState {
  /** Flag code → enabled. Résolu (override spawter > global). Inclut les overrides locaux (préservés à travers hydrate). */
  flags: Record<string, boolean>;
  /** Overrides locaux (dev menu) — non touchés par hydrate. */
  localOverrides: Record<string, boolean>;
  /** Scope courant — settable via dev menu ou JWT claim (V2). */
  scope: FeatureFlagScope;
  /** Spawter ID courant — set par hydrate(). */
  spawterId: string | null;
  /** Timestamp du dernier hydrate réussi. NULL = jamais. */
  lastSyncAt: number | null;
  loading: boolean;
  hydrate: (spawter_id: string | null) => Promise<void>;
  setScope: (scope: FeatureFlagScope) => void;
  setLocalOverride: (code: string, enabled: boolean) => void;
  clearLocalOverride: (code: string) => void;
  reset: () => void;
}

export function resolveFlags(
  rows: readonly FeatureFlag[],
  spawter_id: string | null,
  scope: FeatureFlagScope,
  localOverrides: Record<string, boolean>,
): Record<string, boolean> {
  const result: Record<string, boolean> = {};
  // Pass 00 (tous les scopes) : les fonctions de la version, allumées d'office.
  for (const code of RELEASE_FEATURES) result[code] = true;
  // Pass 0 (scope beta) : les drapeaux de prod, puis les fonctions de la bêta allumées d'office.
  if (scope === "beta") {
    for (const row of rows) {
      if (row.spawter_id === null && row.scope === "prod") result[row.flag_code] = row.enabled;
    }
    for (const code of BETA_FEATURES) result[code] = true;
  }
  // 1er pass : globaux (NULL spawter_id) pour le scope.
  for (const row of rows) {
    if (row.spawter_id === null && row.scope === scope) {
      result[row.flag_code] = row.enabled;
    }
  }
  // 2e pass : overrides spawter — priment.
  if (spawter_id) {
    for (const row of rows) {
      if (row.spawter_id === spawter_id && row.scope === scope) {
        result[row.flag_code] = row.enabled;
      }
    }
  }
  // 3e pass : overrides locaux (dev menu) — priment sur tout.
  for (const code of Object.keys(localOverrides)) {
    const v = localOverrides[code];
    if (v !== undefined) result[code] = v;
  }
  return result;
}

// Dedupe only for the same account. A late response from the previous
// account must never restore its overrides after a sign-out/sign-in.
let inflight: { owner: string | null; promise: Promise<void> } | null = null;
let lastRows: FeatureFlag[] = [];
let generation = 0;

export const useFeatureFlagsStore = create<FeatureFlagsState>((set, get) => ({
  flags: initialFlags(),
  localOverrides: {},
  scope: DEFAULT_SCOPE,
  spawterId: null,
  lastSyncAt: null,
  loading: false,

  hydrate: async (spawter_id) => {
    if (inflight?.owner === spawter_id) return inflight.promise;
    const currentGeneration = ++generation;
    if (get().spawterId !== spawter_id) {
      lastRows = [];
      set({ flags: initialFlags(), localOverrides: {}, lastSyncAt: null });
    }
    set({ loading: true, spawterId: spawter_id });
    const isCurrent = () => generation === currentGeneration;
    const promise = Promise.resolve().then(async () => {
      try {
        const rows = await listFeatureFlags(spawter_id);
        if (!isCurrent()) return;
        lastRows = rows;
        const { scope, localOverrides } = get();
        const flags = resolveFlags(rows, spawter_id, scope, localOverrides);
        set({ flags, lastSyncAt: Date.now(), loading: false });
      } catch {
        // A network failure preserves the last confirmed flags for this
        // account and can be retried by the existing foreground/TTL refresh.
      } finally {
        if (isCurrent()) {
          set({ loading: false });
          inflight = null;
        }
      }
    });
    inflight = { owner: spawter_id, promise };
    return promise;
  },

  setScope: (scope) => {
    const { spawterId, localOverrides } = get();
    set({ scope, flags: resolveFlags(lastRows, spawterId, scope, localOverrides) });
  },

  setLocalOverride: (code, enabled) => {
    set((s) => ({
      localOverrides: { ...s.localOverrides, [code]: enabled },
      flags: { ...s.flags, [code]: enabled },
    }));
  },

  clearLocalOverride: (code) => {
    set((s) => {
      const next = { ...s.localOverrides };
      delete next[code];
      return { localOverrides: next, flags: resolveFlags(lastRows, s.spawterId, s.scope, next) };
    });
  },

  reset: () => {
    generation += 1;
    inflight = null;
    lastRows = [];
    set({ flags: initialFlags(), localOverrides: {}, scope: DEFAULT_SCOPE, spawterId: null, lastSyncAt: null, loading: false });
  },
}));

/**
 * Hook composant — retourne l'état du flag `code` (défaut false si non chargé).
 * Sélecteur granulaire pour éviter les rerenders sur l'ensemble du store.
 */
export function useFlag(code: string): boolean {
  return useFeatureFlagsStore((s) => s.flags[code] ?? false);
}
