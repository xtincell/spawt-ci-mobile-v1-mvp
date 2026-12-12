// Adresse de l'API Termii, partagée par otp-send et otp-verify.
//
// Chaque compte Termii a sa propre adresse de base, affichée sur son tableau
// de bord (« URL de base »). Celle du compte SPAWT n'est pas l'ancienne
// adresse commune `api.ng.termii.com`. On la lit donc dans `TERMII_BASE_URL`,
// avec l'ancienne adresse en repli pour ne rien casser.

import type { EnvReader } from "./reviewer.ts";

export const TERMII_DEFAULT_BASE_URL = "https://api.ng.termii.com";

/**
 * Adresse de base Termii, sans barre finale. Une valeur absente, vide ou qui
 * n'est pas une adresse https donne l'adresse par défaut : on n'envoie jamais
 * la clé Termii ailleurs qu'en https.
 */
export function termiiBaseUrl(env: EnvReader): string {
  const brute = (env.get("TERMII_BASE_URL") ?? "").trim();
  if (brute.length === 0) return TERMII_DEFAULT_BASE_URL;
  let adresse: URL;
  try {
    adresse = new URL(brute);
  } catch {
    return TERMII_DEFAULT_BASE_URL;
  }
  if (adresse.protocol !== "https:") return TERMII_DEFAULT_BASE_URL;
  return `${adresse.origin}${adresse.pathname}`.replace(/\/+$/, "");
}

/** Adresse complète d'un point d'entrée Termii, par exemple `/api/sms/otp/send`. */
export function termiiUrl(env: EnvReader, chemin: string): string {
  const suite = chemin.startsWith("/") ? chemin : `/${chemin}`;
  return `${termiiBaseUrl(env)}${suite}`;
}
