// Build 57 — le fil de l'accueil repris de la maquette : « Les mieux notés », la publicité
// « Fais grandir la Bande » et le favori en pastille, avec la réponse de Moka.

import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { Image, Share } from "react-native";
import { ListeCard } from "../../src/components/ListeCard";

jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options && Object.keys(options).length ? `${key} ${JSON.stringify(options)}` : key,
  }),
}));
const mockSays = jest.fn();
jest.mock("../../src/lib/moka-says", () => ({
  mokaSays: (...args: unknown[]) => mockSays(...args),
  mokaSaysOnReturn: (...args: unknown[]) => mockSays(...args),
}));
const mockToggleSaved = jest.fn(() => Promise.resolve(true));
const mockSpawter = { spawter: { id: "moi" }, savedPlaceIds: new Set<string>(), toggleSaved: mockToggleSaved };
jest.mock("../../src/store/spawter-store", () => ({
  useSpawterStore: Object.assign((select: (s: typeof mockSpawter) => unknown) => select(mockSpawter), { getState: () => mockSpawter }),
}));
const mockOutings = { owner: "moi", pendingPlaces: {} as Record<string, boolean>, snapshot: { items: [], dishes: [] }, perform: jest.fn(() => Promise.resolve()) };
jest.mock("../../src/store/outings-store", () => ({
  useOutingsStore: Object.assign((select: (s: typeof mockOutings) => unknown) => select(mockOutings), { getState: () => mockOutings }),
}));
jest.mock("../../src/components/DishRatingButton", () => ({ DishRatingButton: () => null }));

import { ThemeProvider } from "../../src/theme/ThemeProvider";
import { BestRated, selectBestRated } from "../../src/components/HomeFeedSections";
import { GrowTheBande } from "../../src/components/GrowTheBande";
import { HomeFeedEnd, HomeMapBanner, HomePalaisBanner } from "../../src/components/HomeFeedVisuals";
import { OutingActions } from "../../src/components/OutingActions";
import { SEED_BADGE_CATALOGUE } from "../../src/data/seed/progression";
import { SEED_PLACES } from "../../src/data/seed/places";
import type { PlaceWithScore } from "../../src/lib/matching";

let tree: ReactTestRenderer;
afterEach(() => { if (tree) act(() => tree.unmount()); });
beforeEach(() => { jest.clearAllMocks(); mockSpawter.savedPlaceIds = new Set(); });
const render = (node: React.ReactElement) => {
  act(() => { tree = TestRenderer.create(<ThemeProvider>{node}</ThemeProvider>); });
  return tree;
};
const pressable = (testID: string) => tree.root.findAll((n) => n.props.testID === testID && typeof n.props.onPress === "function")[0]!;

const seed = SEED_PLACES[0]!;
const item = (id: string, rating: number, reviews: number): PlaceWithScore => ({
  place: { ...seed, id, name: id }, adn: { ...seed.adn, weighted_rating: rating, total_reviews: reviews },
  raw_score: 0.5, match_score: 70, distance_km: 1,
});

describe("« Les mieux notés »", () => {
  it("classe sur les seules notes publiques, puis complète par les lieux à spawter", () => {
    const ranked = [item("sans-avis", 4.9, 0), item("bon", 4.1, 4), item("meilleur", 4.6, 2), item("autre", 0, 0)];
    expect(selectBestRated(ranked).map((row) => row.place.id)).toEqual(["meilleur", "bon", "sans-avis"]);
  });

  it("n'existe pas tant qu'aucun lieu n'a d'avis public", () => {
    expect(selectBestRated([item("a", 4.9, 0), item("b", 0, 0)])).toEqual([]);
    render(<BestRated ranked={[item("a", 4.9, 0)]} onPlacePress={jest.fn()} />);
    expect(tree.toJSON()).toBeNull();
  });

  it("montre la note ou l’absence d’avis, ouvre la fiche et propose de décider vite", () => {
    const onPlacePress = jest.fn();
    const onDecide = jest.fn();
    const ranked = [item("sans-avis", 4.9, 0), item("bon", 4.1, 4)];
    render(<BestRated ranked={ranked} onPlacePress={onPlacePress} onDecide={onDecide} />);
    const out = JSON.stringify(tree.toJSON());
    expect(out).toContain("4,1");
    expect(out).not.toContain("4,9");
    expect(out).toContain("home.row_unrated");
    expect(tree.root.findAllByProps({ testID: "section-seal" }).length).toBeGreaterThan(0);
    // Un lieu sans photo montre son initiale, jamais une photo d'illustration.
    act(() => tree.update(<ThemeProvider><BestRated ranked={ranked.map((row) => ({ ...row, place: { ...row.place, cover_photo_url: null } }))} onPlacePress={onPlacePress} onDecide={onDecide} /></ThemeProvider>));
    expect(tree.root.findAll((n) => typeof n.type === "string" && n.props.testID === "home-row-initial")).toHaveLength(2);
    expect(tree.root.findAllByType(Image)).toHaveLength(0);
    act(() => pressable("home-best-rated-bon").props.onPress());
    expect(onPlacePress).toHaveBeenCalledWith(ranked[1]);
    act(() => pressable("home-best-rated-decide").props.onPress());
    expect(onDecide).toHaveBeenCalledTimes(1);
  });
});

describe("« Fais grandir la Bande »", () => {
  it("annonce le badge du catalogue à son seuil réel, avec Moka", () => {
    const badge = SEED_BADGE_CATALOGUE.find((entry) => entry.code === "bouche_a_oreille")!;
    expect(badge.threshold).toBe(3);
    render(<GrowTheBande />);
    const out = JSON.stringify(tree.toJSON());
    expect(out).toContain(`home.grow_badge_lead {\\"count\\":${badge.threshold}}`);
    expect(out).toContain("badge.bouche_a_oreille.title");
    expect(tree.root.findAllByProps({ testID: "catmark-partage" }).length).toBeGreaterThan(0);
  });

  it("partage le lien officiel et remercie seulement si le partage n'est pas abandonné", async () => {
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: Share.sharedAction } as never);
    render(<GrowTheBande />);
    await act(async () => { pressable("home-grow-share").props.onPress(); });
    expect(share).toHaveBeenCalledWith({ message: 'home.grow_share_message {"url":"https://spawt.online"}' });
    expect(mockSays).toHaveBeenCalledWith("moka.shared_app", "merci");
    mockSays.mockClear();
    share.mockResolvedValue({ action: Share.dismissedAction } as never);
    await act(async () => { pressable("home-grow-share").props.onPress(); });
    expect(mockSays).not.toHaveBeenCalled();
    share.mockRestore();
  });
});

describe("éléments qui agrémentent le fil", () => {
  it("la maquette de la ville ouvre la carte, la table du Palais ouvre le Palais", () => {
    const onMap = jest.fn();
    const onPalais = jest.fn();
    render(<><HomeMapBanner city="Abidjan" onPress={onMap} /><HomePalaisBanner onPress={onPalais} /></>);
    expect(JSON.stringify(tree.toJSON())).toContain('home.banner_map_title {\\"city\\":\\"Abidjan\\"}');
    expect(tree.root.findAllByType(Image)).toHaveLength(2);
    act(() => pressable("home-banner-map").props.onPress());
    act(() => pressable("home-banner-palais").props.onPress());
    expect(onMap).toHaveBeenCalledTimes(1);
    expect(onPalais).toHaveBeenCalledTimes(1);
  });
});

describe("fin de l'accueil", () => {
  it("dit que la liste s'arrête et renvoie vers la recherche et la carte", () => {
    const onSearch = jest.fn();
    const onMap = jest.fn();
    render(<HomeFeedEnd onSearch={onSearch} onMap={onMap} />);
    const out = JSON.stringify(tree.toJSON());
    expect(out).toContain("home.feed_end_title");
    expect(out).toContain("home.feed_end_body");
    act(() => pressable("home-feed-end-search").props.onPress());
    act(() => pressable("home-feed-end-map").props.onPress());
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onMap).toHaveBeenCalledTimes(1);
    // Deux sorties, rien d'autre : aucune commande pour charger d'autres adresses.
    const buttons = tree.root.findAll((n) => typeof n.type === "string" && n.props.accessibilityRole === "button");
    expect(buttons.map((n) => n.props.testID)).toEqual(["home-feed-end-search", "home-feed-end-map"]);
  });
});

describe("favori en pastille sur la carte", () => {
  it("enregistre par le même chemin que les autres écrans et fait répondre Moka", async () => {
    render(<OutingActions placeId="lieu-1" name="Le Chā" onHomeCard />);
    const toggle = pressable("save-intent-lieu-1");
    expect(toggle.props.accessibilityState).toMatchObject({ selected: false });
    await act(async () => { toggle.props.onPress(); });
    expect(mockToggleSaved).toHaveBeenCalledWith("lieu-1");
    expect(mockSays).toHaveBeenCalledWith('moka.saved {"name":"Le Chā"}', "recommande");
  });

  it("dit que le lieu quitte les favoris quand il y était", async () => {
    mockSpawter.savedPlaceIds = new Set(["lieu-1"]);
    render(<OutingActions placeId="lieu-1" name="Le Chā" onHomeCard />);
    expect(pressable("save-intent-lieu-1").props.accessibilityState).toMatchObject({ selected: true });
    await act(async () => { pressable("save-intent-lieu-1").props.onPress(); });
    expect(mockSays).toHaveBeenCalledWith('moka.unsaved {"name":"Le Chā"}', "curieux");
  });

  it("ne fait rien dire à Moka si l'enregistrement échoue", async () => {
    const { Alert } = jest.requireActual("react-native") as typeof import("react-native");
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    mockToggleSaved.mockRejectedValueOnce(new Error("hors ligne"));
    render(<OutingActions placeId="lieu-1" name="Le Chā" onHomeCard />);
    await act(async () => { pressable("save-intent-lieu-1").props.onPress(); });
    expect(alert).toHaveBeenCalledWith("outings.failed");
    expect(mockSays).not.toHaveBeenCalled();
    alert.mockRestore();
  });
});

it("ouvre le neuvième lieu depuis la ligne entière et retrouve son initiale si la photo est indisponible",()=>{
  const open=jest.fn();
  const place={...seed,id:"clay",name:"Clay",cover_photo_url:"https://test.invalid/clay.jpg",
    gallery_urls:[],logo_url:null,signage_url:null,location:{...seed.location,neighborhood:"Marcory"},adn:{...seed.adn,total_reviews:0},rating_display:4.9};
  render(<ListeCard buttonOnly rank="09" place={place} onPress={open}/>);
  const content=()=>JSON.stringify(tree.toJSON());
  expect(content()).toContain('"09"');
  expect(content()).toContain("Marcory");
  expect(content()).toContain("home.row_unrated");
  expect(content()).not.toContain("4,9");
  expect(content()).not.toContain("home-row-initial");
  act(()=>tree.root.findByType(Image).props.onError());
  expect(content()).toContain("home-row-initial");
  act(()=>pressable("liste-card-clay").props.onPress());
  expect(open).toHaveBeenCalledTimes(1);
});
