// Edge Function `otp-verify` — Story 2.3a (FR-001)
// Runtime : Deno (Supabase Edge). Bridge Termii verify + ouverture session
// Supabase Auth bout-en-bout.
//
// Phase courante (#V07, MAJ consolidée 07/2026) : MODE MOCK par défaut —
// aucun compte Termii requis, code universel `123456`, mais la session
// Supabase émise est réelle. Bascule SMS réel (phase suivante) :
// `supabase secrets set TERMII_API_KEY=... MOCK_TERMII=false`.
//
// Flow :
//   1. Lookup le `pin_id` Termii via `otp_attempts.request_id` (envoi le plus récent).
//   2. Appelle Termii `/api/sms/otp/verify` avec `pin_id` + code saisi.
//   3. Si verified : burn le pin (anti-replay P3), puis provision le user via
//      `admin.createUser({phone, email: <synth>, phone_confirm, email_confirm})`
//      OU lookup existant via listUsers + updateUserById si email manquant.
//      P-07 — Si provisioning échoue, on UN-burn pour permettre une nouvelle
//      tentative (compensation : choix replay-risk vs user-locked-out).
//   4. Émet une vraie session Supabase via `admin.generateLink({type:'magiclink'})`
//      → extraction `hashed_token` → `anonClient.verifyOtp({token_hash, type:'magiclink'})`
//      qui retourne `{access_token, refresh_token}` issued par GoTrue (lifecycle
//      complet, refresh natif côté SDK mobile).
//   5. Retourne `{access_token, refresh_token, user_id}` au client mobile pour
//      `supabase.auth.setSession({...})` (Story 2.3a AC #3).
//
// Pourquoi pas JWT signing direct (HS256 + SUPABASE_JWT_SECRET) : un refresh_token
// fabriqué côté Edge ne serait pas connu de GoTrue → après expiration access_token
// (1h), le SDK appellerait /token?grant_type=refresh_token avec 401 → logout
// silencieux. Le pattern generateLink+verifyOtp donne des tokens dans la table
// `auth.refresh_tokens` officielle, donc refresh natif.
//
// Email synthétique : `phone-<userId>@phone.spawt.local` — requis par GoTrue
// pour magiclink. Non exposé à l'utilisateur, jamais utilisé pour envoyer un
// email réel (magiclink est consommé immédiatement server-side).

// @ts-expect-error — résolu en Deno runtime (URL imports)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

import { isReservedStoreReviewerPhone, isReviewerLogin as isReviewerLoginShared, reviewerIdentity } from "../_shared/reviewer.ts";
import { termiiUrl } from "../_shared/termii.ts";

// @ts-expect-error — Deno global
declare const Deno: { env: { get(name: string): string | undefined }; serve: (h: (req: Request) => Promise<Response> | Response) => void };

interface VerifyPayload {
  phone_e164: string;
  otp_code: string;
}

// P8 — aligné avec migration 0009 (^\+[1-9]\d{8,14}$).
const PHONE_RE = /^\+[1-9]\d{8,14}$/;
// 6 chiffres = pin Termii live ; 8 chiffres = code mock de la phase courante.
const OTP_RE = /^\d{6,8}$/;

// #V07 (MAJ consolidée 07/2026) — code de test universel du mode mock.
// Doit rester aligné avec DEMO_CODE côté app (app/app/(onboarding)/otp.tsx).
const MOCK_OTP_CODE = "123456";

// Sécurité C1 — le mock exige un OPT-IN EXPLICITE `MOCK_TERMII=true`.
// Avant, l'absence de `TERMII_API_KEY` activait le mock automatiquement : un
// déploiement prod sans secret Termii acceptait alors le code universel
// `123456` pour N'IMPORTE QUEL téléphone = usurpation de compte. Désormais un
// prod mal configuré (ni MOCK_TERMII=true, ni TERMII_API_KEY) échoue FERMÉ
// (edge_misconfigured 500, personne ne se connecte) au lieu d'un bypass
// silencieux. Staging/CI : poser explicitement MOCK_TERMII=true.
function isMockMode(): boolean {
  return Deno.env.get("MOCK_TERMII") === "true";
}

// Reviewer config is shared with otp-send. The reviewer is pre-provisioned and pinned by UUID.
export function isReviewerLogin(phoneE164: string, otpCode: string): boolean {
  return isReviewerLoginShared(phoneE164, otpCode, Deno.env);
}

// P-11 — CORS restreint : la liste blanche est lue depuis `ALLOWED_ORIGINS`
// (CSV). Si vide, on échoue closed (deny). Reflète exactement l'origine de la
// requête (jamais `*`) pour empêcher le bypass cross-origin avec credentials.
function readAllowedOrigins(): string[] {
  const raw = Deno.env.get("ALLOWED_ORIGINS");
  if (!raw) return [];
  return raw.split(",").map((o) => o.trim()).filter((o) => o.length > 0);
}

function corsHeaders(req: Request): Record<string, string> {
  const allowed = readAllowedOrigins();
  const origin = req.headers.get("origin");
  // P-09 round 3 — fallback `allowed[0]` retourne une whitelisted origin au
  // mauvais demandeur ; on retourne toujours `"null"` pour toute origin non-
  // whitelistée. Browser bloque proprement le préflight.
  const reflect = origin && allowed.includes(origin) ? origin : "null";
  return {
    "access-control-allow-origin": reflect,
    "access-control-allow-headers": "authorization, apikey, content-type",
    "access-control-allow-methods": "POST, OPTIONS",
    "vary": "origin",
  };
}

function json(body: unknown, req: Request, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...corsHeaders(req) },
  });
}

function synthEmailForUser(userId: string): string {
  return `phone-${userId.replace(/-/g, "")}@phone.spawt.local`;
}

/**
 * Un compte auth existant correspond-il au numéro qui tente de se connecter ?
 *
 * ⚠️ GoTrue NORMALISE le téléphone à l'écriture : il retire le `+`. On envoie
 * `+2250700000101`, il stocke `2250700000101`. Une égalité stricte sur la forme
 * E.164 ne peut donc jamais correspondre — et ce lookup est le SEUL chemin pour
 * un compte déjà créé, puisque `createUser` échoue alors en `email_exists`.
 *
 * Effet mesuré sur la base réelle avant correctif : première connexion OK,
 * **toutes les suivantes en `user_provisioning_failed`**. Chaque spawter était
 * enfermé dehors dès sa deuxième visite.
 *
 * Deux critères plutôt qu'un : les chiffres seuls, et l'e-mail de substitution
 * — déterministe, et c'est lui qui déclenche le `email_exists`. Si GoTrue change
 * encore sa normalisation du téléphone, l'e-mail retrouve quand même le compte.
 */
export function matchesPhoneAccount(
  candidate: { phone?: string; email?: string },
  phoneE164: string,
  placeholderEmail: string,
): boolean {
  const digitsOf = (v?: string) => (v ?? "").replace(/[^0-9]/g, "");
  const target = digitsOf(phoneE164);
  if (target.length > 0 && digitsOf(candidate.phone) === target) return true;
  const email = (candidate.email ?? "").trim().toLowerCase();
  return email.length > 0 && email === placeholderEmail.trim().toLowerCase();
}

// ---------------------------------------------------------------------------
// Chantier 13 archétypes — héritage quiz « La Meute » (migration 0033).
// Appelle la RPC `claim_meute_heritage(p_spawter_id, p_phone)` (SECURITY
// DEFINER, idempotente, GRANT service_role) qui matche le résultat quiz par
// téléphone et retourne jsonb {claimed, archetype, pionnier_seq}.
//
// STRICTEMENT NON BLOQUANT (même philosophie que les patterns P-07 de ce
// fichier) : tout échec — fonction absente (migration pas encore appliquée),
// erreur SQL, timeout — logge un warning et retourne null. Le login N'EST
// JAMAIS cassé par l'héritage ; le client peut ignorer `meute_heritage`.
// ---------------------------------------------------------------------------
interface MinimalRpcClient {
  rpc(
    fn: string,
    args: Record<string, unknown>,
  ): Promise<{ data: unknown; error: { message?: string } | null }>;
}

export async function claimMeuteHeritage(
  admin: MinimalRpcClient,
  spawterId: string,
  phoneE164: string,
): Promise<unknown | null> {
  try {
    const { data, error } = await admin.rpc("claim_meute_heritage", {
      p_spawter_id: spawterId,
      p_phone: phoneE164,
    });
    if (error) {
      // Fonction absente (42883 avant migration 0033) ou erreur runtime :
      // warning + null — jamais de throw vers le flux de login.
      console.warn("[otp-verify] claim_meute_heritage failed (non-bloquant)", error.message);
      return null;
    }
    return data ?? null;
  } catch (err) {
    console.warn(
      "[otp-verify] claim_meute_heritage threw (non-bloquant)",
      (err as { message?: string })?.message,
    );
    return null;
  }
}

export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(req) });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { "content-type": "application/json", allow: "POST, OPTIONS", ...corsHeaders(req) },
    });
  }

  let payload: VerifyPayload;
  try {
    payload = (await req.json()) as VerifyPayload;
  } catch {
    return json({ error: "invalid_json" }, req, 400);
  }

  if (!payload?.phone_e164 || !PHONE_RE.test(payload.phone_e164)) {
    return json({ error: "invalid_phone" }, req, 400);
  }
  if (!payload?.otp_code || !OTP_RE.test(payload.otp_code)) {
    return json({ error: "invalid_otp" }, req, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRole = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !serviceRole || !anonKey) {
    return json({ error: "edge_misconfigured" }, req, 500);
  }
  const admin = createClient(supabaseUrl, serviceRole);

  const reviewer = reviewerIdentity(Deno.env);
  const isReservedDemo = isReservedStoreReviewerPhone(payload.phone_e164);
  const reviewerLogin = isReservedDemo || (reviewer !== null && reviewer.phone === payload.phone_e164);
  let reviewerUser: { id: string; email: string } | null = null;
  if (reviewerLogin) {
    const { data: reserved, error: budgetError } = await admin.rpc("reserve_store_reviewer_verify", {
      p_phone: payload.phone_e164,
    });
    if (budgetError) return json({ error: "reviewer_temporarily_unavailable" }, req, 503);
    if (reserved !== true) return json({ error: "rate_limited", retry_after_seconds: 300 }, req, 429);
    let reviewerUserId: string;
    if (isReservedDemo) {
      const { data, error } = await admin.rpc("lookup_store_reviewer", { p_code: payload.otp_code });
      if (error || data?.ready !== true) return json({ error: "reviewer_temporarily_unavailable" }, req, 503);
      if (typeof data.userId !== "string") return json({ error: "invalid_otp" }, req, 401);
      reviewerUserId = data.userId;
    } else {
      if (!reviewer || !isReviewerLogin(payload.phone_e164, payload.otp_code)) {
        return json({ error: "invalid_otp" }, req, 401);
      }
      reviewerUserId = reviewer.userId;
    }
    // Never create or look up a real account from the demo number alone.
    const { data: identity, error: identityError } = await admin.auth.admin.getUserById(reviewerUserId);
    const user = identity?.user;
    const expectedEmail = synthEmailForUser(reviewerUserId);
    if (identityError || !user || user.id !== reviewerUserId || user.email !== expectedEmail ||
        user.app_metadata?.store_reviewer !== true ||
        user.phone?.replace(/\D/g, "") !== payload.phone_e164.replace(/\D/g, "")) {
      return json({ error: "reviewer_temporarily_unavailable" }, req, 503);
    }
    // Respect the normal account-ban guard for reviewer logins as well.
    const [profile, staff] = await Promise.all([
      admin.from("spawters").select("is_banned,deletion_requested_at").eq("id", user.id).maybeSingle(),
      admin.from("spawt_staff").select("id").eq("id", user.id).maybeSingle(),
    ]);
    if (profile.error || staff.error || staff.data || profile.data?.is_banned || profile.data?.deletion_requested_at) {
      return json({ error: "reviewer_temporarily_unavailable" }, req, 503);
    }
    reviewerUser = { id: user.id, email: expectedEmail };
  }
  let pinId: string | null = null;

  // ── Le code de test est FIXE : il doit donc rester valide ────────────────
  // En mode mock, aucun SMS ne part et le code accepté est toujours le même.
  // Le consommer comme un vrai OTP n'a alors aucun sens : il n'y a pas de
  // secret à protéger d'un rejeu, et la moindre requête envoyée deux fois
  // (renvoi réseau, double soumission) enfermait la personne dehors avec un
  // « aucun code en cours » alors que sa session venait d'être ouverte.
  //
  // On garde la demande d'envoi obligatoire — donc la limitation de débit et
  // la trace dans `otp_attempts` — mais on accepte une demande déjà validée,
  // à condition qu'elle soit récente. En mode réel (Termii), rien ne change :
  // l'anti-rejeu reste strict.
  const FENETRE_REJEU_MOCK_MS = 15 * 60 * 1000;

  if (!reviewerLogin) {
    // P3 — Lookup le pin_id Termii le plus récent NON ENCORE VÉRIFIÉ pour ce phone.
    const { data: attempts } = await admin
      .from("otp_attempts")
      .select("request_id")
      .eq("phone_e164", payload.phone_e164)
      .is("verified_at", null)
      .order("sent_at", { ascending: false })
      .limit(1);

    pinId = attempts?.[0]?.request_id ?? null;

    if (!pinId && isMockMode()) {
      // Rien en attente : on repêche la dernière demande récente, même déjà
      // validée. C'est ce qui rend le code fixe réutilisable.
      const depuis = new Date(Date.now() - FENETRE_REJEU_MOCK_MS).toISOString();
      const { data: recentes } = await admin
        .from("otp_attempts")
        .select("request_id")
        .eq("phone_e164", payload.phone_e164)
        .gte("sent_at", depuis)
        .order("sent_at", { ascending: false })
        .limit(1);
      pinId = recentes?.[0]?.request_id ?? null;
    }

    if (!pinId) return json({ error: "no_pending_otp" }, req, 400);

    // Mock mode (opt-in explicite MOCK_TERMII=true, staging/CI) : skip Termii
    // API, accepte le code universel 123456. La session Supabase émise derrière
    // est RÉELLE (generateLink + verifyOtp) — seul le SMS est mocké. En prod
    // sans MOCK_TERMII=true ni TERMII_API_KEY → branche else → 500 (fail-closed).
    if (isMockMode()) {
      if (payload.otp_code !== MOCK_OTP_CODE) return json({ error: "invalid_otp" }, req, 401);
    } else {
      const termiiKey = Deno.env.get("TERMII_API_KEY");
      if (!termiiKey) return json({ error: "edge_misconfigured" }, req, 500);

      // P-08 round 3 — Timeout 10s sur le fetch Termii verify : sans ça, l'Edge
      // attend jusqu'au cap Supabase (60s) si Termii hang → user voit network
      // error tardif et la fenêtre 5min OTP peut expirer entretemps.
      const TERMII_TIMEOUT_MS = 10_000;
      try {
        const resp = await fetch(termiiUrl(Deno.env, "/api/sms/otp/verify"), {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            api_key: termiiKey,
            pin_id: pinId,
            pin: payload.otp_code,
          }),
          signal: AbortSignal.timeout(TERMII_TIMEOUT_MS),
        });
        const body = (await resp.json()) as { verified?: boolean; status?: string };
        if (!resp.ok || body.verified !== true) {
          return json({ error: "invalid_otp" }, req, 401);
        }
      } catch (err) {
        const isTimeout = (err as { name?: string }).name === "TimeoutError" || (err as { name?: string }).name === "AbortError";
        return json(
          { error: isTimeout ? "provider_timeout" : "provider_error" },
          req,
          isTimeout ? 504 : 500,
        );
      }
    }

    // P3 — Burn atomique du pin pour anti-replay.
    // P-07 — Si la suite (provisioning user / émission session) échoue, on
    // un-burn pour permettre une nouvelle tentative sans relancer le SMS.
    const { data: burned } = await admin
      .from("otp_attempts")
      .update({ verified_at: new Date().toISOString() })
      .eq("request_id", pinId)
      .is("verified_at", null)
      .select("request_id");
    // En mode mock, une demande déjà validée n'est PAS un rejeu : le code est
    // fixe et public par conception. On poursuit. En mode réel, on refuse.
    if ((!burned || burned.length === 0) && !isMockMode()) {
      return json({ error: "otp_already_used" }, req, 400);
    }
  }

  const unburn = async (): Promise<void> => {
    // Chemin reviewer : aucun pin burné, rien à restaurer.
    if (!pinId) return;
    // P-11 round 3 — Si l'un-burn échoue (Supabase transient, perm), le pinId
    // reste burned et le user est lock out sans rétroaction. On log au minimum
    // pour ne pas perdre le signal en cas d'incident.
    const { error: unburnErr } = await admin
      .from("otp_attempts")
      .update({ verified_at: null })
      .eq("request_id", pinId);
    if (unburnErr) {
      console.warn("[otp-verify] unburn failed for pinId", pinId, unburnErr.message);
    }
  };

  // ---------------------------------------------------------------------------
  // Provision le compte auth (création ou lookup) — Story 2.3a AC #3.
  // ---------------------------------------------------------------------------
  let userId: string | null = reviewerUser?.id ?? null;
  let userHasEmail = reviewerUser !== null;

  const placeholderEmail = `phone-${payload.phone_e164.replace(/[^0-9]/g, "")}@phone.spawt.local`;

  // P-09 — distinguer les erreurs createUser transitoires (rate limit, 5xx)
  // des erreurs "user existe déjà" (continue → listUsers OK). Une transient
  // → return 500 explicite + un-burn (P-07).
  if (!reviewerUser) try {
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      phone: payload.phone_e164,
      email: placeholderEmail,
      phone_confirm: true,
      email_confirm: true,
    });
    if (createErr) {
      const code = (createErr as { code?: string; status?: number }).code ?? "";
      const status = (createErr as { code?: string; status?: number }).status;
      const isDuplicate =
        code === "user_already_exists" ||
        code === "email_address_invalid" ||
        code === "phone_exists" ||
        code === "email_exists";
      // P-10 round 3 — Si l'erreur n'a ni `code` ni `status` (e.g. CrashedRPC,
      // network glitch SDK), on tombait en `else` (continue vers listUsers
      // fallback) en croyant que c'est un duplicate. On détecte ce cas via
      // l'absence des deux champs ET un message qui sent le transient.
      const msg = (createErr as { message?: string }).message ?? "";
      const looksTransient =
        /timeout|network|fetch|ECONN|temporarily/i.test(msg) ||
        (code === "" && typeof status !== "number");
      const isTransient =
        !isDuplicate &&
        (typeof status === "number" ? status >= 500 || status === 429 : looksTransient);
      if (isTransient) {
        await unburn();
        return json({ error: "provisioning_transient_error", detail: createErr.message }, req, 500);
      }
      // sinon (duplicate ou erreur non transitoire connue) → continue vers listUsers fallback.
    } else if (created.user) {
      userId = created.user.id;
      userHasEmail = Boolean(created.user.email);
    }
  } catch (err) {
    // Erreur réseau / SDK : potentiellement transitoire, on un-burn et signale.
    await unburn();
    return json({
      error: "provisioning_transient_error",
      detail: (err as { message?: string }).message,
    }, req, 500);
  }

  if (!userId) {
    // P6 — Fallback : lookup paginé (cap 1000 ; au-delà bascule SQL direct).
    //
    // ⚠️ GoTrue NORMALISE le téléphone en le stockant : il retire le `+`.
    // `+2250700000101` entre, `2250700000101` ressort. La comparaison stricte
    // qui était ici (`u.phone === payload.phone_e164`) ne pouvait donc JAMAIS
    // correspondre — et ce repli est le seul chemin pour un compte qui existe
    // déjà, puisque `createUser` échoue alors en `email_exists`.
    //
    // Conséquence mesurée sur la base réelle : première connexion OK (création),
    // **toute connexion suivante en `user_provisioning_failed`**. Autrement dit
    // chaque spawter était enfermé dehors dès sa deuxième visite. Invisible aux
    // tests : ils ne rejouaient jamais une seconde connexion du même numéro.
    //
    // On compare donc sur les chiffres seuls, et on accepte aussi l'e-mail de
    // substitution — déterministe, et c'est précisément lui qui a déclenché le
    // `email_exists`. Deux critères valent mieux qu'un : si GoTrue change encore
    // sa normalisation du téléphone, l'e-mail continue de retrouver le compte.
    const { data: users } = await admin.auth.admin.listUsers({ perPage: 1000 });
    const existing = users?.users?.find(
      (u: { phone?: string; email?: string }) =>
        matchesPhoneAccount(u, payload.phone_e164, placeholderEmail),
    );
    if (existing) {
      userId = existing.id;
      userHasEmail = Boolean(existing.email);
    }
  }

  if (!userId) {
    await unburn();
    return json({ error: "user_provisioning_failed" }, req, 500);
  }

  // S'assure que le user a un email (requis par magiclink). Si pas encore
  // (user créé pre-2.3a sans synth email), patch via updateUserById.
  // P-06 round 3 — Si l'update échoue (email collision, perm RLS, transient),
  // on continuait avec un user sans email → generateLink throwait derrière avec
  // une erreur générique. On detecte ici et un-burn explicit pour diagnostic.
  if (!userHasEmail) {
    const synth = synthEmailForUser(userId);
    const { error: updateErr } = await admin.auth.admin.updateUserById(userId, {
      email: synth,
      email_confirm: true,
    });
    if (updateErr) {
      await unburn();
      return json({
        error: "session_provisioning_failed",
        detail: `user_email_update_failed: ${updateErr.message}`,
      }, req, 500);
    }
  }

  // ---------------------------------------------------------------------------
  // Émission de session via generateLink magiclink + verifyOtp server-side.
  // ---------------------------------------------------------------------------
  const linkEmail = reviewerUser?.email ?? (userHasEmail
    ? // Récupère l'email actuel (peut être synth ou réel)
      (await admin.auth.admin.getUserById(userId)).data.user?.email
    : synthEmailForUser(userId));

  if (!linkEmail) {
    await unburn();
    return json({ error: "session_provisioning_failed" }, req, 500);
  }

  const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: linkEmail,
  });
  if (linkErr || !linkData?.properties?.hashed_token) {
    await unburn();
    return json({
      error: "session_provisioning_failed",
      detail: linkErr?.message,
    }, req, 500);
  }

  // Client anon pour verifier le magiclink server-side (obtenir une session
  // émise officiellement par GoTrue avec refresh_token enregistré en DB).
  const anonClient = createClient(supabaseUrl, anonKey);
  const { data: verifyData, error: verifyErr } = await anonClient.auth.verifyOtp({
    type: "magiclink",
    token_hash: linkData.properties.hashed_token,
  });
  if (verifyErr || !verifyData?.session) {
    await unburn();
    return json({
      error: "session_provisioning_failed",
      detail: verifyErr?.message,
    }, req, 500);
  }

  // P-08 — La session GoTrue doit pointer sur le user qu'on a provisionné. Une
  // collision email synthétique (D-B / D-16) pourrait retourner des tokens
  // pour un autre user → mismatch silencieux. On fail explicit si désaligné.
  if (verifyData.session.user?.id !== userId) {
    await unburn();
    return json({ error: "session_user_mismatch" }, req, 500);
  }

  // Chantier 13 archétypes — héritage quiz APRÈS l'émission de session
  // réussie (le login est déjà acquis à ce point). Non bloquant : null si
  // échec/absence, le client ignore alors le champ.
  const meuteHeritage = reviewerUser ? null : await claimMeuteHeritage(admin, userId, payload.phone_e164);

  return json({
    success: true,
    user_id: userId,
    access_token: verifyData.session.access_token,
    refresh_token: verifyData.session.refresh_token,
    meute_heritage: meuteHeritage,
  }, req);
}

Deno.serve(handleRequest);
