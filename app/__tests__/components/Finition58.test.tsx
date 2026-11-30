// Build 58 — passe de finition : bandeau noir du haut, barre d'état lisible partout,
// (la mention de prix et la carte resserrée ont laissé place aux billets et à la mini-fiche : Minifiche.test.tsx).

import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { Text } from "react-native";

jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options && Object.keys(options).length ? `${key} ${JSON.stringify(options)}` : key,
  }),
}));
jest.mock("../../src/lib/data-source", () => ({ isSupabaseConfigured: false }));
jest.mock("../../src/components/OutingActions", () => ({ OutingActions: () => null }));

import { ThemeProvider } from "../../src/theme/ThemeProvider";
import { tokens } from "../../src/theme/tokens";
import { Masthead } from "../../src/components/Masthead";
import { hasDarkTop } from "../../src/lib/status-bar";
import fr from "../../src/i18n/fr.json";

let tree: ReactTestRenderer;
afterEach(() => { if (tree) act(() => tree.unmount()); jest.restoreAllMocks(); });
const render = (node: React.ReactElement) => {
  act(() => { tree = TestRenderer.create(<ThemeProvider>{node}</ThemeProvider>); });
  return tree;
};
const text = () => JSON.stringify(tree.toJSON());
const atWidth = (width: number, height = 914) => {
  const RN = require("react-native");
  jest.spyOn(RN, "useWindowDimensions").mockReturnValue({ width, height, scale: 1, fontScale: 1 });
};

describe("barre d'état : pictos clairs seulement sur un haut d'écran sombre", () => {
  it("l'accueil, la fiche et les écrans « nuit » ont un haut sombre", () => {
    for (const route of [[], ["(tabs)"], ["(tabs)", "index"], ["place", "[id]"], ["(onboarding)", "palais-reveal"], ["wrapped"]])
      expect(hasDarkTop(route)).toBe(true);
  });

  it("tous les autres écrans ont un haut clair, donc des pictos sombres", () => {
    for (const route of [
      ["(tabs)", "carte"], ["(tabs)", "meute"], ["(tabs)", "profile"], ["(tabs)", "spawter"],
      ["place", "[id]", "reviews"], ["search"], ["saved"], ["settings"], ["rapide"], ["explore"], ["explore", "[slug]"],
      ["(onboarding)", "consent"], ["(onboarding)", "phone"], ["(onboarding)", "otp"], ["(onboarding)", "profile"],
      ["(onboarding)", "calibration"], ["lieu", "[id]", "avis"], ["crew", "[id]"], ["review", "[spawt_id]"], ["support"],
    ]) expect(hasDarkTop(route)).toBe(false);
  });
});

describe("bandeau du haut", () => {
  it("accueil : fond noir, logo, ville, « ÉDITION DU JOUR » dorée, date et commande de recherche", () => {
    atWidth(411);
    render(<Masthead kicker="ÉDITION DU JOUR" city="Abidjan" date={new Date(2026, 10, 29)} trailing={<Text>recherche</Text>} />);
    const bar = tree.root.findAll((n) => typeof n.type === "string" && n.props.testID === "masthead")[0]!;
    expect(bar.props.style.backgroundColor).toBe(tokens.surface.inverse);
    const out = text();
    expect(out).toContain("Abidjan");
    expect(out).toContain("29 novembre 2026");
    expect(out).toContain("recherche");
    const kicker = tree.root.findAllByType(Text).find((n) => n.props.children === "ÉDITION DU JOUR")!;
    expect(kicker.props.style.color).toBe(tokens.brand.honey);
    expect(tree.root.findAll((n) => n.props.accessibilityRole === "header" && n.props.accessibilityLabel === "Spawt").length).toBeGreaterThan(0);
  });

  it("fiche : logo et ville, sans date", () => {
    atWidth(411);
    render(<Masthead city="Abidjan" />);
    expect(text()).toContain("Abidjan");
    expect(text()).not.toContain("2026");
  });

  it("écran étroit : la ville s'efface devant la date, qui se raccourcit à 320 px", () => {
    atWidth(360);
    render(<Masthead kicker="ÉDITION DU JOUR" city="Abidjan" date={new Date(2026, 10, 29)} />);
    expect(text()).not.toContain("Abidjan");
    expect(text()).toContain("29 novembre 2026");
    act(() => tree.unmount());
    atWidth(320);
    render(<Masthead kicker="ÉDITION DU JOUR" city="Abidjan" date={new Date(2026, 10, 29)} />);
    expect(text()).not.toContain("ÉDITION DU JOUR");
    expect(text()).toContain("29 nov.");
  });
});
