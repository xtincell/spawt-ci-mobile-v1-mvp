// deno test --allow-env supabase/functions/_shared/phone-login.test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

import { isPhoneLoginClosed, isPhoneSignupClosed, keepsReviewerOpen } from "./phone-login.ts";

function env(values: Record<string, string>) {
  return { get: (name: string) => values[name] };
}

const AVANT = Date.parse("2027-01-01T23:59:59Z");
const APRES = Date.parse("2027-01-02T00:00:00Z");

Deno.test("rien de posé : la connexion par numéro reste ouverte", () => {
  assertEquals(isPhoneLoginClosed(env({}), APRES), false);
  assertEquals(isPhoneSignupClosed(env({}), APRES), false);
  assertEquals(keepsReviewerOpen(env({})), false);
});

Deno.test("fermeture datée : ouverte avant, fermée à l'heure dite", () => {
  const e = env({ PHONE_LOGIN_CLOSES_AT: "2027-01-02T00:00:00Z" });
  assertEquals(isPhoneLoginClosed(e, AVANT), false);
  assertEquals(isPhoneLoginClosed(e, APRES), true);
  assertEquals(isPhoneSignupClosed(e, AVANT), false);
  assertEquals(isPhoneSignupClosed(e, APRES), true);
});

Deno.test("date illisible : fermé tout de suite", () => {
  assertEquals(isPhoneLoginClosed(env({ PHONE_LOGIN_CLOSES_AT: "deux janvier" }), AVANT), true);
});

Deno.test("création fermée seule : la connexion reste ouverte", () => {
  const e = env({ PHONE_SIGNUP_CLOSED: "true" });
  assertEquals(isPhoneSignupClosed(e, AVANT), true);
  assertEquals(isPhoneLoginClosed(e, AVANT), false);
});

Deno.test("reviewer gardé seulement sur demande explicite", () => {
  assertEquals(keepsReviewerOpen(env({ PHONE_LOGIN_KEEP_REVIEWER: "true" })), true);
  assertEquals(keepsReviewerOpen(env({ PHONE_LOGIN_KEEP_REVIEWER: "1" })), false);
});
