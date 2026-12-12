// Tests Deno — adresse de l'API Termii.
//
// Run :
//   deno test supabase/functions/_shared/termii.test.ts

import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

import { TERMII_DEFAULT_BASE_URL, termiiBaseUrl, termiiUrl } from "./termii.ts";

function env(vars: Record<string, string | undefined>) {
  return { get: (name: string) => vars[name] };
}

Deno.test("sans TERMII_BASE_URL, l'ancienne adresse commune", () => {
  assertEquals(termiiBaseUrl(env({})), TERMII_DEFAULT_BASE_URL);
  assertEquals(termiiBaseUrl(env({ TERMII_BASE_URL: "   " })), TERMII_DEFAULT_BASE_URL);
});

Deno.test("l'adresse du compte, sans barre finale", () => {
  assertEquals(
    termiiBaseUrl(env({ TERMII_BASE_URL: "https://v4.api.termii.com/" })),
    "https://v4.api.termii.com",
  );
  assertEquals(
    termiiUrl(env({ TERMII_BASE_URL: "https://v4.api.termii.com/" }), "/api/sms/otp/send"),
    "https://v4.api.termii.com/api/sms/otp/send",
  );
  assertEquals(
    termiiUrl(env({ TERMII_BASE_URL: "https://v4.api.termii.com" }), "api/sms/otp/verify"),
    "https://v4.api.termii.com/api/sms/otp/verify",
  );
});

Deno.test("jamais d'adresse hors https ni illisible", () => {
  assertEquals(termiiBaseUrl(env({ TERMII_BASE_URL: "http://v4.api.termii.com" })), TERMII_DEFAULT_BASE_URL);
  assertEquals(termiiBaseUrl(env({ TERMII_BASE_URL: "v4.api.termii.com" })), TERMII_DEFAULT_BASE_URL);
  assertEquals(termiiBaseUrl(env({ TERMII_BASE_URL: "pas une adresse" })), TERMII_DEFAULT_BASE_URL);
});

Deno.test("la requête et le fragment sont ignorés", () => {
  assertEquals(
    termiiBaseUrl(env({ TERMII_BASE_URL: "https://v4.api.termii.com/?x=1#y" })),
    "https://v4.api.termii.com",
  );
});
