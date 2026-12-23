// @ts-ignore — react-test-renderer ships JS only
import TestRenderer from "react-test-renderer";
import { Platform, Share, Text } from "react-native";

const mockNative = {
  id: "com.upgraders.spawt",
  version: "" as string | null,
  code: "" as string | null,
  channel: "" as string | null,
};
jest.mock("expo-application", () => ({
  get applicationId() { return mockNative.id; },
  get nativeApplicationVersion() { return mockNative.version; },
  get nativeBuildVersion() { return mockNative.code; },
}));
jest.mock("expo-updates", () => ({
  get channel() { return mockNative.channel; },
}));
jest.mock("react-i18next", () => {
  const i18n = jest.requireActual("i18next").createInstance();
  void i18n.init({
    lng: "fr",
    resources: { fr: { translation: jest.requireActual("../../../i18n/fr.json") } },
  });
  return { useTranslation: () => ({ t: i18n.t.bind(i18n) }) };
});

import { BuildBadge } from "../BuildBadge";

interface Renderer {
  root: {
    findByProps: (props: Record<string, unknown>) => { props: { onPress: () => void; accessibilityLabel: string } };
    findAllByType: (type: unknown) => Array<{ props: { children: unknown } }>;
  };
  unmount: () => void;
}

let tree: Renderer;
const originalOS = Platform.OS;
function render() {
  TestRenderer.act(() => { tree = TestRenderer.create(<BuildBadge />) as unknown as Renderer; });
  const label = tree.root.findByProps({ accessibilityRole: "button" }).props.accessibilityLabel;
  const texts = tree.root.findAllByType(Text).map(node => node.props.children);
  expect(texts).toEqual(["À propos", label]);
  return label;
}

beforeEach(() => {
  Object.assign(Platform, { OS: "android" });
  Object.assign(mockNative, { id: "com.upgraders.spawt", version: "1.2.0", code: "64", channel: "production" });
});
afterEach(() => {
  TestRenderer.act(() => tree?.unmount());
  Object.assign(Platform, { OS: originalOS });
  jest.restoreAllMocks();
});

describe("Version installée dans À propos", () => {
  it.each([
    ["production", "1.2.0", "64", "SPAWT 1.2.0 · Android n° 64\nVersion publique · Correctif 3"],
    ["beta", "1.2.0-beta.6", "106", "SPAWT 1.2.0-beta.6 · Android n° 106\nBêta fermée · Réservée aux testeurs · Correctif 4"],
  ])("affiche et partage le même descriptif en %s", async (channel, version, code, expected) => {
    Object.assign(mockNative, { channel, version, code });
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" });
    expect(render()).toBe(expected);
    await TestRenderer.act(async () => { tree.root.findByProps({ accessibilityRole: "button" }).props.onPress(); });
    expect(share).toHaveBeenCalledWith({ message: expected });
  });

  it.each([
    ["une version plus ancienne", { version: "1.2.0-beta.5", code: "105", channel: "beta" }],
    ["un autre numéro", { code: "65" }],
    ["un autre nom de version", { version: "1.2.1" }],
    ["un aperçu", { channel: "preview" }],
    ["un canal absent", { channel: null }],
    ["un canal inversé", { channel: "production", version: "1.2.0-beta.6", code: "106" }],
    ["la variante autonome", { id: "com.upgraders.spawt.beta", channel: "beta", version: "1.2.0-beta.6", code: "106" }],
  ])("ne déduit aucun statut pour %s", (_, overrides) => {
    Object.assign(mockNative, overrides);
    expect(render()).toBe("Version " + mockNative.version + " · n° " + mockNative.code);
  });

  it("n'attribue pas de statut Android à iOS", () => {
    Object.assign(Platform, { OS: "ios" });
    expect(render()).toBe("Version 1.2.0 · n° 64");
  });

  it("évite de présenter la version d’Expo Go comme celle de SPAWT", () => {
    mockNative.id = "host.exp.exponent";
    expect(render()).toBe("Version indisponible");
  });

  it("conserve la version sans inventer un numéro ni une date", () => {
    mockNative.code = null;
    expect(render()).toBe("Version 1.2.0");
  });

  it("n'invente pas de version en l'absence de données natives", () => {
    mockNative.version = null;
    mockNative.code = null;
    expect(render()).toBe("Version indisponible");
  });
});
