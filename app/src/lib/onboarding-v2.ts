// Onboarding v2 (drapeau `onboarding-v2`) : Google d'abord, puis deux accords, le numéro « à vérifier »,
// la carte de Spawter et le Palais en tuiles. Maquette validée par Alexandre le 13/12/2026.
// Ce module ne garde que la logique pure : numéros, masques, étapes, questions. Aucun accès réseau.
import type { PalaisAxis } from "../types/palais";
import type { CountryCode } from "../types/spawter";

/** Indicatifs des pays déjà proposés à l'inscription (même liste que l'écran Profil). */
export const INDICATIFS: readonly { pays: CountryCode; indicatif: string }[] = [
  { pays: "CI", indicatif: "225" },
  { pays: "CM", indicatif: "237" },
  { pays: "SN", indicatif: "221" },
  { pays: "BF", indicatif: "226" },
  { pays: "ML", indicatif: "223" },
  { pays: "GN", indicatif: "224" },
  { pays: "TG", indicatif: "228" },
  { pays: "BJ", indicatif: "229" },
  { pays: "GH", indicatif: "233" },
  { pays: "NG", indicatif: "234" },
];

const E164 = /^\+[1-9]\d{7,14}$/;

/**
 * Numéro tapé → E.164, ou null s'il ne ressemble pas à un mobile.
 * Côte d'Ivoire : 10 chiffres qui commencent par 0 (« 07 00 00 00 00 » → « +2250700000000 »),
 * comme la connexion par numéro. Ailleurs : le 0 de tête est retiré, 7 à 12 chiffres.
 */
export function normaliserNumero(pays: CountryCode, saisie: string): string | null {
  const ligne = INDICATIFS.find((i) => i.pays === pays);
  if (!ligne) return null;
  let chiffres = saisie.replace(/\D/g, "");
  if (chiffres.startsWith(ligne.indicatif) && chiffres.length > ligne.indicatif.length + 6) {
    chiffres = chiffres.slice(ligne.indicatif.length);
  }
  if (pays === "CI") {
    if (!/^0[1-9]\d{8}$/.test(chiffres)) return null;
    return `+225${chiffres}`;
  }
  chiffres = chiffres.replace(/^0+/, "");
  if (chiffres.length < 7 || chiffres.length > 12) return null;
  const e164 = `+${ligne.indicatif}${chiffres}`;
  return E164.test(e164) ? e164 : null;
}

/** Saisie affichée par paires : « 0700000000 » → « 07 00 00 00 00 ». */
export function formaterSaisie(saisie: string): string {
  const chiffres = saisie.replace(/\D/g, "").slice(0, 12);
  return chiffres.replace(/(\d{2})(?=\d)/g, "$1 ");
}

/** Numéro masqué pour l'écran « Connexion » : « +2250700000042 » → « 07 •• •• •• 42 ». */
export function masquerNumero(e164: string | null | undefined): string {
  if (!e164) return "";
  const ligne = INDICATIFS.find((i) => e164.startsWith(`+${i.indicatif}`));
  const national = ligne ? e164.slice(ligne.indicatif.length + 1) : e164.replace(/^\+/, "");
  if (national.length < 4) return "••";
  const debut = national.slice(0, 2);
  const fin = national.slice(-2);
  const milieu = Math.max(1, Math.ceil((national.length - 4) / 2));
  return [debut, ...Array.from({ length: milieu }, () => "••"), fin].join(" ");
}

/** Adresse masquée : « alexandre@gmail.com » → « a••••••@gmail.com ». */
export function masquerEmail(email: string | null | undefined): string {
  if (!email || !email.includes("@")) return "";
  const [nom, domaine] = email.split("@") as [string, string];
  return `${nom.slice(0, 1)}••••••@${domaine}`;
}

/** Prénom proposé par Google (métadonnées de l'identité), ou chaîne vide. */
export function prenomGoogle(meta: Record<string, unknown> | null | undefined): string {
  if (!meta) return "";
  const brut = meta.given_name ?? meta.full_name ?? meta.name;
  if (typeof brut !== "string") return "";
  const premier = brut.trim().split(/\s+/)[0] ?? "";
  return premier.slice(0, 40);
}

/** Les cinq questions de la carte de Spawter, dans l'ordre ; la dernière est facultative. */
export const ETAPES_CARTE = ["prenom", "commune", "naissance", "genre", "origine"] as const;
export type EtapeCarte = (typeof ETAPES_CARTE)[number];

/** Le compteur global : 1 accords, 2 numéro, 3 carte, 4 Palais. */
export const TOTAL_ETAPES = 4;

/** Avancée de la barre (0 à 1) dans l'étape globale `etape`, sous-étape `i` sur `n`. */
export function avancee(etape: number, i = 0, n = 1): number {
  const base = (etape - 1) / TOTAL_ETAPES;
  return Math.min(1, base + ((i + 1) / Math.max(1, n)) / TOTAL_ETAPES);
}

/** Une tuile de réponse du Palais : son pôle, son picto (jeu de l'app). */
export interface TuilePalais { axis: PalaisAxis; neg: string; pos: string }
export const PALAIS_V2: readonly TuilePalais[] = [
  { axis: "racines_horizons", neg: "bowl", pos: "compass" },
  { axis: "taniere_nomade", neg: "home", pos: "walk" },
  { axis: "exigeant_enthousiaste", neg: "pencil", pos: "spark" },
  { axis: "foule_secret", neg: "users", pos: "lock" },
  { axis: "maquis_table", neg: "fork", pos: "lamp" },
];

/** Valeur écrite dans le brouillon pour un choix : la même échelle que le calibrage actuel. */
export function valeurPalais(choix: "neg" | "pos" | null): -0.4 | 0.4 | null {
  if (choix === "neg") return -0.4;
  if (choix === "pos") return 0.4;
  return null;
}

/** Date tapée « jj/mm/aaaa » (chiffres seuls acceptés) → masque et date ISO si elle est réelle. */
export function lireDate(saisie: string, aujourdhui = new Date()): { masque: string; iso: string | null } {
  const c = saisie.replace(/\D/g, "").slice(0, 8);
  const masque = c.length > 4 ? `${c.slice(0, 2)}/${c.slice(2, 4)}/${c.slice(4)}` : c.length > 2 ? `${c.slice(0, 2)}/${c.slice(2)}` : c;
  if (c.length !== 8) return { masque, iso: null };
  const j = Number(c.slice(0, 2)), m = Number(c.slice(2, 4)), a = Number(c.slice(4));
  const d = new Date(a, m - 1, j, 12, 0, 0);
  const reelle = d.getFullYear() === a && d.getMonth() === m - 1 && d.getDate() === j;
  if (!reelle || a < 1924 || d > aujourdhui) return { masque, iso: null };
  return { masque, iso: `${a}-${String(m).padStart(2, "0")}-${String(j).padStart(2, "0")}` };
}
