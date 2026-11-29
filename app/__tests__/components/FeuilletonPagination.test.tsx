import TestRenderer, { act } from "react-test-renderer";
import { FEED_LIMIT, FeuilletonRow, feedSlice } from "../../src/components/FeuilletonRow";
import { ListeCard } from "../../src/components/ListeCard";
import { ThemeProvider } from "../../src/theme/ThemeProvider";
import type { PlaceWithScore } from "../../src/lib/matching";
import { SEED_PLACES } from "../../src/data/seed/places";

jest.mock("../../src/components/ListeCard", () => ({ ListeCard: () => null }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const seed = SEED_PLACES[0]!;
const ranking = (length: number): PlaceWithScore[] => Array.from({ length }, (_, i) => ({
  place: { ...seed, id: String(i) }, adn: seed.adn,
  raw_score: 0.5, match_score: 75, distance_km: i,
}));

// Build 57 — l'accueil est une liste FINIE : dix adresses, dans l'ordre du classement,
// sans bouton « voir plus » ni chargement en bas de page.
it("shows ten addresses in ranking order, after the day's suggestions, and never grows", () => {
  expect(FEED_LIMIT).toBe(10);
  const places = ranking(25);
  const open = jest.fn();
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(
      <ThemeProvider><FeuilletonRow places={places} onPlacePress={open} offset={3} startIndex={1} /></ThemeProvider>
    );
  });
  const cards = () => tree.root.findAllByType(ListeCard);
  expect(cards().map(card => card.props.place.id)).toEqual(places.slice(3, 13).map(p => p.place.id));
  // Aucune commande pour en charger davantage : la liste s'arrête là.
  expect(tree.root.findAll(n => n.props.accessibilityRole === "button" && typeof n.props.onPress === "function")).toHaveLength(0);
  expect(JSON.stringify(tree.toJSON())).not.toContain("home.more_addresses");
  // La numérotation va de 01 à 10.
  const numbers = JSON.stringify(tree.toJSON()).match(/"(\d{2})"/g);
  expect(numbers?.[0]).toBe('"01"');
  expect(numbers?.[numbers.length - 1]).toBe('"10"');
  // Le lieu choisi reste celui du classement.
  act(() => cards()[9]!.props.onPress());
  expect(open).toHaveBeenCalledWith(places[12]);
  // Un nouveau rendu, même après un long défilement, ne révèle rien de plus.
  act(() => tree.update(<ThemeProvider><FeuilletonRow places={places} onPlacePress={open} offset={3} startIndex={1} /></ThemeProvider>));
  expect(cards()).toHaveLength(10);
  act(() => tree.unmount());
});

it("stays within the catalogue: fewer than ten places show as many, a short catalogue restarts from the top", () => {
  expect(feedSlice(ranking(8), 3)).toHaveLength(5);
  expect(feedSlice(ranking(13), 3)).toHaveLength(10);
  expect(feedSlice(ranking(60), 3)).toHaveLength(10);
  // Trois lieux ou moins : rien à montrer après les suggestions, la liste reprend du début.
  expect(feedSlice(ranking(3), 3).map(p => p.place.id)).toEqual(["0", "1", "2"]);
  expect(feedSlice(ranking(0), 3)).toEqual([]);
});
