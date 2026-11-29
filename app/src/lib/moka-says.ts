// Moka réagit aux gestes du spawter : un lieu gardé, un coup de cœur, un partage.
// Émetteur global, sans dépendance : n'importe quel écran appelle `mokaSays`,
// le composant <MokaSays /> monté à la racine affiche la bulle au-dessus de la barre du bas.
// Moka accompagne un geste ; il n'ajoute jamais de navigation et ne bloque aucun toucher.

import { useEffect } from "react";
import { AppState } from "react-native";
import type { MokaPose } from "../components/brand/CatMark";

export interface MokaLine {
  id: number;
  text: string;
  pose: MokaPose;
}

type Listener = (line: MokaLine) => void;

const listeners = new Set<Listener>();
let sequence = 0;

export function mokaSays(text: string, pose: MokaPose = "salut"): void {
  const line = text.trim();
  if (!line) return;
  sequence += 1;
  for (const listener of listeners) listener({ id: sequence, text: line, pose });
}

/**
 * Pour un partage : la feuille du téléphone recouvre l'app, Moka attend donc son retour
 * au premier plan avant de parler. Si rien ne la recouvre, il parle tout de suite.
 */
export function mokaSaysOnReturn(text: string, pose: MokaPose = "merci"): void {
  let left = AppState.currentState !== "active";
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    subscription.remove();
    clearTimeout(timer);
    mokaSays(text, pose);
  };
  const subscription = AppState.addEventListener("change", (state) => {
    if (state !== "active") left = true;
    else if (left) finish();
  });
  const timer = setTimeout(() => {
    if (!left) finish();
  }, 800);
}

export function onMokaSays(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Hauteur de ce qui occupe le bas de l'écran : la barre d'onglets seule par défaut,
// la barre d'actions de la fiche en plus quand elle est ouverte.
export const DEFAULT_MOKA_DOCK = 86;
const docks: number[] = [];
const dockListeners = new Set<(height: number) => void>();

export function currentMokaDock(): number {
  return docks[docks.length - 1] ?? DEFAULT_MOKA_DOCK;
}

export function onMokaDock(listener: (height: number) => void): () => void {
  dockListeners.add(listener);
  return () => {
    dockListeners.delete(listener);
  };
}

/** Un écran dont le bas est plus haut que la barre d'onglets le déclare tant qu'il est monté. */
export function useMokaDock(height: number): void {
  useEffect(() => {
    docks.push(height);
    for (const listener of dockListeners) listener(currentMokaDock());
    return () => {
      const index = docks.lastIndexOf(height);
      if (index >= 0) docks.splice(index, 1);
      for (const listener of dockListeners) listener(currentMokaDock());
    };
  }, [height]);
}
