// Build 57 — ce que l'accueil reprend de la maquette validée les 27 et 28/11/2026 :
// en-tête de mode avec Moka, commandes « 1 / 3 ‹ › » (la carte de lieu : Minifiche.test.tsx),
// bulle de Moka, bouton central à patte.

import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { Text } from "react-native";

jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options && Object.keys(options).length ? `${key} ${JSON.stringify(options)}` : key,
  }),
}));
jest.mock("../../src/lib/data-source", () => ({ isSupabaseConfigured: false }));
jest.mock("../../src/components/OutingActions", () => ({ OutingActions: () => null }));

import { ThemeProvider } from "../../src/theme/ThemeProvider";
import { CarouselNav } from "../../src/components/CarouselNav";
import { ModeHeader, MODE_POSES } from "../../src/components/ModeHeader";
import { HOME_MODES } from "../../src/components/ModeStories";
import { MokaSays } from "../../src/components/MokaSays";
import { TabBar } from "../../src/components/primitives/TabBar";
import { mokaSays } from "../../src/lib/moka-says";

let tree: ReactTestRenderer;
afterEach(() => {
  if (tree) act(() => tree.unmount());
  jest.useRealTimers();
});
beforeEach(() => jest.clearAllMocks());

const render = (node: React.ReactElement) => {
  act(() => {
    tree = TestRenderer.create(<ThemeProvider>{node}</ThemeProvider>);
  });
  return tree;
};
const text = () => JSON.stringify(tree.toJSON());

describe("commandes du carrousel", () => {
  it("affiche le rang, bloque la flèche au bout et disparaît pour une seule carte", () => {
    const onPrevious = jest.fn();
    const onNext = jest.fn();
    const nav = (index: number, count: number) =>
      <CarouselNav index={index} count={count} onPrevious={onPrevious} onNext={onNext} previousLabel="avant" nextLabel="après" />;
    render(nav(0, 3));
    expect(text()).toContain('home.carousel_position {\\"index\\":1,\\"total\\":3}');
    const arrow = (id: string) => tree.root.findAll((n) => n.props.testID === id && typeof n.props.onPress === "function")[0]!;
    expect(arrow("carousel-previous").props.disabled).toBe(true);
    expect(arrow("carousel-next").props.disabled).toBe(false);
    act(() => arrow("carousel-next").props.onPress());
    expect(onNext).toHaveBeenCalledTimes(1);
    act(() => tree.update(<ThemeProvider>{nav(2, 3)}</ThemeProvider>));
    expect(arrow("carousel-next").props.disabled).toBe(true);
    act(() => tree.update(<ThemeProvider>{nav(0, 1)}</ThemeProvider>));
    expect(tree.toJSON()).toBeNull();
  });
});

describe("en-tête de mode", () => {
  it("pose une pose de Moka différente par mode et le point doré après le titre", () => {
    expect(new Set(HOME_MODES.map((mode) => MODE_POSES[mode])).size).toBe(HOME_MODES.length);
    render(<ModeHeader mode="duo" title="En duo" subtitle="Des adresses pensées pour deux." />);
    expect(tree.root.findAllByProps({ testID: "home-mode-moka-duo" }).length).toBeGreaterThan(0);
    const title = tree.root.findAllByType(Text).find((node) => node.props.accessibilityRole === "header")!;
    expect(title.findAllByProps({ testID: "home-mode-dot" }).length).toBeGreaterThan(0);
  });

  it("laisse seule une question : pas de point après « ? »", () => {
    render(<ModeHeader mode="suggestions" title="Où manger à Abidjan ?" />);
    const title = tree.root.findAllByType(Text).find((node) => node.props.accessibilityRole === "header")!;
    expect(title.findAllByProps({ testID: "home-mode-dot" })).toHaveLength(0);
  });
});

describe("Moka réagit", () => {
  it("dit sa phrase au-dessus de la barre puis s'efface, sans capter les touchers", () => {
    jest.useFakeTimers();
    render(<MokaSays />);
    expect(tree.toJSON()).toBeNull();
    act(() => mokaSays("Le Chā est dans tes favoris.", "recommande"));
    expect(text()).toContain("Le Chā est dans tes favoris.");
    expect(tree.root.findByProps({ testID: "moka-says" }).props.pointerEvents).toBe("none");
    expect(tree.root.findAllByProps({ testID: "catmark-recommande" }).length).toBeGreaterThan(0);
    // Une nouvelle phrase remplace la précédente.
    act(() => mokaSays("Coup de cœur repris.", "curieux"));
    expect(text()).not.toContain("favoris");
    act(() => { jest.advanceTimersByTime(5000); });
    expect(tree.toJSON()).toBeNull();
  });

  it("ignore une phrase vide", () => {
    render(<MokaSays />);
    act(() => mokaSays("   "));
    expect(tree.toJSON()).toBeNull();
  });
});

it("le bouton central de la barre est la pastille à patte, toujours libellée « Spawter »", () => {
  const onTabPress = jest.fn();
  act(() => { tree = TestRenderer.create(<TabBar active="home" onTabPress={onTabPress} />); });
  expect(tree.root.findAllByProps({ testID: "tabbar-spawt" }).length).toBeGreaterThan(0);
  const fab = tree.root.findAll((n) => n.props.accessibilityRole === "button" && typeof n.props.onPress === "function")[0]!;
  expect(fab.props.accessibilityLabel).toContain("nav.fab");
  act(() => fab.props.onPress());
  expect(onTabPress).toHaveBeenCalledWith("fab");
});
