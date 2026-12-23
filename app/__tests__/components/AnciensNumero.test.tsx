// Parcours de connexion par numéro uniquement. Transport et identités simulés.
import TestRenderer, { type ReactTestRenderer } from "react-test-renderer";
import { Keyboard } from "react-native";

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockRouter = { push: mockPush, replace: mockReplace, back: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => mockParams }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("../../src/lib/data-source", () => ({ isSupabaseConfigured: true, isDemoMode: false }));
jest.mock("../../src/lib/backend-identity", () => ({
  backendUrl: { valeur: "https://fixture.invalid" }, backendAnonKey: { valeur: "fixture" },
}));
jest.mock("../../src/store/onboarding-draft", () => ({
  useOnboardingDraft: Object.assign(
    (select: (state: unknown) => unknown) => select({ setField: jest.fn() }), { setState: jest.fn() },
  ),
}));
const mockRecover = jest.fn();
jest.mock("../../src/store/spawter-store", () => ({
  useSpawterStore: { getState: () => ({ recoverAuthenticatedAccount: mockRecover }) },
}));
jest.mock("../../src/lib/supabase", () => ({
  supabase: { auth: { setSession: async () => ({ error: null }) } },
}));

import AnciensScreen from "../../app/(onboarding)/anciens";
import OtpScreen from "../../app/(onboarding)/otp";
import { ChampNumero } from "../../src/components/onboarding/ChampNumero";
import { numeroPourConnexion, saisirNumeroConnexion, type NumeroConnexion } from "../../src/lib/numero-connexion";

const normalise = (pays: NumeroConnexion["pays"], valeur: string) =>
  numeroPourConnexion(saisirNumeroConnexion(pays, valeur));

describe("numéro d’un compte existant", () => {
  it("conserve le zéro ivoirien et ne double pas un indicatif déjà présent", () => {
    for (const saisie of ["+225 07 00 00 00 42", "2250700000042", "07 00 00 00 42"]) {
      expect(saisirNumeroConnexion("CI", saisie)).toEqual({ pays: "CI", saisie: "07 00 00 00 42" });
      expect(normalise("CI", saisie)).toBe("+2250700000042");
    }
    expect(normalise("CM", "+237 677 123 456")).toBe("+237677123456");
    expect(normalise("autre", "+2250700000042")).toBe("+2250700000042");
    expect(normalise("CI", "+33 6 12 34 56 78")).toBe("+33612345678");
  });
  it.each(["+225700000042", "+2250000000000", "+22507000000421", "+2252250700000042",
    "+0102030405", "++12025550123", "+12345678", "+1234567890123456", "+1202A5550123"])(
    "refuse le numéro invalide %s, même en mode international", (valeur) => {
      expect(normalise("CI", valeur)).toBeNull();
      expect(normalise("autre", valeur)).toBeNull();
    },
  );
  it("saisie chiffre par chiffre avec ou sans touche +", () => {
    for (const prefixe of ["", "+"]) {
      let numero: NumeroConnexion = { pays: prefixe ? "CI" : "autre", saisie: "" };
      for (const c of prefixe + "12025550123") numero = saisirNumeroConnexion(numero.pays, numero.saisie + c);
      expect(numeroPourConnexion(numero)).toBe("+12025550123");
    }
  });
});

describe("du sélecteur au code à six chiffres", () => {
  const originalFetch = global.fetch;
  const transport = jest.fn();
  let tree: ReactTestRenderer;
  const input = () => tree.root.findByProps({ testID: "anciens-saisie", autoComplete: "tel" });
  const press = (props: Record<string, unknown>) => tree.root.findByProps(props).props.onPress();
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
    global.fetch = transport;
    mockRecover.mockResolvedValue("restored");
    TestRenderer.act(() => { tree = TestRenderer.create(<AnciensScreen />); });
  });
  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
    TestRenderer.act(() => tree.unmount());
  });

  it("propose l’option dans la liste, puis accepte les chiffres seuls sur le clavier téléphone", () => {
    jest.spyOn(global, "requestAnimationFrame").mockImplementation((cb) => { cb(0); return 0; });
    const dismiss = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => undefined);
    TestRenderer.act(() => { press({ accessibilityLabel: "onboardingV2.numero_pays" }); });
    expect(dismiss).toHaveBeenCalled();
    const option = tree.root.findByProps({ testID: "anciens-autre-indicatif" });
    expect(option.props.accessibilityLabel).toBe("onboardingV2.numero_autre");
    expect(option.props.accessibilityRole).toBe("radio");
    TestRenderer.act(() => { option.props.onPress(); });
    expect(input().props.keyboardType).toBe("phone-pad");
    TestRenderer.act(() => { input().props.onChangeText("12025550123"); });
    expect(input().props.value).toBe("+12025550123");
  });

  it("un collage international transmet le même E.164 à l’envoi et à la vérification", async () => {
    transport.mockResolvedValueOnce({ status: 200, ok: true, json: async () => ({ success: true, request_id: "reviewer-fixture" }) });
    transport.mockResolvedValueOnce({ status: 200, ok: true, json: async () => ({
      user_id: "fixture-owner", access_token: "fixture-access", refresh_token: "fixture-refresh",
    }) });
    TestRenderer.act(() => { input().props.onChangeText("+1 (202) 555-0123"); });
    await TestRenderer.act(async () => { press({ testID: "anciens-recevoir" }); });
    expect(JSON.parse(transport.mock.calls[0][1].body)).toEqual({ phone_e164: "+12025550123" });
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/(onboarding)/otp", params: { phone: "+12025550123", anciens: "1" },
    });
    mockParams = mockPush.mock.calls[0][0].params;
    TestRenderer.act(() => { tree.update(<OtpScreen />); });
    for (let i = 0; i < 6; i++) {
      expect(transport).toHaveBeenCalledTimes(1);
      const cell = tree.root.findByProps({ testID: "otp-cell-" + i });
      await TestRenderer.act(async () => { cell.props.onChangeText("314159"[i]); });
    }
    expect(transport).toHaveBeenCalledTimes(2);
    expect(transport.mock.calls[1][0]).toMatch(/otp-verify$/);
    expect(JSON.parse(transport.mock.calls[1][1].body)).toEqual({ phone_e164: "+12025550123", otp_code: "314159" });
    expect(mockReplace).toHaveBeenCalledWith("/(tabs)");
  });

  it("ne propose pas de nouveau choix sur le champ du profil", () => {
    TestRenderer.act(() => {
      tree.update(<ChampNumero pays="CI" onPays={jest.fn()} saisie="" onSaisie={jest.fn()} libelle="Profil" />);
    });
    TestRenderer.act(() => { press({ accessibilityLabel: "onboardingV2.numero_pays" }); });
    expect(tree.root.findAllByProps({ testID: "anciens-autre-indicatif" })).toHaveLength(0);
  });
});
