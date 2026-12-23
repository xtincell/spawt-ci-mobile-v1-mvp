// Build 60 — barre d'état lisible dans les fenêtres plein écran, images embarquées bornées.
//
// 1. Sous Android, une fenêtre superposée recopie le style des pictos d'état de l'écran du
//    dessous à son ouverture : `FullScreenModal` garde donc, dans la fenêtre, la bande de la
//    barre d'état de la couleur de cet écran. Un garde-fou refuse tout `Modal` opaque posé
//    hors de ce composant.
// 2. Une image embarquée sans hauteur imposée s'affiche à sa taille d'origine : le visuel
//    « Au menu. » et la photo d'un plat remplissent désormais un cadre.

import { readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { Image, StyleSheet, Text } from "react-native";

const mockStatusBar = jest.fn();
jest.mock("expo-status-bar", () => ({ StatusBar: (props: unknown) => { mockStatusBar(props); return null; } }));
jest.mock("expo-router", () => ({ useLocalSearchParams: () => ({}), useRouter: () => ({ push: jest.fn() }) }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock("../../src/lib/use-menu-items", () => ({ useMenuItems: () => ({ items: [], failed: false, loading: false }) }));
jest.mock("../../src/components/OutingActions", () => ({ OutingActions: () => null }));

import { ThemeProvider } from "../../src/theme/ThemeProvider";
import { tokens } from "../../src/theme/tokens";
import { AppStatusBar } from "../../src/components/AppStatusBar";
import { FullScreenModal } from "../../src/components/primitives/FullScreenModal";
import { publishStatusIcons, useLightStatusIcons, useSettled } from "../../src/lib/status-bar";
import { leChaMenuId, placeDishes } from "../../src/lib/place-menu-catalog";
import { PlaceMenuCatalog } from "../../src/components/place/PlaceMenuCatalog";
import { DishSheet } from "../../src/components/place/PlaceMenuDish";
import { menuCoverPhoto, menuDishPhoto } from "../../src/components/place/place-menu-photos";

let tree: ReactTestRenderer;
afterEach(() => {
  if (tree) act(() => tree.unmount());
  act(() => publishStatusIcons(false));
  jest.useRealTimers();
  mockStatusBar.mockClear();
});
const render = (node: React.ReactElement) => {
  act(() => { tree = TestRenderer.create(<ThemeProvider>{node}</ThemeProvider>); });
  return tree;
};
const update = (node: React.ReactElement) => act(() => tree.update(<ThemeProvider>{node}</ThemeProvider>));
const byId = (id: string) => tree.root.findAll((node) => node.props.testID === id)[0]!;
const styleOf = (id: string) => StyleSheet.flatten(byId(id).props.style);
const copy = () => tree.root.findAllByType(Text).flatMap((node) => typeof node.props.children === "string" ? [node.props.children] : []);

function Probe() {
  return <Text>{useLightStatusIcons() ? "pictos clairs" : "pictos sombres"}</Text>;
}

describe("barre d'état : la racine publie le style des pictos", () => {
  it("pose des pictos clairs ou sombres et le fait savoir", () => {
    render(<><AppStatusBar light /><Probe /></>);
    expect(mockStatusBar).toHaveBeenLastCalledWith(expect.objectContaining({ style: "light" }));
    expect(copy()).toEqual(["pictos clairs"]);
    update(<><AppStatusBar light={false} /><Probe /></>);
    expect(mockStatusBar).toHaveBeenLastCalledWith(expect.objectContaining({ style: "dark" }));
    expect(copy()).toEqual(["pictos sombres"]);
  });
});

describe("fenêtre plein écran : la bande de la barre d'état suit l'écran du dessous", () => {
  it("bande noire quand la fenêtre s'ouvre sur un écran à haut noir (fiche, accueil)", () => {
    act(() => publishStatusIcons(true));
    render(<FullScreenModal><Text>Fiche du plat</Text></FullScreenModal>);
    expect(styleOf("modal-status-band").backgroundColor).toBe(tokens.surface.inverse);
    expect(copy()).toEqual(["Fiche du plat"]);
  });

  it("bande claire quand elle s'ouvre sur un écran clair", () => {
    render(<FullScreenModal><Text>Nouvelle liste</Text></FullScreenModal>);
    expect(styleOf("modal-status-band").backgroundColor).toBe(tokens.surface.base);
  });

  it("le contenu garde son fond clair sous une bande noire, ou le fond demandé", () => {
    act(() => publishStatusIcons(true));
    render(<FullScreenModal><Text testID="contenu">Sélection</Text></FullScreenModal>);
    const frame = () => StyleSheet.flatten(byId("contenu").parent!.parent!.props.style);
    expect(frame().backgroundColor).toBe(tokens.surface.base);
    update(<FullScreenModal background={tokens.surface.inverse}><Text testID="contenu">Photo</Text></FullScreenModal>);
    expect(frame().backgroundColor).toBe(tokens.surface.inverse);
  });

  it("garde le style reçu à l'ouverture tant qu'elle reste ouverte, le reprend à la suivante", () => {
    act(() => publishStatusIcons(true));
    render(<FullScreenModal visible><Text>Ouverte</Text></FullScreenModal>);
    act(() => publishStatusIcons(false));
    expect(styleOf("modal-status-band").backgroundColor).toBe(tokens.surface.inverse);
    update(<FullScreenModal visible={false}><Text>Fermée</Text></FullScreenModal>);
    update(<FullScreenModal visible><Text>Rouverte</Text></FullScreenModal>);
    expect(styleOf("modal-status-band").backgroundColor).toBe(tokens.surface.base);
  });
});

describe("garde-fou : aucune fenêtre opaque hors de FullScreenModal", () => {
  const root = join(__dirname, "..", "..");
  const sources = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "__tests__" ? [] : sources(path);
    return name.endsWith(".tsx") ? [path] : [];
  });

  it("tout <Modal> de l'app est transparent (feuille, voile) ou passe par FullScreenModal", () => {
    const opaque: string[] = [];
    let seen = 0;
    for (const file of [...sources(join(root, "app")), ...sources(join(root, "src"))]) {
      if (file.endsWith("FullScreenModal.tsx")) continue;
      const code = readFileSync(file, "utf8");
      for (const match of code.matchAll(/<(?:Motion)?Modal\b/g)) {
        seen += 1;
        let depth = 0;
        let end = match.index + match[0].length;
        for (; end < code.length; end += 1) {
          const char = code[end];
          if (char === "{") depth += 1;
          else if (char === "}") depth -= 1;
          else if (char === ">" && depth === 0) break;
        }
        if (!/\btransparent\b/.test(code.slice(match.index, end)))
          opaque.push(`${file.slice(root.length + 1)}:${code.slice(0, match.index).split("\n").length}`);
      }
    }
    expect(seen).toBeGreaterThan(5); // le balayage voit bien les feuilles du bas
    expect(opaque).toEqual([]);
  });
});

describe("célébrations : la fenêtre « nuit » attend que les pictos soient passés en clair", () => {
  function Night({ flag }: { flag: boolean }) {
    return <Text>{useSettled(flag, 80) ? "ouverte" : "en attente"}</Text>;
  }

  it("ne s'ouvre qu'après le délai, et se referme aussitôt", () => {
    jest.useFakeTimers();
    render(<Night flag />);
    expect(copy()).toEqual(["en attente"]);
    act(() => { jest.advanceTimersByTime(79); });
    expect(copy()).toEqual(["en attente"]);
    act(() => { jest.advanceTimersByTime(1); });
    expect(copy()).toEqual(["ouverte"]);
    update(<Night flag={false} />);
    expect(copy()).toEqual(["en attente"]);
    update(<Night flag />);
    expect(copy()).toEqual(["en attente"]);
    act(() => { jest.advanceTimersByTime(80); });
    expect(copy()).toEqual(["ouverte"]);
  });
});

describe("images embarquées : la photo remplit un cadre, elle ne prend plus sa taille d'origine", () => {
  const filled = { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" };

  it("visuel « Au menu. » de Le Cha : cadre à la hauteur du bandeau", () => {
    expect(menuCoverPhoto(leChaMenuId, [])).not.toHaveProperty("uri"); // image embarquée, pas une adresse
    render(<PlaceMenuCatalog placeId={leChaMenuId} placeName="Le Cha" />);
    const frame = styleOf("menu-cover-photo");
    expect(frame).toMatchObject({ width: "41%", alignSelf: "stretch", overflow: "hidden" });
    expect(frame.height).toBeUndefined();
    const photo = byId("menu-cover-photo").findByType(Image);
    expect(StyleSheet.flatten(photo.props.style)).toMatchObject(filled);
    expect(photo.props.resizeMode).toBe("cover");
  });

  it("fiche d'un plat : la grande photo tient dans un cadre aux proportions fixes", () => {
    const dish = placeDishes(leChaMenuId, []).find((entry) => entry.name === "Cheese Corn Dog")!;
    const source = menuDishPhoto(leChaMenuId, dish);
    expect(source).not.toHaveProperty("uri");
    render(<DishSheet dish={dish} photo={source} close={jest.fn()} />);
    const frame = styleOf("dish-photo-large");
    expect(frame).toMatchObject({ width: "100%", aspectRatio: 1.63, overflow: "hidden" });
    expect(StyleSheet.flatten(byId("dish-photo-large").findByType(Image).props.style)).toMatchObject(filled);
    // La fiche du plat est une fenêtre plein écran : elle porte la bande de la barre d'état.
    expect(byId("modal-status-band")).toBeTruthy();
  });

  it("liste des plats : la vignette garde ses 61 × 67", () => {
    render(<PlaceMenuCatalog placeId={leChaMenuId} placeName="Le Cha" />);
    const thumb = styleOf("dish-photo");
    expect(thumb).toMatchObject({ width: 61, height: 67, overflow: "hidden" });
  });
});
