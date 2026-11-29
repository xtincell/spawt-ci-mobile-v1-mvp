import { useEffect, useState, useSyncExternalStore } from "react";

// Barre d'état : quels écrans ont un haut sombre ?
//
// Android dessine l'app sous la barre d'état : c'est l'écran qui en peint le fond. Le fond de
// SPAWT est clair, donc les pictos d'état (heure, réseau, batterie) sont sombres — sauf sur les
// écrans dont le haut est noir, où ils doivent être clairs pour rester lisibles :
//   - l'accueil et la fiche d'un lieu, qui portent le bandeau noir de la maquette ;
//   - les écrans « nuit » : l'écran d'entrée, la révélation du Palais, la rétrospective.
// Tout nouvel écran à haut sombre doit être ajouté ici (ou poser son propre <StatusBar />,
// comme la révélation du gagnant d'un Crew, qui n'est qu'un état de son écran).

/** `route` : les segments d'expo-router (`useSegments`). */
export function hasDarkTop(route: readonly string[]): boolean {
  if (route.length === 0) return true; // écran d'entrée
  const [group, screen] = route;
  if (group === "(tabs)") return screen === undefined || screen === "index"; // accueil
  if (group === "place") return route.length <= 2; // fiche (pas la liste de tous ses avis)
  if (group === "(onboarding)") return screen === "palais-reveal";
  return group === "wrapped";
}

// Fenêtres superposées (Modal). Sous Android, une fenêtre recopie le style des pictos de
// l'écran du dessous au moment où elle s'ouvre, puis ne le suit plus. Une fenêtre plein écran
// doit donc savoir quel style elle a reçu : la racine le publie ici, `FullScreenModal` le lit.
let lightIcons = false;
const listeners = new Set<() => void>();

/** La racine annonce le style des pictos qu'elle vient de poser (clairs ou sombres). */
export function publishStatusIcons(light: boolean): void {
  if (light === lightIcons) return;
  lightIcons = light;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Les pictos d'état sont-ils clairs (haut d'écran noir) en ce moment ? */
export function useLightStatusIcons(): boolean {
  return useSyncExternalStore(subscribe, () => lightIcons, () => lightIcons);
}

/**
 * Vrai une fois que `flag` est resté vrai `delay` ms. Sert aux fenêtres « nuit » (célébrations) :
 * elles ne s'ouvrent qu'après le passage des pictos en clair, puisqu'elles en recopient le
 * style à l'ouverture.
 */
export function useSettled(flag: boolean, delay = 80): boolean {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!flag) { setSettled(false); return undefined; }
    const timer = setTimeout(() => setSettled(true), delay);
    return () => clearTimeout(timer);
  }, [flag, delay]);
  return flag && settled;
}
