// Build 57 — ce que l'accueil reprend de la maquette validée les 27 et 28/11/2026 :
// en-tête de mode avec Moka, carte de lieu à gabarit unique, commandes « 1 / 3 ‹ › »,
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
import { HomePlaceCard } from "../../src/components/HomePlaceCard";
import { ModeHeader, MODE_POSES } from "../../src/components/ModeHeader";
import { HOME_MODES } from "../../src/components/ModeStories";
import { MokaSays } from "../../src/components/MokaSays";
import { OutingActions } from "../../src/components/OutingActions";
import { TabBar } from "../../src/components/primitives/TabBar";
import { mokaSays } from "../../src/lib/moka-says";
import { SEED_PLACES } from "../../src/data/seed/places";
import type { PlaceWithScore } from "../../src/lib/matching";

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

const seed = SEED_PLACES[0]!;
const hours = { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] };
/** Un lieu dont rien n'est connu : ni photo, ni avis, ni prix, ni horaires, ni coordonnées. */
const bare: PlaceWithScore = {
  place: {
    ...seed, id: "sans-donnees", name: "La Table Inconnue", cuisine: [], cover_photo_url: null, logo_url: null, signage_url: null,
    editorial_profile: null, price: { tier: null }, hours: {} as never,
    location: { ...seed.location, lat: null, lng: null },
  },
  adn: { ...seed.adn, weighted_rating: 4.9, total_reviews: 0 },
  raw_score: 0.5, match_score: 70, distance_km: 0.72,
};
/** Le même gabarit, toutes zones renseignées. */
const full: PlaceWithScore = {
  ...bare,
  place: {
    ...bare.place, id: "tout-renseigne", name: "Le Chā", cuisine: ["cafe"], price: { tier: 1, avg_ticket_xof: 6500 },
    hours: { ...hours } as never, location: { ...seed.location, neighborhood: "Marcory", city: "Abidjan", lat: 5.3, lng: -4 },
  },
  adn: { ...seed.adn, weighted_rating: 4.1, total_reviews: 4 },
};

describe("carte de lieu de l'accueil", () => {
  it("garde ses six zones pour un lieu sans données, et invite à spawter au lieu d'inventer", () => {
    render(<HomePlaceCard item={bare} index={0} width={349} hasGps onPress={jest.fn()} />);
    const out = text();
    // Aucune note pour un lieu sans avis public, même si l'ADN en porte une.
    expect(out).not.toContain("/5");
    expect(out).not.toContain("4,9");
    for (const key of [
      "home.card_to_spawt", "home.card_first_review", "home.card_kind_soon", "home.card_specialties_soon",
      "place.fact_hours", "place.fact_hours_soon", "place.fact_trip_no_pin",
      "place.budget_title", "place.budget_soon_amount", "place.budget_soon_note",
      "home.card_open", "home.card_map",
    ]) expect(out).toContain(key);
    expect(out).not.toContain("place.currency_short");
    expect(tree.root.findByProps({ testID: "place-macaron-initial" }).props.children).toBe("T");
  });

  it("montre la note, le nombre d'avis, le prix en deux morceaux et le trajet quand ils sont connus", () => {
    render(<HomePlaceCard item={full} index={0} width={349} hasGps onPress={jest.fn()} />);
    const out = text();
    expect(out).toContain("4,1");
    expect(out).toContain('home.card_reviews {\\"count\\":4}');
    expect(out).toContain("place.budget_parts_under");
    expect(out).toContain("place.currency_short");
    expect(out).toContain('place.fact_trip_minutes {\\"minutes\\":12}');
    expect(out).toContain("place.fact_trip_walk");
    expect(out).not.toContain("home.card_to_spawt");
  });

  it("ne chiffre aucun trajet sans position GPS", () => {
    render(<HomePlaceCard item={full} index={0} width={349} hasGps={false} onPress={jest.fn()} />);
    expect(text()).toContain("place.fact_trip_no_position");
    expect(text()).not.toContain("place.fact_trip_minutes");
  });

  it("ouvre la fiche par la carte comme par son bouton, et la carte SPAWT par « Carte »", () => {
    const onPress = jest.fn();
    render(<HomePlaceCard item={full} index={0} width={349} hasGps onPress={onPress} />);
    const press = (testID: string) => act(() => tree.root.findAll((n) => n.props.testID === testID && typeof n.props.onPress === "function")[0]!.props.onPress());
    press("home-card-open-tout-renseigne");
    expect(onPress).toHaveBeenCalledTimes(1);
    press("home-card-map-tout-renseigne");
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/(tabs)/carte", params: { lieu: "tout-renseigne" } });
    // Le favori reste celui de OutingActions, en pastille sur la photo, avec le nom pour Moka.
    expect(tree.root.findByType(OutingActions).props).toMatchObject({ placeId: "tout-renseigne", name: "Le Chā", onHomeCard: true });
  });
});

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
