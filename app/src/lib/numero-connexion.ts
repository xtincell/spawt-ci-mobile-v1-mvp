import { INDICATIFS, normaliserNumero } from "./onboarding-v2";
import type { CountryCode } from "../types/spawter";

export type NumeroConnexion = { pays: CountryCode | "autre"; saisie: string };

/** Réservé à la reconnexion. Un indicatif international explicite prime sur le sélecteur. */
export function saisirNumeroConnexion(pays: NumeroConnexion["pays"], texte: string): NumeroConnexion {
  const compact = texte.replace(/[\s().-]/g, "");
  if (!/^\+?\d*$/.test(compact)) return { pays, saisie: texte };
  const prefixe = INDICATIFS.find((i) => i.pays === pays)?.indicatif;
  const chiffres = compact.replace(/^\+/, "");
  // Un numéro complet collé avec l'indicatif déjà sélectionné reste au format national.
  if (prefixe && chiffres.startsWith(prefixe) && chiffres.length >= prefixe.length + 7) {
    return { pays, saisie: parPaires(chiffres.slice(prefixe.length)) };
  }
  if (pays === "autre" || compact.startsWith("+")) {
    return { pays: "autre", saisie: compact ? "+" + chiffres : "" };
  }
  return { pays, saisie: parPaires(chiffres) };
}

// Ne pas tronquer une saisie trop longue au risque de l'envoyer à un autre numéro.
function parPaires(chiffres: string): string {
  return chiffres.replace(/(\d{2})(?=\d)/g, "$1 ");
}

export function numeroPourConnexion({ pays, saisie }: NumeroConnexion): string | null {
  const compact = saisie.replace(/\s/g, "");
  if (pays !== "autre" && !/^\d+$/.test(compact)) return null;
  if (pays === "CI" && !/^0[1-9]\d{8}$/.test(compact)) return null;
  const numero = pays === "autre" ? compact : normaliserNumero(pays, compact);
  if (!numero || !/^\+[1-9]\d{8,14}$/.test(numero)) return null;
  // Même règle ivoirienne en mode international, y compris le zéro initial obligatoire.
  if (numero.startsWith("+225") && !/^\+2250[1-9]\d{8}$/.test(numero)) return null;
  return numero;
}
