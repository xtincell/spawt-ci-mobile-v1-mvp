// Fermeture de la connexion par numéro — SOURCE UNIQUE partagée par otp-send et
// otp-verify (même prédicat des deux côtés, comme `_shared/reviewer.ts`).
//
// Pourquoi : la connexion par numéro tourne encore en mode test (MOCK_TERMII,
// code universel 123456). Décision du 23 déc. 2026 : prévenir d'abord les comptes
// créés par numéro, puis fermer le 2 janvier 2027. Google devient la seule porte.
//
// La fermeture se règle sur le serveur, pas dans l'app : les anciennes versions
// appellent otp-send / otp-verify directement, une app mise à jour ne suffit pas.
//
// Envs (rien n'est posé = comportement inchangé) :
//   PHONE_LOGIN_CLOSES_AT     date ISO 8601. À partir de cet instant, plus aucun
//                             code n'est envoyé ni accepté (410 phone_login_closed).
//                             Une valeur illisible ferme tout de suite (fail-closed).
//   PHONE_SIGNUP_CLOSED       "true" : otp-verify ne crée plus de compte pour un
//                             numéro inconnu (403 phone_signup_closed). Les comptes
//                             existants se connectent encore jusqu'à la fermeture.
//   PHONE_LOGIN_KEEP_REVIEWER "true" : le numéro reviewer des stores (REVIEWER_*)
//                             reste ouvert après la fermeture. Par défaut, il ferme
//                             aussi.

import type { EnvReader } from "./reviewer.ts";

/** La connexion par numéro est-elle fermée à l'instant `now` ? */
export function isPhoneLoginClosed(env: EnvReader, now: number = Date.now()): boolean {
  const raw = (env.get("PHONE_LOGIN_CLOSES_AT") ?? "").trim();
  if (raw.length === 0) return false;
  const closesAt = Date.parse(raw);
  if (Number.isNaN(closesAt)) return true;
  return now >= closesAt;
}

/** La création de compte par numéro est-elle fermée ? (fermée aussi après la fermeture totale) */
export function isPhoneSignupClosed(env: EnvReader, now: number = Date.now()): boolean {
  return env.get("PHONE_SIGNUP_CLOSED") === "true" || isPhoneLoginClosed(env, now);
}

/** Le chemin reviewer des stores survit-il à la fermeture ? */
export function keepsReviewerOpen(env: EnvReader): boolean {
  return env.get("PHONE_LOGIN_KEEP_REVIEWER") === "true";
}

/** Corps de réponse commun : l'app lit `error`, `login` dit où aller. */
export const PHONE_LOGIN_CLOSED_BODY = {
  error: "phone_login_closed",
  login: "google",
} as const;

export const PHONE_SIGNUP_CLOSED_BODY = {
  error: "phone_signup_closed",
  login: "google",
} as const;
