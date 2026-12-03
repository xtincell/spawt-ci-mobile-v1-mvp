// L'onglet d'où l'on vient (03/12/2026) : la fiche d'un lieu s'ouvre « dans » cet onglet et garde la
// barre de l'app, cet onglet allumé. Mis à jour par la barre des onglets à chaque rendu.

export type NavTab = "home" | "map" | "tribu" | "profile";

let origin: NavTab = "home";

export function setNavOrigin(tab: NavTab): void {
  origin = tab;
}

export function navOrigin(): NavTab {
  return origin;
}

/** La route d'un onglet, pour y revenir depuis un écran posé au-dessus des onglets. */
export function tabRoute(tab: NavTab): string {
  switch (tab) {
    case "home":
      return "/(tabs)";
    case "map":
      return "/(tabs)/carte";
    case "tribu":
      return "/(tabs)/meute";
    case "profile":
      return "/(tabs)/profile";
  }
}
