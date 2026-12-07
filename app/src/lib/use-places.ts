import { useContentRevision } from "./content-sync";
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { listPlaces, type PlaceWithAdn } from "./data-source";
import { rememberPlaces } from "./place-preview";

import { useMenuBudgets, withMenuBudget } from "./use-menu-budgets";

/**
 * Un seul inventaire pour toute l'app. Chaque écran (accueil, Palais, carte, recherche, envies…)
 * lisait le sien : à l'ouverture et à chaque rafraîchissement, l'app téléchargeait la même liste
 * de 210 Ko autant de fois qu'il y avait d'écrans ouverts, et les lectures se gênaient jusqu'à
 * dépasser le délai de 15 s. Désormais une lecture en cours est partagée, et un rafraîchissement
 * raté garde l'inventaire déjà lu au lieu d'en inventer un vide.
 */
type Inventory = {
  places: PlaceWithAdn[];
  loading: boolean;
  failed: boolean;
  /** Révision de contenu de la dernière lecture réussie ; null tant que rien n'est lu. */
  revision: number | null;
};

const EMPTY: PlaceWithAdn[] = [];
let inventory: Inventory = { places: EMPTY, loading: false, failed: false, revision: null };
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function publish(next: Partial<Inventory>) {
  inventory = { ...inventory, ...next };
  listeners.forEach(listener => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Une seconde tentative avant d'annoncer l'échec : une liaison mobile lâche souvent une fois. */
async function readPlaces(): Promise<PlaceWithAdn[]> {
  try {
    return await listPlaces();
  } catch {
    return listPlaces();
  }
}

function loadInventory(revision: number): Promise<void> {
  if (inflight) return inflight;
  publish({ loading: true, failed: false });
  inflight = (async () => {
    try {
      const data = await readPlaces();
      rememberPlaces(data);
      publish({ places: data, revision, failed: false });
    } catch {
      publish({ failed: true });
    } finally {
      inflight = null;
      publish({ loading: false });
    }
  })();
  return inflight;
}

/** Pour les tests : repart d'un inventaire vide. */
export function resetPlacesInventory(): void {
  inventory = { places: EMPTY, loading: false, failed: false, revision: null };
  inflight = null;
}

export function usePlaces(enabled = true) {
  const contentRevision = useContentRevision();
  const state = useSyncExternalStore(subscribe, () => inventory, () => inventory);

  useEffect(() => {
    if (!enabled) return;
    if (inventory.revision === contentRevision && !inventory.failed) return;
    void loadInventory(contentRevision);
  }, [enabled, contentRevision]);

  const reload = useCallback(() => loadInventory(contentRevision), [contentRevision]);

  const places = enabled ? state.places : EMPTY;
  const budgets = useMenuBudgets(enabled && places.length > 0);
  const pricedPlaces = useMemo(() => places.map(place => withMenuBudget(place, budgets)), [places, budgets]);
  const reading = enabled && (state.loading || (state.revision === null && !state.failed));
  const shown = places.length > 0;
  return {
    places: pricedPlaces,
    /** Premier chargement : rien à montrer encore. */
    loading: reading && !shown,
    /** Relecture en fond : l'inventaire déjà lu reste affiché, sans bloc d'attente. */
    refreshing: reading && shown,
    /** Échec sans rien à montrer. Une relecture ratée garde l'inventaire et se tait. */
    failed: enabled && state.failed && !shown,
    reload,
  };
}
