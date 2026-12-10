// Bêta 2 (`beta-bug`) : route de l'écran sans donnée personnelle, capture prise au toucher,
// envoi de la capture après le retour, et repli quand la migration 0104 manque.

const mockUpload = jest.fn();
const mockRpc = jest.fn();
const mockFrom = jest.fn((_bucket: string) => ({ upload: mockUpload }));
jest.mock("../supabase", () => ({ supabase: { storage: { from: (bucket: string) => mockFrom(bucket) }, rpc: (...args: unknown[]) => mockRpc(...args) } }));
let mockConfigured = true;
jest.mock("../data-source", () => ({ get isSupabaseConfigured() { return mockConfigured; } }));
let mockBytes = 20;
jest.mock("../upload-body", () => ({ readUploadBody: jest.fn(async () => new ArrayBuffer(mockBytes)) }));
const mockManipulate = jest.fn();
jest.mock("expo-image-manipulator", () => ({ manipulateAsync: (...args: unknown[]) => mockManipulate(...args), SaveFormat: { JPEG: "jpeg" } }));
const mockCaptureScreen = jest.fn();
jest.mock("react-native-view-shot", () => ({ captureScreen: (...args: unknown[]) => mockCaptureScreen(...args) }));

import {
  captureBackendMissing, captureCurrentScreen, clearPendingCapture, prepareBugReport, prepareFeedbackCapture,
  readPendingCapture, screenContextFrom, screenLabel, sendFeedbackCapture,
} from "../bug-report";

const owner = "eeee0000-0000-4000-8000-0000000104a1";
const feedback = "eeee0000-0000-4000-8000-0000000104f1";
const path = `${owner}/${feedback}.jpg`;
const rpcReturns = (value: { data: unknown; error: unknown }) => mockRpc.mockReturnValue({ abortSignal: () => Promise.resolve(value) });

beforeEach(() => {
  jest.clearAllMocks();
  mockConfigured = true; mockBytes = 20;
  clearPendingCapture();
  jest.spyOn(console, "warn").mockImplementation(() => {});
  mockManipulate.mockImplementation(async (uri: string) => ({ uri: `${uri}.jpg`, width: 1080, height: 2400 }));
});

describe("route de l'écran", () => {
  it("garde les noms de route et les identifiants, masque le reste", () => {
    const place = "/place/0a1b2c3d-0000-4000-8000-000000000001";
    expect(screenContextFrom(place)).toBe(place);
    expect(screenContextFrom("/profile")).toBe("/profile");
    expect(screenContextFrom("/")).toBe("/");
    expect(screenContextFrom("/liste/Xy9-JETON_secret")).toBe("/liste/*");
    expect(screenContextFrom("/search?q=Chez Awa#top")).toBe("/search");
    expect(screenContextFrom("/a/b/c/d/e/f")).toBe("/a/b/c/d");
    for (const bad of [null, undefined, 42, "profile", ""]) expect(screenContextFrom(bad)).toBeNull();
  });

  it("nomme l'écran comme le Spawter le connaît", () => {
    expect(screenLabel("/")).toBe("accueil");
    expect(screenLabel("/profile")).toBe("palais");
    expect(screenLabel("/meute")).toBe("bande");
    expect(screenLabel("/place/0a1b2c3d-0000-4000-8000-000000000001")).toBe("fiche");
    expect(screenLabel("/saved")).toBe("envies");
    expect(screenLabel("/crew/*")).toBe("autre");
    expect(screenLabel(null)).toBe("autre");
  });
});

describe("capture prise au toucher", () => {
  it("capture l'écran et la garde pour le formulaire de ce même écran", async () => {
    mockCaptureScreen.mockResolvedValue("file:///cache/palais.jpg");
    const params = await prepareBugReport("/profile");
    expect(params).toEqual({ topic: "bug", screen: "/profile" });
    expect(mockCaptureScreen).toHaveBeenCalledWith({ format: "jpg", quality: 0.8, result: "tmpfile" });
    expect(readPendingCapture("/profile")).toBe("file:///cache/palais.jpg");
    expect(readPendingCapture("/carte")).toBeNull();
    expect(readPendingCapture("/profile", Date.now() + 11 * 60_000)).toBeNull();
    clearPendingCapture();
    expect(readPendingCapture("/profile")).toBeNull();
  });

  it("transmet le contexte d'une lecture échouée", async () => {
    mockCaptureScreen.mockResolvedValue("file:///cache/fiche.jpg");
    expect(await prepareBugReport("/place/0a1b2c3d-0000-4000-8000-000000000001", "data_load"))
      .toEqual({ topic: "bug", screen: "/place/0a1b2c3d-0000-4000-8000-000000000001", context: "data_load" });
  });

  it("ouvre le formulaire sans capture si l'écran ne se capture pas", async () => {
    mockCaptureScreen.mockRejectedValue(new Error("native module missing"));
    expect(await prepareBugReport("/profile")).toEqual({ topic: "bug", screen: "/profile" });
    expect(readPendingCapture("/profile")).toBeNull();
  });

  it("n'attend pas une capture qui traîne", async () => {
    mockCaptureScreen.mockReturnValue(new Promise(() => {}));
    await expect(captureCurrentScreen(10)).resolves.toBeNull();
  });
});

describe("préparation de l'image", () => {
  it("convertit en JPEG sans agrandir une capture d'écran", async () => {
    expect(await prepareFeedbackCapture("file:///shot.png")).toBe("file:///shot.png.jpg");
    expect(mockManipulate).toHaveBeenCalledTimes(1);
    expect(mockManipulate).toHaveBeenCalledWith("file:///shot.png", [], { compress: 0.8, format: "jpeg" });
  });

  it("réduit une grande photo à 1 440 px de large", async () => {
    mockManipulate.mockResolvedValueOnce({ uri: "file:///big.jpg", width: 4000, height: 3000 })
      .mockResolvedValueOnce({ uri: "file:///small.jpg", width: 1440, height: 1080 });
    expect(await prepareFeedbackCapture("file:///photo.heic")).toBe("file:///small.jpg");
    expect(mockManipulate).toHaveBeenLastCalledWith("file:///big.jpg", [{ resize: { width: 1440 } }], { compress: 0.8, format: "jpeg" });
  });

  it("garde l'image d'origine si la conversion échoue", async () => {
    mockManipulate.mockRejectedValueOnce(new Error("decoder"));
    expect(await prepareFeedbackCapture("file:///shot.jpg")).toBe("file:///shot.jpg");
  });
});

describe("envoi de la capture après le retour", () => {
  it("dépose la capture à son chemin immuable puis la rattache au retour", async () => {
    mockUpload.mockResolvedValue({ error: null });
    rpcReturns({ data: path, error: null });
    expect(await sendFeedbackCapture("file:///cache/palais.jpg", owner, feedback)).toBe("attached");
    expect(mockFrom).toHaveBeenCalledWith("app-feedback");
    expect(mockUpload).toHaveBeenCalledWith(path, expect.any(ArrayBuffer), { contentType: "image/jpeg", upsert: false });
    expect(mockRpc).toHaveBeenCalledWith("attach_app_feedback_capture", { p_id: feedback, p_path: path });
  });

  it("rattache après une réponse perdue : le fichier est déjà là", async () => {
    mockUpload.mockResolvedValue({ error: { statusCode: "409", message: "The resource already exists" } });
    rpcReturns({ data: path, error: null });
    expect(await sendFeedbackCapture("file:///c.jpg", owner, feedback)).toBe("attached");
  });

  it("sans la migration 0104 (seau absent), le dit sans rien rattacher", async () => {
    mockUpload.mockResolvedValue({ error: { statusCode: "404", message: "Bucket not found" } });
    expect(await sendFeedbackCapture("file:///c.jpg", owner, feedback)).toBe("unavailable");
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("sans la fonction de rattachement, le dit aussi", async () => {
    mockUpload.mockResolvedValue({ error: null });
    rpcReturns({ data: null, error: { code: "PGRST202", message: "Could not find the function public.attach_app_feedback_capture" } });
    expect(await sendFeedbackCapture("file:///c.jpg", owner, feedback)).toBe("unavailable");
  });

  it("un refus, une panne ou une image trop lourde : la capture ne part pas", async () => {
    mockUpload.mockResolvedValue({ error: { statusCode: "403", message: "new row violates row-level security policy" } });
    expect(await sendFeedbackCapture("file:///c.jpg", owner, feedback)).toBe("failed");
    mockUpload.mockRejectedValue(new Error("Network request failed"));
    expect(await sendFeedbackCapture("file:///c.jpg", owner, feedback)).toBe("failed");
    mockUpload.mockClear();
    mockBytes = 3 * 1024 * 1024 + 1;
    expect(await sendFeedbackCapture("file:///c.jpg", owner, feedback)).toBe("failed");
    expect(mockUpload).not.toHaveBeenCalled();
  });

  it("sans serveur configuré, rien ne part", async () => {
    mockConfigured = false;
    expect(await sendFeedbackCapture("file:///c.jpg", owner, feedback)).toBe("unavailable");
    expect(mockUpload).not.toHaveBeenCalled();
  });

  it("reconnaît un serveur sans la migration", () => {
    expect(captureBackendMissing({ message: "Bucket not found", statusCode: "400" })).toBe(true);
    expect(captureBackendMissing({ status: 404 })).toBe(true);
    expect(captureBackendMissing({ code: "42883" })).toBe(true);
    expect(captureBackendMissing({ code: "42501", message: "permission denied" })).toBe(false);
    expect(captureBackendMissing(null)).toBe(false);
  });
});
