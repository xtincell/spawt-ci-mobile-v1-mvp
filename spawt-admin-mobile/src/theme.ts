// Thème de SPAWT Admin : les valeurs de l'app SPAWT (app/src/theme/tokens.ts), sans en inventer.
// Une couleur = un rôle : or pour la note et la sélection, vert profond pour l'action principale
// et les titres, rouge pour ce qui attend une action, miel pour ce qui est nouveau.

export const couleurs = {
  noir: "#0A0A0A",
  graphite: "#333333",
  gris: "#8A8A8A",
  blanc: "#FFFFFF",
  blancCasse: "#FAFAF8",
  creme: "#EFE8DC",
  papier: "#F9F4E7",
  filet: "#E6DCC6",
  or: "#C8A44E",
  orClair: "#E8D5A0",
  orProfond: "#8A6A1C",
  miel: "#EAC36A",
  vertChat: "#2D6B4F",
  vertProfond: "#1F4D39",
  rouge: "#C0392B",
  ambre: "#E89A39",
  voile: "rgba(10, 10, 10, 0.50)",
  ligne: "rgba(10, 10, 10, 0.12)",
  ligneForte: "rgba(10, 10, 10, 0.18)",
} as const;

// Noms PostScript embarqués dans les fichiers (voir le guide du dépôt) : Klinsman pour les titres,
// jamais sous 16 ; Gotham pour le reste, jamais sous 12.
export const polices = {
  titre: "KlinsmanTypefaceBold",
  texte: "Gotham-Book",
  moyen: "Gotham-Medium",
  gras: "Gotham-Bold",
} as const;

export const fichiersPolices = {
  KlinsmanTypefaceBold: require("../assets/fonts/Klinsman-Bold.otf"),
  "Gotham-Book": require("../assets/fonts/Gotham-Book.ttf"),
  "Gotham-Medium": require("../assets/fonts/Gotham-Medium.ttf"),
  "Gotham-Bold": require("../assets/fonts/Gotham-Bold.ttf"),
};

export const texte = {
  t26: { fontFamily: polices.titre, fontSize: 26, lineHeight: 33, color: couleurs.noir },
  t20: { fontFamily: polices.titre, fontSize: 20, lineHeight: 25, color: couleurs.noir },
  t16: { fontFamily: polices.titre, fontSize: 16, lineHeight: 20, color: couleurs.noir },
  rubrique: { fontFamily: polices.titre, fontSize: 16, lineHeight: 20, letterSpacing: 0.32, textTransform: "uppercase" as const, color: couleurs.noir },
  corps: { fontFamily: polices.texte, fontSize: 14, lineHeight: 21, color: couleurs.graphite },
  corpsFort: { fontFamily: polices.moyen, fontSize: 14, lineHeight: 21, color: couleurs.noir },
  petit: { fontFamily: polices.texte, fontSize: 12, lineHeight: 16.8, color: couleurs.graphite },
  petitFort: { fontFamily: polices.moyen, fontSize: 12, lineHeight: 16.8, color: couleurs.graphite },
  bouton: { fontFamily: polices.gras, fontSize: 14, lineHeight: 18, color: couleurs.noir },
};

// Espacements et coins de l'app 63.
export const esp = { x1: 4, x2: 8, x3: 12, x4: 16, x6: 24, x8: 32, x12: 48 } as const;
export const coins = { carte: 16, photo: 8, feuille: 20, plein: 999 } as const;
export const cible = 44;
