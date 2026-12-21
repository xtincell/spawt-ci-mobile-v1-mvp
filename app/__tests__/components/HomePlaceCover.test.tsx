import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { Text } from "react-native";
import { HomePlaceCover } from "../../src/components/HomePlaceCover";
import { CatMark } from "../../src/components/brand/CatMark";
import { portalSelection } from "../../src/data/portal-selection";
import { SEED_PLACES } from "../../src/data/seed/places";
import { inMenuId } from "../../src/lib/place-menu-catalog";

const place = SEED_PLACES[0]!;
const photo = "https://example.test/cover.jpg";
const gallery = "https://example.test/room.jpg";
const layout = { index: 0, width: 323, height: 266, insetTop: 80 };
let tree: ReactTestRenderer;
const render = (overrides: Partial<typeof place>, frame = layout) => {
  act(() => { tree = TestRenderer.create(<HomePlaceCover place={{ ...place, ...overrides }} {...frame} />); });
};
const image = () => tree.root.findByProps({ testID: "home-place-photo" });
const fail = () => act(() => image().props.onError());
const labels = () => tree.root.findAllByType(Text).map(node => node.props.children);
afterEach(() => act(() => tree.unmount()));

it("affiche Moka pendant le chargement de la couverture et de la galerie puis révèle la photo", () => {
  render({ cover_photo_url: photo, gallery_urls: [gallery] });
  expect(tree.root.findByType(CatMark).props.pose).toBe("carte");
  fail();
  expect(image().props.source).toEqual({ uri: gallery });
  expect(tree.root.findByType(CatMark).props.pose).toBe("carte");
  act(() => image().props.onLoad());
  expect(tree.root.findAllByType(CatMark)).toHaveLength(0);
  expect(image().props.source).toEqual({ uri: gallery });
});

it("essaie la couverture, puis la galerie sans doublons, puis le visuel du même lieu", () => {
  const kaiten = portalSelection[1]!;
  render({ id: kaiten.id, cover_photo_url: " " + photo, gallery_urls: [photo, " ", "invalide", gallery] });
  expect(image().props.source).toEqual({ uri: photo });
  fail();
  expect(image().props.source).toEqual({ uri: gallery });
  fail();
  expect(image().props.source).toBe(kaiten.photo);
  fail();
  expect(tree.root.findByType(CatMark).props.pose).toBe("carte");
});

it.each(portalSelection)("utilise le visuel de $name par identifiant même si le nom public a changé", row => {
  render({ id: row.id, name: "Nouvelle enseigne" });
  expect(image().props.source).toBe(row.photo);
  expect(image().props.resizeMode).toBe(row.name === "DipnDip" ? "contain" : "cover");
});

it("réserve la couverture du brunch au lieu IN’", () => {
  render({ id: inMenuId });
  expect(image().props.source).toBe(require("../../assets/editorial/menu/in-brunch.jpg"));
  fail();
  expect(tree.root.findByType(CatMark)).toBeDefined();
});

it("un homonyme du portail conserve son propre quartier et une illustration Moka", () => {
  render({ id: "autre-id", name: "Kaiten", location: { ...place.location, neighborhood: "Plateau" } });
  expect(labels()).toEqual(["Abidjan", "Plateau"]);
  expect(tree.root.findByType(CatMark).props.pose).toBe("carte");
});

it("n'invente pas de quartier et n'imprime pas la ville deux fois", () => {
  render({ location: { ...place.location, neighborhood: place.location.city } }, { ...layout, index: 1 });
  expect(labels()).toEqual(["Abidjan"]);
  expect(tree.root.findByType(CatMark).props.pose).toBe("cherche");
});

it("préserve le bandeau et le macaron sur la carte la plus courte", () => {
  render({}, { ...layout, height: 120, width: 250 });
  expect(labels()).toEqual([]);
  expect(tree.root.findAllByType(CatMark)).toHaveLength(0);
});
