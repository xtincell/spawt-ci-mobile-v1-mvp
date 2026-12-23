// Connexion Google native (bêta 2) : module natif et serveur simulés. Aucun compte réel.

const mockConfigure = jest.fn();
const mockHasPlayServices = jest.fn();
const mockSignIn = jest.fn();
const mockGoogleSignOut = jest.fn();
jest.mock("@react-native-google-signin/google-signin", () => ({
  GoogleSignin: {
    configure: (...args: unknown[]) => mockConfigure(...args),
    hasPlayServices: (...args: unknown[]) => mockHasPlayServices(...args),
    signIn: (...args: unknown[]) => mockSignIn(...args),
    signOut: (...args: unknown[]) => mockGoogleSignOut(...args),
  },
  statusCodes: {
    SIGN_IN_CANCELLED: "12501",
    IN_PROGRESS: "ASYNC_OP_IN_PROGRESS",
    PLAY_SERVICES_NOT_AVAILABLE: "PLAY_SERVICES_NOT_AVAILABLE",
    SIGN_IN_REQUIRED: "4",
    NULL_PRESENTER: "NULL_PRESENTER",
  },
}));

const mockSignInWithIdToken = jest.fn();
const mockLinkIdentity = jest.fn();
const mockRpc = jest.fn();
const mockAbortSignal = jest.fn();
jest.mock("../../src/lib/supabase", () => ({
  supabase: {
    auth: {
      signInWithIdToken: (...args: unknown[]) => mockSignInWithIdToken(...args),
      linkIdentity: (...args: unknown[]) => mockLinkIdentity(...args),
    },
    rpc: (...args: unknown[]) => {
      mockRpc(...args);
      return { abortSignal: (signal: AbortSignal) => mockAbortSignal(signal) };
    },
  },
}));

let mockConfigured = true;
jest.mock("../../src/lib/data-source", () => ({
  get isSupabaseConfigured() {
    return mockConfigured;
  },
}));

let mockExtra: Record<string, unknown> | undefined = {};
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: {
    get expoConfig() {
      return { extra: mockExtra };
    },
  },
}));

import { Platform } from "react-native";
import {
  classerErreurGoogle,
  compteSansNumeroPossible,
  connecterAvecGoogle,
  connexionGooglePossible,
  googleWebClientId,
  lierGoogleAuCompte,
  lireWebClientId,
} from "../../src/lib/google-auth";

const CLIENT = "784936275475-exemple.apps.googleusercontent.com";
const erreurNative = (code: string, message = "") => Object.assign(new Error(message), { code });

beforeEach(() => {
  jest.clearAllMocks();
  mockConfigured = true;
  mockExtra = {};
  delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  mockHasPlayServices.mockResolvedValue(true);
  mockGoogleSignOut.mockResolvedValue(null);
  mockSignIn.mockResolvedValue({ type: "success", data: { idToken: "jeton-google", user: { email: "x@example.test" } } });
  mockSignInWithIdToken.mockResolvedValue({ data: { user: { id: "compte-g" }, session: { user: { id: "compte-g" } } }, error: null });
  mockLinkIdentity.mockResolvedValue({ data: { user: { id: "compte-numero" }, session: null }, error: null });
  mockAbortSignal.mockResolvedValue({ data: true, error: null });
});

describe("identifiant client web", () => {
  it("le manifeste l'emporte, même vide ; la variable de build ne sert qu'à défaut", () => {
    expect(lireWebClientId({ googleWebClientId: CLIENT }, "autre.apps.googleusercontent.com")).toBe(CLIENT);
    expect(lireWebClientId({ googleWebClientId: "" }, CLIENT)).toBeNull();
    expect(lireWebClientId({}, `  ${CLIENT}  `)).toBe(CLIENT);
    expect(lireWebClientId(undefined, undefined)).toBeNull();
  });

  it("refuse ce qui n'a pas la forme d'un identifiant Google", () => {
    expect(lireWebClientId({ googleWebClientId: "REMPLACER" }, undefined)).toBeNull();
    expect(lireWebClientId({ googleWebClientId: ".apps.googleusercontent.com" }, undefined)).toBeNull();
    expect(lireWebClientId({ googleWebClientId: 42 }, CLIENT)).toBe(CLIENT);
  });

  it("lit le manifeste de l'app, puis EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID", () => {
    expect(googleWebClientId()).toBeNull();
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = CLIENT;
    expect(googleWebClientId()).toBe(CLIENT);
    mockExtra = { googleWebClientId: "" };
    expect(googleWebClientId()).toBeNull();
  });
});

describe("Google s'affiche-t-il ?", () => {
  const os = Platform.OS;
  afterEach(() => {
    Object.defineProperty(Platform, "OS", { value: os, configurable: true });
  });
  const sur = (value: string) => Object.defineProperty(Platform, "OS", { value, configurable: true });

  it("sur Android, avec un serveur et un identifiant", () => {
    sur("android");
    mockExtra = { googleWebClientId: CLIENT };
    expect(connexionGooglePossible()).toBe(true);
  });

  it("jamais sans identifiant, en mode démo, ni hors Android", () => {
    sur("android");
    expect(connexionGooglePossible()).toBe(false);
    mockExtra = { googleWebClientId: CLIENT };
    mockConfigured = false;
    expect(connexionGooglePossible()).toBe(false);
    mockConfigured = true;
    sur("ios");
    expect(connexionGooglePossible()).toBe(false);
    sur("web");
    expect(connexionGooglePossible()).toBe(false);
  });
});

describe("classement des erreurs", () => {
  it.each([
    ["services Google absents", erreurNative("PLAY_SERVICES_NOT_AVAILABLE"), "services"],
    ["Android : code 7", erreurNative("7", "NETWORK_ERROR"), "reseau"],
    ["GoTrue injoignable", Object.assign(new Error("Failed to fetch"), { name: "AuthRetryableFetchError", status: 0 }), "reseau"],
    ["service indisponible", Object.assign(new Error("Service unavailable"), { name: "AuthRetryableFetchError", status: 503 }), "fermee"],
    ["fetch coupé", new TypeError("Network request failed"), "reseau"],
    ["fournisseur éteint", Object.assign(new Error('Provider (issuer "https://accounts.google.com") is not enabled'), { code: "provider_disabled", status: 400 }), "fermee"],
    ["inscriptions fermées", Object.assign(new Error("Signups not allowed for this instance"), { code: "signup_disabled", status: 422 }), "fermee"],
    ["Android : DEVELOPER_ERROR", erreurNative("10", "DEVELOPER_ERROR: Follow troubleshooting instructions"), "config"],
    ["Android : 12500", erreurNative("12500", "A non-recoverable sign in failure occurred"), "config"],
    ["audience refusée", Object.assign(new Error("Unacceptable audience in id_token: [abc]"), { status: 400 }), "config"],
    ["autre erreur", new Error("tout autre chose"), "inconnue"],
    ["valeur nue", "chaîne nue", "inconnue"],
  ])("%s", (_cas, erreur, raison) => {
    expect(classerErreurGoogle(erreur)).toBe(raison);
  });
});

describe("connecterAvecGoogle", () => {
  it("échange le jeton Google contre une session SPAWT, sans nonce", async () => {
    await expect(connecterAvecGoogle(CLIENT)).resolves.toEqual({ kind: "connecte", owner: "compte-g" });
    expect(mockConfigure).toHaveBeenCalledWith({ webClientId: CLIENT });
    expect(mockHasPlayServices).toHaveBeenCalledWith({ showPlayServicesUpdateDialog: true });
    expect(mockSignInWithIdToken).toHaveBeenCalledWith({ provider: "google", token: "jeton-google" });
    // La session Google du téléphone est refermée : la prochaine fois, le choix du compte revient.
    expect(mockGoogleSignOut).toHaveBeenCalled();
  });

  it("annuler le choix du compte ne fait rien, qu'il réponde ou qu'il lève", async () => {
    mockSignIn.mockResolvedValueOnce({ type: "cancelled", data: null });
    await expect(connecterAvecGoogle(CLIENT)).resolves.toEqual({ kind: "annule" });
    mockSignIn.mockRejectedValueOnce(erreurNative("12501"));
    await expect(connecterAvecGoogle(CLIENT)).resolves.toEqual({ kind: "annule" });
    mockSignIn.mockRejectedValueOnce(erreurNative("ASYNC_OP_IN_PROGRESS"));
    await expect(connecterAvecGoogle(CLIENT)).resolves.toEqual({ kind: "annule" });
    expect(mockSignInWithIdToken).not.toHaveBeenCalled();
  });

  it("services Google absents : rien n'est envoyé au serveur", async () => {
    mockHasPlayServices.mockRejectedValueOnce(erreurNative("PLAY_SERVICES_NOT_AVAILABLE", "Play services not available"));
    await expect(connecterAvecGoogle(CLIENT)).resolves.toMatchObject({ kind: "erreur", raison: "services" });
    expect(mockSignIn).not.toHaveBeenCalled();
    expect(mockSignInWithIdToken).not.toHaveBeenCalled();
  });

  it("réseau coupé vers Google ou vers SPAWT", async () => {
    mockSignIn.mockRejectedValueOnce(erreurNative("7", "NETWORK_ERROR"));
    await expect(connecterAvecGoogle(CLIENT)).resolves.toMatchObject({ kind: "erreur", raison: "reseau", detail: "7 · NETWORK_ERROR" });
    mockSignInWithIdToken.mockResolvedValueOnce({ data: { user: null, session: null }, error: Object.assign(new Error("Failed to fetch"), { name: "AuthRetryableFetchError" }) });
    await expect(connecterAvecGoogle(CLIENT)).resolves.toMatchObject({ kind: "erreur", raison: "reseau" });
  });

  it("empreinte ou client qui ne correspond pas, jeton absent : config", async () => {
    mockSignIn.mockRejectedValueOnce(erreurNative("10", "DEVELOPER_ERROR"));
    await expect(connecterAvecGoogle(CLIENT)).resolves.toMatchObject({ kind: "erreur", raison: "config" });
    mockSignIn.mockResolvedValueOnce({ type: "success", data: { idToken: null } });
    await expect(connecterAvecGoogle(CLIENT)).resolves.toEqual({ kind: "erreur", raison: "config", detail: "SANS_JETON" });
  });

  it("Google éteint côté serveur : fermee", async () => {
    mockSignInWithIdToken.mockResolvedValueOnce({ data: { user: null, session: null }, error: Object.assign(new Error("Provider is not enabled"), { code: "provider_disabled" }) });
    await expect(connecterAvecGoogle(CLIENT)).resolves.toMatchObject({ kind: "erreur", raison: "fermee" });
  });

  it("un jeton Google vide n’est jamais consommé par le serveur", async () => {
    mockSignIn.mockResolvedValueOnce({ type: "success", data: { idToken: "  " } });
    await expect(connecterAvecGoogle(CLIENT)).resolves.toMatchObject({ kind: "erreur", raison: "config" });
    expect(mockSignInWithIdToken).not.toHaveBeenCalled();
  });

  it.each([
    [{ code: "bad_jwt", status: 400, message: "jeton refusé" }, "config"],
    [{ code: "invalid_credentials", status: 400, message: "Invalid ID token" }, "config"],
    [{ status: 503, name: "AuthRetryableFetchError", message: "indisponible" }, "fermee"],
  ])("refus du serveur sans divulgation du jeton (%j)", async (error, raison) => {
    mockSignInWithIdToken.mockResolvedValueOnce({ data: null, error: { ...error, message: error.message + " jeton-confidentiel" } });
    const issue = await connecterAvecGoogle(CLIENT);
    expect(issue).toMatchObject({ kind: "erreur", raison });
    expect(JSON.stringify(issue)).not.toContain("jeton-confidentiel");
    expect(mockSignInWithIdToken).toHaveBeenCalledTimes(1);
  });

  it("une session et une identité incohérentes n’ouvrent pas le compte", async () => {
    mockSignInWithIdToken.mockResolvedValueOnce({ data: { user: { id: "a" }, session: { user: { id: "b" } } }, error: null });
    await expect(connecterAvecGoogle(CLIENT)).resolves.toMatchObject({ kind: "erreur", detail: "SANS_SESSION" });
  });

  it("un utilisateur sans session Google n’ouvre aucun compte", async () => {
    mockSignInWithIdToken.mockResolvedValueOnce({ data: { user: { id: "compte-g" }, session: null }, error: null });
    await expect(connecterAvecGoogle(CLIENT)).resolves.toMatchObject({ kind: "erreur", detail: "SANS_SESSION" });
  });

  it("un échange qui lève ne fait jamais tomber l'écran", async () => {
    mockSignInWithIdToken.mockRejectedValueOnce(new Error("boum"));
    await expect(connecterAvecGoogle(CLIENT)).resolves.toMatchObject({ kind: "erreur", raison: "inconnue", detail: "ECHANGE_REFUSE" });
    mockSignInWithIdToken.mockResolvedValueOnce({ data: { user: null, session: null }, error: null });
    await expect(connecterAvecGoogle(CLIENT)).resolves.toEqual({ kind: "erreur", raison: "inconnue", detail: "SANS_SESSION" });
  });
});

describe("compteSansNumeroPossible", () => {
  it("vrai seulement si la base le dit", async () => {
    await expect(compteSansNumeroPossible()).resolves.toBe(true);
    expect(mockRpc).toHaveBeenCalledWith("spawter_phone_optional");
    mockAbortSignal.mockResolvedValueOnce({ data: false, error: null });
    await expect(compteSansNumeroPossible()).resolves.toBe(false);
  });

  it("fonction absente (0107 pas appliquée), erreur ou panne : non", async () => {
    mockAbortSignal.mockResolvedValueOnce({ data: null, error: { code: "PGRST202", message: "Could not find the function" } });
    await expect(compteSansNumeroPossible()).resolves.toBe(false);
    mockAbortSignal.mockRejectedValueOnce(new Error("réseau"));
    await expect(compteSansNumeroPossible()).resolves.toBe(false);
  });
});

describe("lierGoogleAuCompte (proposition)", () => {
  it("attache Google au compte ouvert, avec le même jeton", async () => {
    await expect(lierGoogleAuCompte(CLIENT)).resolves.toEqual({ kind: "connecte", owner: "compte-numero" });
    expect(mockLinkIdentity).toHaveBeenCalledWith({ provider: "google", token: "jeton-google" });
    expect(mockSignInWithIdToken).not.toHaveBeenCalled();
  });

  it("liaison manuelle éteinte côté serveur : l'erreur remonte", async () => {
    mockLinkIdentity.mockResolvedValueOnce({ data: { user: null, session: null }, error: Object.assign(new Error("Manual linking is disabled"), { code: "manual_linking_disabled" }) });
    await expect(lierGoogleAuCompte(CLIENT)).resolves.toMatchObject({ kind: "erreur", raison: "inconnue" });
  });
});
