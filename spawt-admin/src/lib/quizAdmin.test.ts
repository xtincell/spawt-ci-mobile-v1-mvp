import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ token: "jeton-de-session" as string | null }));
vi.mock("../utility/supabaseClient", () => ({
  supabaseClient: {
    auth: {
      getSession: async () => ({ data: { session: session.token ? { access_token: session.token } : null } }),
    },
  },
}));

const QUIZ = "https://quiz.example.test";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** `null` = variable absente au build. */
async function load(url: string | null = QUIZ) {
  vi.resetModules();
  vi.stubEnv("VITE_QUIZ_ADMIN_URL", url ?? "");
  return import("./quizAdmin");
}

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  session.token = "jeton-de-session";
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("client du back-office du quiz", () => {
  it("n’envoie que le jeton de la session en cours, sans cookie ni autre secret", async () => {
    const quiz = await load(`${QUIZ}/`);
    fetchMock.mockResolvedValue(json({ ok: true, role: "admin", name: "Awa" }));
    await expect(quiz.checkQuizAccess()).resolves.toEqual({ ok: true, role: "admin", name: "Awa" });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${QUIZ}/api/admin/staff-session`);
    expect(init.credentials).toBe("omit");
    expect(init.headers).toEqual({ authorization: "Bearer jeton-de-session" });
  });

  it("sans session, rien ne part vers le quiz", async () => {
    const quiz = await load();
    session.token = null;
    await expect(quiz.loadQuizStats()).rejects.toMatchObject({ reason: "session" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sans adresse du quiz au build, la section se déclare non configurée", async () => {
    for (const url of [null, "pas une adresse", "ftp://quiz.example.test"]) {
      const quiz = await load(url);
      expect(quiz.quizAdminUrl).toBeNull();
      await expect(quiz.checkQuizAccess()).rejects.toMatchObject({ reason: "not_configured" });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [401, { error: "unauthorized" }, "session"],
    [403, { error: "role_not_allowed" }, "forbidden"],
    [403, { error: "not_staff" }, "forbidden"],
    [429, { error: "rate_limited" }, "rate_limited"],
    [503, { error: "staff_bridge_not_configured" }, "bridge_off"],
    [503, { error: "staff_auth_unavailable" }, "unavailable"],
    [500, { error: "server_error" }, "unavailable"],
  ] as const)("traduit un refus %i %o en « %s »", async (status, body, reason) => {
    const quiz = await load();
    fetchMock.mockResolvedValue(json(body, status));
    const failure = await quiz.loadQuizStats().catch((error: unknown) => error);
    expect(quiz.quizFailure(failure)).toBe(reason);
  });

  it("une panne réseau ou une réponse d’une autre forme n’est jamais lue comme des zéros", async () => {
    const quiz = await load();
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(quiz.loadQuizStats()).rejects.toMatchObject({ reason: "unavailable" });
    fetchMock.mockResolvedValueOnce(json({ total: "beaucoup" }));
    await expect(quiz.loadQuizStats()).rejects.toMatchObject({ reason: "unavailable" });
    fetchMock.mockResolvedValueOnce(new Response("<html>", { status: 200 }));
    await expect(quiz.loadQuizLeads()).rejects.toMatchObject({ reason: "unavailable" });
  });

  it("enregistre la version d’une table par un POST JSON et relit les versions", async () => {
    const quiz = await load();
    fetchMock.mockResolvedValue(json({ versions: { braise: "a" } }));
    await expect(quiz.setQuizTableVersion("braise", "a")).resolves.toEqual({ braise: "a" });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${QUIZ}/api/admin/gallery`);
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ archetype: "braise", version: "a" }));
    expect(init.headers).toEqual({ "content-type": "application/json", authorization: "Bearer jeton-de-session" });
  });

  it("pointe les vignettes légères du quiz, pas les souches", async () => {
    const quiz = await load();
    expect(quiz.quizTableImage("oeil", "a")).toBe(`${QUIZ}/uploads/thumb/table-oeil.webp`);
    expect(quiz.quizTableImage("oeil", "b")).toBe(`${QUIZ}/uploads/thumb/table-oeil-b.webp`);
    expect(quiz.QUIZ_ARCHETYPES).toHaveLength(13);
  });
});
