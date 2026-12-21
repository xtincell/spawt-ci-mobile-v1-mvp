// Bêta 2 (`beta-bug`) : l'écran d'aide. Drapeau éteint : « Aide et retours » de la 63, inchangé.
// Drapeau allumé : « Signaler un bug » met le formulaire en premier, nomme l'écran d'où l'on vient
// et propose une capture (écran précédent ou galerie). Le retour part toujours ; la capture le suit.

import type { ReactNode } from "react";
// @ts-ignore — react-test-renderer ships JS only
import TestRenderer from "react-test-renderer";

jest.mock("react-native-safe-area-context", () => {
  const RN = jest.requireActual("react-native");
  return { SafeAreaView: ({ children }: { children: ReactNode }) => jest.requireActual("react").createElement(RN.View, null, children) };
});
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string, params?: Record<string, unknown>) => params ? `${key}|${JSON.stringify(params)}` : key }),
}));
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (effect: () => void) => require("react").useEffect(effect, [effect]),
}));
let mockUuid = 0;
jest.mock("expo-crypto", () => ({ randomUUID: () => `draft-${++mockUuid}` }));
jest.mock("../../src/store/spawter-store", () => ({
  useSpawterStore: (selector: (state: object) => unknown) => selector({ spawter: { id: "eeee0000-0000-4000-8000-0000000104a1" } }),
}));
let mockFlags: Record<string, boolean> = {};
jest.mock("../../src/store/feature-flags", () => ({ useFlag: (code: string) => mockFlags[code] ?? false }));
const mockSend = jest.fn();
jest.mock("../../src/lib/app-support", () => ({
  appDiagnostic: () => ({ version: "1.2.0-beta.2", build: "102", platform: "android" }),
  checkAppContent: jest.fn(),
  listAppFeedback: async () => [],
  sendAppFeedback: (...args: unknown[]) => mockSend(...args),
}));
const mockSendCapture = jest.fn();
jest.mock("../../src/lib/bug-report", () => ({
  ...jest.requireActual("../../src/lib/bug-report"),
  sendFeedbackCapture: (...args: unknown[]) => mockSendCapture(...args),
}));
jest.mock("react-native-view-shot", () => ({ captureScreen: async () => "file:///cache/palais.jpg" }));
// Le sélecteur du système seulement : la recette refuse toute permission large de la galerie.
const mockLaunchLibrary = jest.fn();
jest.mock("expo-image-picker", () => ({
  launchImageLibraryAsync: (...args: unknown[]) => mockLaunchLibrary(...args),
  requestMediaLibraryPermissionsAsync: () => { throw new Error("No library permission expected"); },
}));

import SupportScreen from "../../app/support";
import { Share } from "react-native";
import { checkAppContent } from "../../src/lib/app-support";
import { clearPendingCapture, prepareBugReport } from "../../src/lib/bug-report";

type Node = { type: unknown; props: Record<string, unknown> };
interface Renderer { root: { findAll: (p: (n: Node) => boolean) => Node[] }; toJSON: () => unknown; unmount: () => void }

const text = (r: Renderer) => JSON.stringify(r.toJSON());
const host = (r: Renderer, id: string) => r.root.findAll((n) => n.props.testID === id && typeof n.type === "string");
const press = async (r: Renderer, id: string) => {
  const node = r.root.findAll((n) => n.props.testID === id && typeof n.props.onPress === "function")[0];
  if (!node) throw new Error(`no pressable ${id}`);
  await TestRenderer.act(async () => { (node.props.onPress as () => void)(); });
};
const type = async (r: Renderer, value: string) => {
  const input = r.root.findAll((n) => n.props.testID === "support-message" && typeof n.props.onChangeText === "function")[0]!;
  await TestRenderer.act(async () => { (input.props.onChangeText as (v: string) => void)(value); });
};

async function render(): Promise<Renderer> {
  let r!: Renderer;
  await TestRenderer.act(async () => { r = TestRenderer.create(<SupportScreen />) as unknown as Renderer; });
  return r;
}

const FEEDBACK = "eeee0000-0000-4000-8000-0000000104f1";

beforeEach(() => {
  jest.clearAllMocks();
  mockFlags = {}; mockParams = {};
  clearPendingCapture();
  mockSend.mockImplementation(async (id: string) => id);
  mockSendCapture.mockResolvedValue("attached");
});

describe("drapeau éteint : l'écran d'aide de la 63", () => {
  it("partage les résultats visibles en bêta et laisse le format brut au développement", async () => {
    const dev = __DEV__;
    const spy = jest.spyOn(Share, "share").mockResolvedValue({ action: Share.sharedAction });
    try {
      Reflect.set(globalThis, "__DEV__", false);
      jest.mocked(checkAppContent).mockResolvedValueOnce({
        version: "1.2.0", build: "102", platform: "android", checkedAt: "2026-11-02T10:12:00Z",
        checks: [{ key: "places", ok: true, count: 3 }, { key: "menus", ok: false }],
      });
      const r = await render();
      await press(r, "support-check");
      await press(r, "support-share");
      const message = spy.mock.calls[0]?.[0].message;
      expect(message).toContain("support.checks.places · support.read_count");
      expect(message).toContain("support.checks.menus · support.unavailable");
      expect(message).not.toMatch(/"checkedAt"|"checks"|"ok"/);
      await TestRenderer.act(async () => r.unmount());
    } finally {
      spy.mockRestore();
      Reflect.set(globalThis, "__DEV__", dev);
    }
  });

  it("garde son titre, son ordre et son texte, sans capture", async () => {
    mockParams = { topic: "bug", screen: "/profile" };
    await prepareBugReport("/profile");
    const r = await render();
    const out = text(r);
    expect(out).toContain('"support.title"');
    expect(out).not.toContain("betaBug.");
    expect(host(r, "bug-capture")).toHaveLength(0);
    expect(out.indexOf("support.check_intro")).toBeLessThan(out.indexOf("support.send_title"));
    expect(out).toContain('"support.privacy"');
  });

  it("envoie le retour comme avant : ni écran, ni capture", async () => {
    mockParams = { topic: "bug", screen: "/profile" };
    const r = await render();
    await type(r, "La carte reste grise");
    await press(r, "support-send");
    expect(mockSend).toHaveBeenCalledWith(expect.any(String), "bug", "La carte reste grise", "app",
      { version: "1.2.0-beta.2", build: "102", platform: "android" });
    expect(mockSendCapture).not.toHaveBeenCalled();
    expect(host(r, "support-receipt")).toHaveLength(1);
  });
});

describe("drapeau allumé : « Signaler un bug »", () => {
  beforeEach(() => { mockFlags = { "beta-bug": true }; });

  it("met le formulaire en premier, nomme l'écran d'où l'on vient et propose ses deux captures", async () => {
    mockParams = { topic: "bug", screen: "/profile" };
    await prepareBugReport("/profile");
    const r = await render();
    const out = text(r);
    expect(out).toContain('"betaBug.title"');
    expect(out).toContain('betaBug.from_screen|{\\"screen\\":\\"betaBug.screens.palais\\"}');
    expect(out.indexOf("support-message")).toBeLessThan(out.indexOf("support.check_intro"));
    expect(out).not.toContain("support.send_title");
    expect(out).toContain('"betaBug.privacy"');
    expect(host(r, "bug-capture-previous")).toHaveLength(1);
    expect(host(r, "bug-capture-gallery")).toHaveLength(1);
  });

  it("avec la capture de l'écran précédent : le retour part, puis la capture", async () => {
    mockParams = { topic: "bug", screen: "/profile" };
    await prepareBugReport("/profile");
    mockSend.mockResolvedValue(FEEDBACK);
    const r = await render();
    await press(r, "bug-capture-previous");
    expect(host(r, "bug-capture-selected")).toHaveLength(1);
    expect(text(r)).toContain("betaBug.capture_selected_previous");
    await type(r, "Le Palais ne s'ouvre pas");
    await press(r, "support-send");
    expect(mockSend).toHaveBeenCalledWith(expect.any(String), "bug", "Le Palais ne s'ouvre pas", "app",
      expect.objectContaining({ screenContext: "/profile" }));
    expect(mockSendCapture).toHaveBeenCalledWith("file:///cache/palais.jpg", "eeee0000-0000-4000-8000-0000000104a1", FEEDBACK);
    expect(mockSend.mock.invocationCallOrder[0]).toBeLessThan(mockSendCapture.mock.invocationCallOrder[0]!);
    expect(host(r, "support-receipt")).toHaveLength(1);
    expect(host(r, "support-capture-attached")).toHaveLength(1);
    expect(host(r, "bug-capture-selected")).toHaveLength(0);
  });

  it("sans la migration 0104 : le retour est reçu et l'écran dit que la capture n'est pas partie", async () => {
    mockParams = { topic: "bug", screen: "/profile" };
    await prepareBugReport("/profile");
    mockSend.mockResolvedValue(FEEDBACK);
    mockSendCapture.mockResolvedValue("unavailable");
    const r = await render();
    await press(r, "bug-capture-previous");
    await type(r, "Le Palais ne s'ouvre pas");
    await press(r, "support-send");
    expect(host(r, "support-receipt")).toHaveLength(1);
    expect(host(r, "support-capture-unavailable")).toHaveLength(1);
    expect(text(r)).toContain("betaBug.capture_unavailable");
    expect(host(r, "support-send-error")).toHaveLength(0);
  });

  it("sans capture : seul le retour part, avec l'écran", async () => {
    mockParams = { topic: "bug", screen: "/place/0a1b2c3d-0000-4000-8000-000000000001", context: "data_load" };
    const r = await render();
    expect(host(r, "bug-capture-previous")).toHaveLength(0);
    await type(r, "La fiche ne charge pas");
    await press(r, "support-send");
    expect(mockSend).toHaveBeenCalledWith(expect.any(String), "bug", "La fiche ne charge pas", "data_load",
      expect.objectContaining({ screenContext: "/place/0a1b2c3d-0000-4000-8000-000000000001" }));
    expect(mockSendCapture).not.toHaveBeenCalled();
    expect(text(r)).not.toContain("betaBug.capture_attached");
  });

  it("une image de la galerie, par le sélecteur du système, se retire avant l'envoi", async () => {
    mockParams = { topic: "bug", screen: "/carte" };
    mockLaunchLibrary.mockResolvedValue({ canceled: false, assets: [{ uri: "file:///gallery/shot.png" }] });
    const r = await render();
    await press(r, "bug-capture-gallery");
    expect(mockLaunchLibrary).toHaveBeenCalledWith(expect.objectContaining({ mediaTypes: ["images"], allowsMultipleSelection: false }));
    expect(text(r)).toContain("betaBug.capture_selected_gallery");
    await press(r, "bug-capture-remove");
    expect(host(r, "bug-capture-selected")).toHaveLength(0);
    expect(host(r, "bug-capture-gallery")).toHaveLength(1);
  });

  it("depuis Réglages > Aide : l'écran d'aide garde son ordre, la galerie est proposée", async () => {
    const r = await render();
    const out = text(r);
    expect(out).toContain('"support.title"');
    expect(out.indexOf("support.check_intro")).toBeLessThan(out.indexOf("support.send_title"));
    expect(host(r, "bug-capture-previous")).toHaveLength(0);
    expect(host(r, "bug-capture-gallery")).toHaveLength(1);
    expect(host(r, "support-from-screen")).toHaveLength(0);
  });
});
