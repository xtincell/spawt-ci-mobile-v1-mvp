// Vocabulaire unique des ambiances et occasions (bêta 1, drapeau `beta-ambiances`).
//
// Une seule liste pour l'accueil (puces qui recalculent les dix adresses), l'avis (le Spawter
// en coche trois au plus) et l'admin (« Ambiances en série », remplies par l'équipe).
// Liste du rapport « fonctionnalités concurrentes à absorber », à valider dans la maquette.
// Les occasions des listes (outings.ts : date, anniversaire, vendredi, brunch) s'y retrouvent :
// date → tête-à-tête ; vendredi → après le boulot ou après-match ; anniversaire et brunch restent
// des occasions de liste tant qu'Alexandre ne les ajoute pas ici.
//
// `votable` : un Spawter peut la cocher dans son avis. « Ça ferme tard » ne se vote pas : elle se
// déduit des horaires du lieu, comme « Ouvert maintenant ».
// Les libellés vivent dans fr.json, sous `ambiances.<code>`.

export const AMBIANCES = [
  { code: "maquis", votable: true },
  { code: "tete-a-tete", votable: true },
  { code: "enfants", votable: true },
  { code: "business", votable: true },
  { code: "apres-match", votable: true },
  { code: "fin-du-mois", votable: true },
  { code: "terrasse", votable: true },
  { code: "calme", votable: true },
  { code: "gros-appetit", votable: true },
  { code: "ferme-tard", votable: false },
] as const;

export type AmbianceCode = (typeof AMBIANCES)[number]["code"];

/** Ambiances qu'un Spawter peut cocher dans son avis (trois au plus). */
export const AMBIANCES_VOTABLES: readonly AmbianceCode[] = AMBIANCES.filter((a) => a.votable).map((a) => a.code);

/** Au plus trois ambiances par avis. */
export const AMBIANCES_MAX_PAR_AVIS = 3;

export function isAmbianceCode(v: unknown): v is AmbianceCode {
  return typeof v === "string" && AMBIANCES.some((a) => a.code === v);
}

/** Clé de traduction du libellé d'une ambiance. */
export const ambianceLabelKey = (code: AmbianceCode) => `ambiances.${code}`;
