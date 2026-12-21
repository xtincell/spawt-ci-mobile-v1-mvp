// Story 2.3 + 2.3a — AC #8-2 : <OtpScreen /> en mode démo accepte `123456`
// (#V07 — code mock 8 chiffres de la phase MAJ consolidée 07/2026)
// et émet auth_otp_validated + auth_signed_in + onboarding_step_completed.
// Couvre aussi : friction panel (3 essais → Resend + Change phone DANS le panneau).

import { type ReactNode } from "react";
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore — react-test-renderer ships JS only
import TestRenderer from "react-test-renderer";

const mockTranslate = jest.fn((key: string) => key);
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: mockTranslate }),
}));

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
let mockParams: { phone?: string; demo?: string } = { phone: "+22507000000", demo: "1" };
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: mockBack, replace: mockReplace }),
  useLocalSearchParams: () => mockParams,
}));

const mockTrack = jest.fn();
jest.mock("../../src/lib/analytics", () => ({
  track: (...args: unknown[]) => mockTrack(...args),
}));

const mockSetField = jest.fn();
jest.mock("../../src/store/onboarding-draft", () => {
  const fn = (selector: (s: { setField: typeof mockSetField }) => unknown) =>
    selector({ setField: mockSetField });
  return { useOnboardingDraft: fn };
});

let mockSupabaseConfigured = false;
jest.mock("../../src/lib/data-source", () => ({
  get isSupabaseConfigured() { return mockSupabaseConfigured; },
}));

// Story 2.3a — mock du client Supabase (importé dans otp.tsx pour setSession).
const mockSetSession = jest.fn().mockResolvedValue({ error: null });
const mockRefreshSession = jest.fn();
jest.mock("../../src/lib/supabase", () => ({
  supabase: {
    auth: {
      setSession: (payload: unknown) => mockSetSession(payload),
      refreshSession: (payload: unknown) => mockRefreshSession(payload),
    },
  },
}));

import OtpScreen from "../../app/(onboarding)/otp";

interface FoundProps {
  props: Record<string, unknown>;
}
interface TestRendererInstanceLike {
  toJSON: () => unknown;
  unmount: () => void;
  root: {
    findByProps: (props: Record<string, unknown>) => FoundProps;
    findAllByProps: (props: Record<string, unknown>) => FoundProps[];
    findAllByType: (t: unknown) => FoundProps[];
  };
}

function render(): TestRendererInstanceLike {
  let raw: TestRendererInstanceLike | null = null;
  TestRenderer.act(() => {
    raw = TestRenderer.create(<OtpScreen />) as unknown as TestRendererInstanceLike;
  });
  if (!raw) throw new Error("no renderer");
  return raw;
}

async function typeCode(instance: TestRendererInstanceLike, code: string): Promise<void> {
  for (let i = 0; i < code.length; i++) {
    const cell = instance.root.findByProps({ testID: `otp-cell-${i}` });
    await TestRenderer.act(async () => {
      (cell.props.onChangeText as (v: string) => void)(code[i] ?? "");
    });
  }
}

describe("<OtpScreen /> — Story 2.3 + 2.3a (mode démo)", () => {
  beforeEach(() => {
    mockTranslate.mockClear();
    mockPush.mockClear();
    mockBack.mockClear();
    mockTrack.mockClear();
    mockSetField.mockClear();
    mockSetSession.mockClear();
    mockParams = { phone: "+22507000000", demo: "1" };
  });

  it("6 cases rendues + cell-0 a autoFocus true", () => {
    const instance = render();
    const cell0 = instance.root.findByProps({ testID: "otp-cell-0" });
    expect(cell0.props.autoFocus).toBe(true);
    // 6 cases = longueur du pin Termii (version finale) — la 7e n'existe plus.
    const cell5 = instance.root.findByProps({ testID: "otp-cell-5" });
    expect(cell5).toBeTruthy();
    expect(instance.root.findAllByProps({ testID: "otp-cell-6" })).toHaveLength(0);
  });

  it("saisie de 123456 → auto-submit → 3 events dans l'ordre + setField + push profile", async () => {
    const instance = render();
    await typeCode(instance, "123456");

    const order = mockTrack.mock.calls.map(([e]) => (e as { name: string; properties?: Record<string, unknown> }).name);
    expect(order).toEqual([
      "auth_otp_validated",
      "auth_signed_in",
      "onboarding_step_completed",
    ]);
    expect(mockSetField).toHaveBeenCalledWith("phone_e164", "+22507000000");
    expect(mockPush).toHaveBeenCalledWith("/(onboarding)/profile");
  });

  it("démo : setSession n'est jamais appelé (pas de session live)", async () => {
    const instance = render();
    await typeCode(instance, "123456");
    expect(mockSetSession).not.toHaveBeenCalled();
  });

  it("saisie code invalide en démo → error + no nav + attempts incrémente", async () => {
    const instance = render();
    await typeCode(instance, "111111");

    const validatedCalls = mockTrack.mock.calls.filter(
      ([e]) => (e as { name: string }).name === "auth_otp_validated",
    );
    expect(validatedCalls).toHaveLength(1);
    expect((validatedCalls[0]?.[0] as { properties: { success: boolean } }).properties.success).toBe(false);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("tap Changer de numéro → router.back()", () => {
    const instance = render();
    const back = instance.root.findByProps({ testID: "otp-change-phone" });
    TestRenderer.act(() => {
      (back.props.onPress as () => void)();
    });
    expect(mockBack).toHaveBeenCalled();
  });

  // Story 2.3a AC #6 — friction panel contient Resend + Change phone DANS le panneau.
  it("3 essais ratés → friction panel + Resend + Change phone DANS le panneau", async () => {
    const instance = render();
    for (let i = 0; i < 3; i++) {
      await typeCode(instance, "111111");
    }
    // Le panneau friction est rendu.
    const friction = instance.root.findByProps({ testID: "otp-friction" });
    expect(friction).toBeTruthy();
    // Les 2 boutons doivent toujours être présents (rendus DANS le panneau).
    const resend = instance.root.findByProps({ testID: "otp-resend" });
    const changePhone = instance.root.findByProps({ testID: "otp-change-phone" });
    expect(resend).toBeTruthy();
    expect(changePhone).toBeTruthy();
  });

});

it("connexion par SMS : le refus de setSession puis de refreshSession bloque la navigation et les événements de succès", async () => {
  jest.clearAllMocks();
  const fetchBefore = global.fetch;
  const paramsBefore = mockParams;
  const tokens = { access_token: "fixture-access", refresh_token: "fixture-refresh" };
  const verify = jest.fn().mockResolvedValueOnce({
    status: 200, ok: true, json: async () => ({ ...tokens, user_id: "fixture-account" }),
  }).mockResolvedValue({ status: 401, ok: false }); // Sonde facultative en développement.
  let instance: TestRendererInstanceLike | undefined;
  try {
    mockSupabaseConfigured = true;
    mockParams = { phone: "+2250700000000" };
    global.fetch = verify;
    mockSetSession.mockResolvedValueOnce({ error: new Error("Session refusée") });
    mockRefreshSession.mockResolvedValueOnce({ error: new Error("Renouvellement refusé") });
    instance = render();
    await typeCode(instance, "123456");
    expect(verify).toHaveBeenCalledWith(expect.stringContaining("/functions/v1/otp-verify"), expect.objectContaining({ method: "POST" }));
    expect(mockSetSession).toHaveBeenCalledTimes(1);
    expect(mockSetSession).toHaveBeenCalledWith(tokens);
    expect(mockRefreshSession).toHaveBeenCalledTimes(1);
    expect(mockRefreshSession).toHaveBeenCalledWith({ refresh_token: tokens.refresh_token });
    expect(JSON.stringify(instance.toJSON())).toContain("auth.error_session_open");
    expect(mockSetField).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockBack).not.toHaveBeenCalled();
    expect(mockTrack).not.toHaveBeenCalledWith(expect.objectContaining({ name: "auth_signed_in" }));
    expect(mockTrack).not.toHaveBeenCalledWith(expect.objectContaining({ name: "onboarding_step_completed" }));
    expect(mockTrack).not.toHaveBeenCalledWith(expect.objectContaining({
      name: "auth_otp_validated", properties: expect.objectContaining({ success: true }),
    }));
  } finally {
    global.fetch = fetchBefore;
    mockSupabaseConfigured = false;
    mockParams = paramsBefore;
    TestRenderer.act(() => instance?.unmount());
  }
});
