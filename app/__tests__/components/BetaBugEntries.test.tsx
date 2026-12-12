// Bêta 2 (`beta-bug`) : « Signaler un bug » en un toucher depuis le bandeau du Palais et depuis les
// écrans d'erreur. Drapeau éteint : la roue des réglages seule, et le lien d'aide de la 63.

import type { ReactElement, ReactNode } from "react";
// @ts-ignore — react-test-renderer ships JS only
import TestRenderer from "react-test-renderer";

jest.mock("react-native-safe-area-context", () => {
  const RN = jest.requireActual("react-native");
  return { SafeAreaView: ({ children }: { children: ReactNode }) => jest.requireActual("react").createElement(RN.View, null, children) };
});
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
const mockPush = jest.fn();
let mockPathname = "/profile";
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }), usePathname: () => mockPathname }));
let mockFlags: Record<string, boolean> = {};
jest.mock("../../src/store/feature-flags", () => ({ useFlag: (code: string) => mockFlags[code] ?? false }));
const mockCaptureScreen = jest.fn();
jest.mock("react-native-view-shot", () => ({ captureScreen: (...args: unknown[]) => mockCaptureScreen(...args) }));
// Le Palais, réduit à son bandeau : le reste de l'écran a ses propres tests.
jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("../../src/lib/storage", () => ({ resetAll: jest.fn() }));
jest.mock("../../src/lib/offline-queue", () => ({ inspect: async () => [] }));
jest.mock("../../src/lib/storage-avatars", () => ({ compressAvatar: jest.fn(), uploadAvatar: jest.fn() }));
jest.mock("../../src/lib/data-source", () => ({ isSupabaseConfigured: false, listMyCoupsDeCoeur: async () => [] }));
jest.mock("../../src/store/progression-store", () => ({
  useProgressionStore: (selector: (state: object) => unknown) => selector({ badges: null, hydrate: jest.fn() }),
}));
jest.mock("../../src/components/primitives/BuildBadge", () => ({ BuildBadge: () => null }));
jest.mock("../../src/components/ChatBubble", () => ({ ChatBubble: () => null }));
jest.mock("../../src/components/OfflineQueueInspector", () => ({ OfflineQueueInspector: () => null }));
jest.mock("../../src/components/profile/PalaisSections", () => {
  const stub = () => null;
  return { PalaisHero: stub, PalaisStade: stub, PalaisArchetype: stub, PalaisEnvies: stub, PalaisCoeur: stub, PalaisTitres: stub };
});
jest.mock("../../src/components/profile/PalaisGout", () => ({ PalaisGoutSection: () => null, PalaisJauge: () => null }));
jest.mock("../../src/components/Masthead", () => ({ Masthead: ({ trailing }: { trailing?: ReactNode }) => trailing ?? null }));
jest.mock("../../src/lib/use-places", () => ({ usePlaces: () => ({ places: [] }) }));
const mockState = {
  spawter: { id: "spawter-1", display_name: "Awa", stade: "touriste", neighborhood: "Marcory", unique_spots: 0, quiz_archetype: null },
  palais: { spawter_id: "spawter-1", confidence_score: 0 },
  spawts: [], savedPlaceIds: new Set<string>(), collectionTitres: [], pendingMue: null,
  setDisplayedTitle: jest.fn(), clearDisplayedTitle: jest.fn(), updateAvatar: jest.fn(), reset: jest.fn(), consumePendingMue: jest.fn(),
};
jest.mock("../../src/store/spawter-store", () => ({ useSpawterStore: (selector: (state: object) => unknown) => selector(mockState) }));

import PalaisScreen from "../../app/(tabs)/profile";
import { ErrorScreen } from "../../src/components/ErrorScreen";
import { DataLoadNotice } from "../../src/components/DataLoadNotice";
import { clearPendingCapture, readPendingCapture } from "../../src/lib/bug-report";

type Node = { type: unknown; props: Record<string, unknown> };
interface Renderer { root: { findAll: (p: (n: Node) => boolean) => Node[] }; toJSON: () => unknown }

const host = (r: Renderer, id: string) => r.root.findAll((n) => n.props.testID === id && typeof n.type === "string");
const text = (r: Renderer) => JSON.stringify(r.toJSON());
async function render(element: ReactElement): Promise<Renderer> {
  let r!: Renderer;
  await TestRenderer.act(async () => { r = TestRenderer.create(element) as unknown as Renderer; });
  return r;
}
async function press(r: Renderer, id: string) {
  const node = r.root.findAll((n) => n.props.testID === id && typeof n.props.onPress === "function")[0];
  if (!node) throw new Error(`no pressable ${id}`);
  await TestRenderer.act(async () => { (node.props.onPress as () => void)(); });
}

const PLACE = "/place/0a1b2c3d-0000-4000-8000-000000000001";

beforeEach(() => {
  jest.clearAllMocks();
  mockFlags = {}; mockPathname = "/profile";
  clearPendingCapture();
  jest.spyOn(console, "warn").mockImplementation(() => {});
  mockCaptureScreen.mockResolvedValue("file:///cache/ecran.jpg");
});

describe("bandeau du Palais", () => {
  it("drapeau éteint : la roue des réglages seule", async () => {
    const r = await render(<PalaisScreen />);
    expect(host(r, "palais-settings")).toHaveLength(1);
    expect(host(r, "palais-bug")).toHaveLength(0);
  });

  it("drapeau allumé : « Signaler un bug » à côté des réglages, en un toucher, l'écran capturé", async () => {
    mockFlags = { "beta-bug": true };
    const r = await render(<PalaisScreen />);
    expect(host(r, "palais-settings")).toHaveLength(1);
    const [button] = host(r, "palais-bug");
    expect(button?.props.accessibilityLabel).toBe("betaBug.title");
    await press(r, "palais-bug");
    expect(mockCaptureScreen).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/support", params: { topic: "bug", screen: "/profile" } });
    expect(readPendingCapture("/profile")).toBe("file:///cache/ecran.jpg");
  });
});

describe("écran d'erreur plein", () => {
  it("drapeau éteint : le lien d'aide de la 63, seulement avec un contexte", async () => {
    let r = await render(<ErrorScreen title="Oups" onBack={jest.fn()} supportContext="data_load" />);
    expect(text(r)).toContain("support.error_link");
    expect(host(r, "error-screen-bug")).toHaveLength(0);
    r = await render(<ErrorScreen title="Oups" onBack={jest.fn()} />);
    expect(text(r)).not.toContain("support.error_link");
  });

  it("drapeau allumé : « Signaler un bug » sur chaque écran d'erreur, avec l'écran et le contexte", async () => {
    mockFlags = { "beta-bug": true }; mockPathname = PLACE;
    let r = await render(<ErrorScreen title="Oups" onRetry={jest.fn()} supportContext="data_load" />);
    expect(text(r)).not.toContain("support.error_link");
    await press(r, "error-screen-bug");
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: "/support", params: { topic: "bug", screen: PLACE, context: "data_load" } });
    r = await render(<ErrorScreen title="Lieu introuvable" onBack={jest.fn()} />);
    await press(r, "error-screen-bug");
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: "/support", params: { topic: "bug", screen: PLACE } });
  });
});

describe("encart d'erreur de lecture", () => {
  it("drapeau éteint : le lien d'aide de la 63", async () => {
    const r = await render(<DataLoadNotice loading={false} failed onRetry={jest.fn()} />);
    expect(text(r)).toContain("support.error_link");
    expect(host(r, "data-load-bug")).toHaveLength(0);
  });

  it("drapeau allumé : « Signaler un bug », même si l'écran ne se capture pas", async () => {
    mockFlags = { "beta-bug": true }; mockPathname = "/saved";
    mockCaptureScreen.mockRejectedValue(new Error("no native module"));
    const r = await render(<DataLoadNotice loading={false} failed onRetry={jest.fn()} />);
    expect(text(r)).not.toContain("support.error_link");
    await press(r, "data-load-bug");
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/support", params: { topic: "bug", screen: "/saved", context: "data_load" } });
    expect(readPendingCapture("/saved")).toBeNull();
  });
});
