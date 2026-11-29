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
