// Transport simulé : aucun code, compte ou SMS réel.
// @ts-ignore — types de react-test-renderer absents du dépôt
import TestRenderer from "react-test-renderer";
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockRouter = { push: mockPush, replace: mockReplace, back: mockBack };
const mockParams = { phone: "+2250700000000", mock: "1", demo: "1" };
const mockT = (key: string) => key;
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => mockParams }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: mockT }) }));
jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("../../src/lib/data-source", () => ({ isSupabaseConfigured: true }));
const mockField = jest.fn();
jest.mock("../../src/store/onboarding-draft", () => ({
  useOnboardingDraft: (selector: (state: unknown) => unknown) => selector({ setField: mockField }),
}));
const mockRecover = jest.fn();
jest.mock("../../src/store/spawter-store", () => ({
  useSpawterStore: { getState: () => ({ recoverAuthenticatedAccount: mockRecover }) },
}));
const mockSetSession = jest.fn();
const mockRefreshSession = jest.fn();
jest.mock("../../src/lib/supabase", () => ({
  supabase: { auth: {
    setSession: (...args: unknown[]) => mockSetSession(...args),
    refreshSession: (...args: unknown[]) => mockRefreshSession(...args),
  } },
}));
import OtpScreen from "../../app/(onboarding)/otp";

type Tree = { root: { findByProps: (props: Record<string, unknown>) => { props: Record<string, any> } }; toJSON: () => unknown; unmount: () => void };
let tree: Tree;
const originalFetch = global.fetch;
const mockFetch = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = mockFetch;
  mockSetSession.mockResolvedValue({ error: null });
  mockFetch.mockResolvedValue({ status: 200, ok: true, json: async () => ({
    access_token: "fixture-access", refresh_token: "fixture-refresh", user_id: "compte-a",
  }) });
  mockRecover.mockResolvedValue("restored");
  TestRenderer.act(() => { tree = TestRenderer.create(<OtpScreen />); });
});
afterEach(() => { TestRenderer.act(() => tree.unmount()); global.fetch = originalFetch; });
async function enterCode() {
  await TestRenderer.act(async () => { tree.root.findByProps({ testID: "otp-cell-0" }).props.onChangeText("123456"); });
}
it("un compte existant rejoint son Palais sans créer un nouveau profil", async () => {
  await enterCode();
  expect(mockRecover).toHaveBeenCalledWith("compte-a", expect.any(AbortSignal));
  expect(mockReplace).toHaveBeenCalledWith("/(tabs)");
  expect(mockPush).not.toHaveBeenCalled();
});
it("seule l'absence confirmée du compte ouvre la création du profil", async () => {
  mockRecover.mockResolvedValue("new");
  await enterCode();
  expect(mockRecover).toHaveBeenCalled();
  expect(mockPush).toHaveBeenCalledWith("/(onboarding)/profile");
  expect(mockReplace).not.toHaveBeenCalled();
});
it("un profil sans premier Palais reprend le formulaire existant", async () => {
  mockRecover.mockResolvedValue("resume");
  await enterCode();
  expect(mockPush).toHaveBeenCalledWith("/(onboarding)/profile");
  expect(mockReplace).not.toHaveBeenCalled();
});
it("une lecture en panne se retente avec la session ouverte, sans consommer un autre OTP", async () => {
  mockRecover.mockRejectedValueOnce(new Error("ACCOUNT_READ_FAILED"));
  await enterCode();
  expect(mockPush).not.toHaveBeenCalled();
  expect(mockReplace).not.toHaveBeenCalled();
  expect(tree.root.findByProps({ testID: "otp-resend" }).props.disabled).toBe(true);
  await TestRenderer.act(async () => { await tree.root.findByProps({ testID: "otp-recover" }).props.onPress(); });
  expect(mockFetch).toHaveBeenCalledTimes(1);
  expect(mockSetSession).toHaveBeenCalledTimes(1);
  expect(mockRecover).toHaveBeenCalledTimes(2);
  expect(mockReplace).toHaveBeenCalledWith("/(tabs)");
});
it("un compte incomplet reste distinct d'une nouvelle inscription", async () => {
  mockRecover.mockRejectedValueOnce(new Error("ACCOUNT_INCOMPLETE"));
  await enterCode();
  expect(mockPush).not.toHaveBeenCalled();
  expect(mockReplace).not.toHaveBeenCalled();
  expect(tree.root.findByProps({ testID: "otp-recover" })).toBeTruthy();
});
it("en production, une erreur de session a son message sans exposer les détails ni lancer une sonde", async () => {
  const dev = __DEV__;
  try {
    Reflect.set(globalThis, "__DEV__", false);
    mockSetSession.mockResolvedValueOnce({ error: new Error("refus-interne") });
    mockRefreshSession.mockResolvedValueOnce({ error: new Error("refus-interne") });
    await enterCode();
    const view = JSON.stringify(tree.toJSON());
    expect(view).toContain("auth.error_session_open");
    expect(view).not.toMatch(/otp-detail|refus-interne|OTP-2/);
    expect(mockRefreshSession).toHaveBeenCalledTimes(1);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  } finally { Reflect.set(globalThis, "__DEV__", dev); }
});
it("un retour tardif après fermeture de l'écran ne navigue pas", async () => {
  let resolve!: (value: string) => void;
  mockRecover.mockReturnValue(new Promise<string>((r) => { resolve = r; }));
  await enterCode();
  TestRenderer.act(() => tree.unmount());
  await TestRenderer.act(async () => { resolve("restored"); });
  expect(mockPush).not.toHaveBeenCalled();
  expect(mockReplace).not.toHaveBeenCalled();
});
it("les paramètres de lien ne dévoilent aucun code de simulation", () => {
  expect(JSON.stringify(tree.toJSON())).not.toMatch(/otp_mock_hint|otp_demo_hint|123456/);
});
it.each([
  [410, "phone_login_closed", "auth.error_sms_closed"],
  [403, "phone_signup_closed", "auth.error_signup_closed"],
  [503, "unavailable", "auth.error_sms_unavailable"],
  [401, "invalid_otp", "auth.error_invalid_otp"],
  [400, "no_pending_otp", "auth.error_otp_expired"],
  [429, "rate_limited", "auth.error_rate_limited"],
])("vérification SMS, erreur %i (%s) sans détail du serveur", async (status, error, message) => {
  mockFetch.mockResolvedValueOnce({ status, ok: false, json: async () => ({ error, detail: "interne" }) });
  await enterCode();
  const view = JSON.stringify(tree.toJSON());
  expect(view).toContain(message);
  expect(view).not.toMatch(/otp-detail|interne|OTP-[1-4]/);
  expect(mockSetSession).not.toHaveBeenCalled();
  expect(mockRecover).not.toHaveBeenCalled();
  expect(mockPush).not.toHaveBeenCalled();
  expect(mockReplace).not.toHaveBeenCalled();
});
it("un renvoi indisponible ne démarre pas le décompte", async () => {
  mockFetch.mockResolvedValueOnce({ status: 503, ok: false });
  await TestRenderer.act(async () => { await tree.root.findByProps({ testID: "otp-resend" }).props.onPress(); });
  expect(JSON.stringify(tree.toJSON())).toContain("auth.error_sms_unavailable");
  expect(tree.root.findByProps({ testID: "otp-resend" }).props.disabled).toBe(false);
});
it("un délai dépassé permet de retaper le même code sans renvoi automatique", async () => {
  mockFetch.mockImplementationOnce((_url, { signal }) => new Promise((_, reject) => {
    signal.addEventListener("abort", () => reject(Object.assign(new Error("interne"), { name: "AbortError" })));
  }));
  jest.useFakeTimers();
  try {
    await enterCode();
    await TestRenderer.act(async () => { jest.advanceTimersByTime(30_000); });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(tree.toJSON())).toContain("auth.error_network");
    await enterCode();
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockReplace).toHaveBeenCalledWith("/(tabs)");
  } finally { jest.useRealTimers(); }
});
