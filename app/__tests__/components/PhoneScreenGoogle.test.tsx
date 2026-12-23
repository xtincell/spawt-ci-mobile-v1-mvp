// Bêta 2 (`beta-google`) : l'écran du numéro avec Google d'abord. Module natif, serveur et compte
// simulés ; aucune connexion réelle.

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore — react-test-renderer ships JS only
import TestRenderer from "react-test-renderer";

const mockT = (key: string) => key;
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: mockT }) }));

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockRouter = { push: mockPush, replace: mockReplace };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

const mockTrack = jest.fn();
jest.mock("../../src/lib/analytics", () => ({ track: (...args: unknown[]) => mockTrack(...args) }));

jest.mock("../../src/lib/data-source", () => ({ isSupabaseConfigured: true }));

let mockFlagOn = true;
jest.mock("../../src/store/feature-flags", () => ({
  useFlag: (code: string) => code === "beta-google" && mockFlagOn,
}));

const mockDraftState = { draft: { phone_e164: "", meute_heritage: null as unknown, consent: { cgv_accepted_at: "2026-12-10T10:00:00Z", geoloc_consent_at: null } } };
const mockSetField = jest.fn();
jest.mock("../../src/store/onboarding-draft", () => {
  const getState = () => ({ setField: mockSetField, draft: mockDraftState.draft });
  const select = (selector: (s: ReturnType<typeof getState>) => unknown) => selector(getState());
  const setState = (updater: (s: typeof mockDraftState) => typeof mockDraftState) => {
    Object.assign(mockDraftState, updater(mockDraftState));
  };
  return { useOnboardingDraft: Object.assign(select, { getState, setState }) };
});

const mockRecover = jest.fn();
jest.mock("../../src/store/spawter-store", () => ({
  useSpawterStore: { getState: () => ({ recoverAuthenticatedAccount: mockRecover }) },
}));

const mockSignOut = jest.fn();
jest.mock("../../src/lib/supabase", () => ({
  supabase: { auth: { signOut: (...args: unknown[]) => mockSignOut(...args) } },
}));

let mockPossible = true;
let mockClientId: string | null = "784936275475-exemple.apps.googleusercontent.com";
const mockConnecter = jest.fn();
const mockSansNumero = jest.fn();
jest.mock("../../src/lib/google-auth", () => ({
  connexionGooglePossible: () => mockPossible,
  googleWebClientId: () => mockClientId,
  connecterAvecGoogle: (...args: unknown[]) => mockConnecter(...args),
  compteSansNumeroPossible: (...args: unknown[]) => mockSansNumero(...args),
}));

// Les boutons de la 63 : seulement leur présence (leurs dépendances natives restent hors de Jest).
jest.mock("../../src/components/auth/GoogleButton", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    GoogleButton: () => (
      <Pressable testID="auth-google-button">
        <Text>google-63</Text>
      </Pressable>
    ),
    googleSignInAvailable: () => false,
  };
});
jest.mock("../../src/components/auth/AppleButton", () => ({ AppleButton: () => null }));

import PhoneScreen from "../../app/(onboarding)/phone";

type Node = { props: Record<string, any>; children: unknown[] };
type Tree = {
  toJSON: () => unknown;
  root: {
    findByProps: (props: Record<string, unknown>) => Node;
    findAllByProps: (props: Record<string, unknown>) => Node[];
    findAll: (predicate: (node: Node) => boolean) => Node[];
  };
  unmount: () => void;
};

let tree: Tree;
function render() {
  TestRenderer.act(() => {
    tree = TestRenderer.create(<PhoneScreen />) as unknown as Tree;
  });
  return tree;
}
const has = (testID: string) => tree.root.findAllByProps({ testID }).length > 0;
const texte = (testID: string) => {
  const node = tree.root.findByProps({ testID });
  return ([] as unknown[]).concat(node.props.children).join("");
};
async function toucherGoogle() {
  await TestRenderer.act(async () => {
    await tree.root.findByProps({ testID: "phone-google" }).props.onPress();
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockFlagOn = true;
  mockPossible = true;
  mockClientId = "784936275475-exemple.apps.googleusercontent.com";
  mockDraftState.draft = { phone_e164: "", meute_heritage: null, consent: { cgv_accepted_at: "2026-12-10T10:00:00Z", geoloc_consent_at: null } };
  mockConnecter.mockResolvedValue({ kind: "connecte", owner: "compte-g" });
  mockRecover.mockResolvedValue("new");
  mockSansNumero.mockResolvedValue(true);
  mockSignOut.mockResolvedValue({ error: null });
});
afterEach(() => {
  TestRenderer.act(() => tree?.unmount());
});

describe("rendu", () => {
  it("drapeau éteint : l'écran de la 63, numéro et bouton Google d'origine", () => {
    mockFlagOn = false;
    render();
    expect(has("phone-google-first")).toBe(false);
    expect(has("phone-input")).toBe(true);
    expect(has("phone-send")).toBe(true);
    expect(has("auth-google-button")).toBe(true);
    expect(has("phone-google")).toBe(false);
  });

  it("drapeau allumé sans identifiant Google : toujours l'écran de la 63", () => {
    mockPossible = false;
    render();
    expect(has("phone-google-first")).toBe(false);
    expect(has("phone-input")).toBe(true);
    expect(has("auth-google-button")).toBe(true);
  });

  it("drapeau allumé : Google plein en premier, le numéro à contour en secours, pas de clavier", () => {
    render();
    expect(has("phone-google-first")).toBe(true);
    expect(has("phone-input")).toBe(false);
    // Le Pressable lui-même (le composant BoutonConnexion porte aussi le testID).
    const pressable = (testID: string): Node => {
      const [node] = tree.root.findAll((n) => n.props.testID === testID && typeof n.props.style === "function");
      if (!node) throw new Error(`${testID} absent`);
      return node;
    };
    const google = pressable("phone-google");
    const numero = pressable("phone-choose-number");
    expect(google.props.accessibilityLabel).toBe("auth.google");
    expect(numero.props.accessibilityLabel).toBe("betaGoogle.phone");
    const style = (node: Node) => node.props.style({ pressed: false });
    expect(style(google)).toMatchObject({ minHeight: 48, borderWidth: 0 });
    expect(style(numero)).toMatchObject({ minHeight: 48, borderWidth: 2 });
    // Ordre : Google avant le numéro.
    const ordre = tree.root.findAll((n) => n.props.testID === "phone-google" || n.props.testID === "phone-choose-number")
      .map((n) => n.props.testID).filter((id, i, all) => all.indexOf(id) === i);
    expect(ordre).toEqual(["phone-google", "phone-choose-number"]);
  });

  it("« Continuer avec ton numéro » ouvre le flux OTP de la 63, Google restant à portée", () => {
    render();
    TestRenderer.act(() => tree.root.findByProps({ testID: "phone-choose-number" }).props.onPress());
    expect(has("phone-google-first")).toBe(false);
    expect(has("phone-input")).toBe(true);
    expect(has("phone-send")).toBe(true);
    expect(has("phone-google")).toBe(true);
    // Le bouton Google d'origine (expo-auth-session) n'est plus monté.
    expect(has("auth-google-button")).toBe(false);
  });
});

describe("parcours", () => {
  it("compte retrouvé : direction l'app, comme après l'OTP", async () => {
    mockRecover.mockResolvedValue("restored");
    render();
    await toucherGoogle();
    expect(mockConnecter).toHaveBeenCalledWith("784936275475-exemple.apps.googleusercontent.com");
    expect(mockRecover).toHaveBeenCalledWith("compte-g", expect.any(AbortSignal));
    expect(mockReplace).toHaveBeenCalledWith("/(tabs)");
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockSansNumero).not.toHaveBeenCalled();
    expect(mockTrack).toHaveBeenCalledWith({ name: "auth_signed_in", properties: { method: "google" } });
  });

  it("compte neuf : le profil, après avoir vérifié que la base accepte un compte sans numéro", async () => {
    mockDraftState.draft.phone_e164 = "+2250700000009";
    render();
    await toucherGoogle();
    expect(mockSansNumero).toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith("/(onboarding)/profile");
    // Le numéro tapé plus tôt (non vérifié) ne suit pas ; le consentement reste.
    expect(mockDraftState.draft.phone_e164).toBe("");
    expect(mockDraftState.draft.consent.cgv_accepted_at).toBe("2026-12-10T10:00:00Z");
    expect(mockSetField).not.toHaveBeenCalled();
  });

  it("profil commencé sans Palais : reprise du formulaire", async () => {
    mockRecover.mockResolvedValue("resume");
    render();
    await toucherGoogle();
    expect(mockSansNumero).not.toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith("/(onboarding)/profile");
  });

  it("base pas prête (0107) : session refermée, aucun profil, le message le dit", async () => {
    mockSansNumero.mockResolvedValue(false);
    render();
    await toucherGoogle();
    expect(mockSignOut).toHaveBeenCalledWith({ scope: "local" });
    expect(mockPush).not.toHaveBeenCalled();
    expect(texte("phone-google-error")).toBe("betaGoogle.error_closed");
    expect(has("phone-google-detail")).toBe(false);
  });

  it("annuler le choix du compte : rien ne se passe", async () => {
    mockConnecter.mockResolvedValue({ kind: "annule" });
    render();
    await toucherGoogle();
    expect(mockRecover).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
    expect(has("phone-google-error")).toBe(false);
    expect(tree.root.findByProps({ testID: "phone-google" }).props.disabled).toBe(false);
  });

  it.each([
    ["services", "betaGoogle.error_services"],
    ["reseau", "betaGoogle.error_network"],
    ["fermee", "betaGoogle.error_closed"],
    ["config", "betaGoogle.error_config"],
    ["inconnue", "betaGoogle.error_unknown"],
  ])("erreur %s : son message, le numéro reste proposé", async (raison, cle) => {
    mockConnecter.mockResolvedValue({ kind: "erreur", raison, detail: "10 · DEVELOPER_ERROR: Follow troubleshooting instructions at https://example.invalid" });
    render();
    await toucherGoogle();
    expect(texte("phone-google-error")).toBe(cle);
    expect(JSON.stringify(tree.toJSON())).not.toMatch(/DEVELOPER_ERROR|troubleshooting|example\.invalid/);
    expect(has("phone-google-detail")).toBe(false);
    expect(has("phone-choose-number")).toBe(true);
    expect(mockRecover).not.toHaveBeenCalled();
  });

  it("en bêta, garde le message et le choix du numéro sans le diagnostic technique", async () => {
    const dev = __DEV__;
    try {
      Reflect.set(globalThis, "__DEV__", false);
      mockConnecter.mockResolvedValue({ kind: "erreur", raison: "config", detail: "10 · DEVELOPER_ERROR" });
      render();
      await toucherGoogle();
      expect(texte("phone-google-error")).toBe("betaGoogle.error_config");
      expect(has("phone-google-detail")).toBe(false);
      expect(has("phone-choose-number")).toBe(true);
    } finally { Reflect.set(globalThis, "__DEV__", dev); }
  });

  it("session ouverte mais compte illisible : on peut réessayer", async () => {
    mockRecover.mockRejectedValue(new Error("ACCOUNT_READ_FAILED"));
    render();
    await toucherGoogle();
    expect(texte("phone-google-error")).toBe("betaGoogle.error_account");
    expect(mockPush).not.toHaveBeenCalled();
    expect(tree.root.findByProps({ testID: "phone-google" }).props.disabled).toBe(false);
  });

  it("choisir le numéro efface l'erreur Google", async () => {
    mockConnecter.mockResolvedValue({ kind: "erreur", raison: "reseau", detail: "7 · NETWORK_ERROR" });
    render();
    await toucherGoogle();
    expect(has("phone-google-error")).toBe(true);
    TestRenderer.act(() => tree.root.findByProps({ testID: "phone-choose-number" }).props.onPress());
    expect(has("phone-google-error")).toBe(false);
  });

  it("un double toucher ne lance qu'une connexion", async () => {
    let fin: (value: unknown) => void = () => undefined;
    mockConnecter.mockReturnValue(new Promise((resolve) => { fin = resolve; }));
    render();
    const onPress = tree.root.findByProps({ testID: "phone-google" }).props.onPress;
    await TestRenderer.act(async () => {
      onPress();
      onPress();
    });
    expect(tree.root.findByProps({ testID: "phone-google" }).props.disabled).toBe(true);
    expect(tree.root.findByProps({ testID: "phone-choose-number" }).props.disabled).toBe(true);
    await TestRenderer.act(async () => {
      fin({ kind: "annule" });
    });
    expect(mockConnecter).toHaveBeenCalledTimes(1);
  });

  it("depuis le flux du numéro, Google mène au même parcours", async () => {
    mockRecover.mockResolvedValue("restored");
    render();
    TestRenderer.act(() => tree.root.findByProps({ testID: "phone-choose-number" }).props.onPress());
    await toucherGoogle();
    expect(mockReplace).toHaveBeenCalledWith("/(tabs)");
  });
});
it("les messages d’échec Google ne renvoient pas vers le canal SMS", () => {
  const fr = jest.requireActual("../../src/i18n/fr.json");
  const messages = Object.entries(fr.betaGoogle).filter(([key]) => key.startsWith("error_")).map(([,value]) => value);
  expect(messages.length).toBeGreaterThan(0);
  expect([...messages, fr.auth.error_crypto_unavailable, fr.auth.error_google_unavailable].join(" ")).not.toMatch(/SMS|numéro/i);
});

describe("demande de code SMS", () => {
  const initial = global.fetch;
  afterEach(() => { global.fetch = initial; });

  async function demander(status: number, body: unknown) {
    global.fetch = jest.fn().mockResolvedValue({
      ok: status === 200, status, json: async () => body,
    });
    mockFlagOn = false;
    render();
    TestRenderer.act(() => tree.root.findByProps({ testID: "phone-input" }).props.onChangeText("+2250700000000"));
    await TestRenderer.act(async () => { tree.root.findByProps({ testID: "phone-send" }).props.onPress(); });
  }

  it.each([
    [410, { error: "phone_login_closed" }, "auth.error_sms_closed"],
    [403, { error: "phone_signup_closed" }, "auth.error_signup_closed"],
    [403, { error: { code: "ACCOUNT_BANNED" } }, "auth.error_account_suspended"],
    [503, { detail: "interne" }, "auth.error_sms_unavailable"],
    [200, { success: true, request_id: "mock-fixture" }, "auth.error_sms_unavailable"],
    [200, {}, "auth.error_sms_unavailable"],
  ])("réponse %i (%j), aucune promesse d’envoi", async (status, body, message) => {
    await demander(status, body);
    expect(JSON.stringify(tree.toJSON())).toContain(message);
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockTrack).not.toHaveBeenCalledWith(expect.objectContaining({ name: "auth_otp_sent" }));
  });

  it.each(["envoi-confirmé", "reviewer-fixture"])("envoi confirmé %s, le chemin du numéro demeure ouvert", async (request_id) => {
    await demander(200, { success: true, request_id });
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/(onboarding)/otp", params: { phone: "+2250700000000" } });
  });
});
