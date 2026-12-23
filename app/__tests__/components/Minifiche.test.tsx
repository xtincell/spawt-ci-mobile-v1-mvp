// Mini-fiche (30/11/2026) : la carte de l'accueil reprend le recto du site — photo, macaron et
// note à visages sur l'axe du bord de la photo, nom, type et adresse en entier, avis qui montent
// sur la photo — avec un bandeau pratique à deux places possibles et le budget en billets.

import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { StyleSheet, Text } from "react-native";

jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }), useLocalSearchParams: () => ({}) }));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options && Object.keys(options).length ? `${key} ${JSON.stringify(options)}` : key,
  }),
}));
const mockReviews = jest.fn();
jest.mock("../../src/lib/data-source", () => ({
  isSupabaseConfigured: false,
  listReviewsForPlace: (...args: unknown[]) => mockReviews(...args),
}));
jest.mock("../../src/components/OutingActions", () => ({ OutingActions: () => null }));

import { ThemeProvider } from "../../src/theme/ThemeProvider";
import { tokens } from "../../src/theme/tokens";
import { HomePlaceCard, homeCardPhotoHeight } from "../../src/components/HomePlaceCard";
import { BAND_HEIGHT, PracticalBand, distanceLabel } from "../../src/components/PracticalBand";
import { BudgetTag } from "../../src/components/BudgetBills";
import { OutingActions } from "../../src/components/OutingActions";
import { forgetPlaceFaces, reviewLead } from "../../src/lib/place-faces";
import { budgetLevelName, getBudgetTierLabel } from "../../src/lib/format-price";
import fr from "../../src/i18n/fr.json";
import leCha from "../../src/data/le-cha-review.json";
import { SEED_PLACES } from "../../src/data/seed/places";
import type { PlaceWithScore } from "../../src/lib/matching";
import type { DayOfWeek, OpeningSlot } from "../../src/types/place";

let tree: ReactTestRenderer;
afterEach(() => {
  if (tree) act(() => tree.unmount());
  jest.useRealTimers();
  jest.restoreAllMocks();
  forgetPlaceFaces();
});
beforeEach(() => mockReviews.mockReset());

const render = async (node: React.ReactElement) => {
  await act(async () => { tree = TestRenderer.create(<ThemeProvider>{node}</ThemeProvider>); });
  return tree;
};
const text = () => JSON.stringify(tree.toJSON());
const byId = (testID: string) => tree.root.findAll((n) => typeof n.type === "string" && n.props.testID === testID);
const pressable = (testID: string) => tree.root.findAll((n) => n.props.testID === testID && typeof n.props.onPress === "function")[0];
const atWidth = (width: number) => {
  const RN = require("react-native");
  jest.spyOn(RN, "useWindowDimensions").mockReturnValue({ width, height: 852, scale: 1, fontScale: 1 });
};

const seed = SEED_PLACES[0]!;
const lunch: OpeningSlot[] = [{ open: "12:00", close: "22:00" }];
const week = { mon: lunch, tue: lunch, wed: lunch, thu: lunch, fri: lunch, sat: lunch, sun: lunch } as Record<DayOfWeek, OpeningSlot[]>;
const located = { ...seed.location, neighborhood: "Marcory", city: "Abidjan", descriptive_address: "Rue Paul Langevin, Zone 4", lat: 5.3, lng: -4 };
// Lundi 30 novembre 2026, 10 h à Abidjan (UTC) : fermé, ouvre à midi ; 15 h : ouvert jusqu'à 22 h.
const MORNING = new Date("2026-11-30T10:00:00Z");
const AFTERNOON = new Date("2026-11-30T15:00:00Z");

describe("le budget en billets", () => {
  const t = ((key: string) => key.split(".").reduce((node: any, part) => node?.[part], fr)) as never;

  it("nomme les trois niveaux de la base, et réserve la liasse à un quatrième", () => {
    expect([1, 2, 3, 4].map((level) => budgetLevelName(level as 1, t))).toEqual(["Petit budget", "Budget moyen", "Gros budget", "Budget de suspendu"]);
    // Les filtres et les listes disent le niveau, plus aucun montant.
    expect(getBudgetTierLabel(2, t)).toBe("Budget moyen");
    expect(getBudgetTierLabel(2, t)).not.toMatch(/\d/);
  });

  it("montre les billets et leur nom dans les listes, l'invitation sans prix connu", async () => {
    await render(<BudgetTag price={{ tier: 2, avg_ticket_xof: 12000 }} />);
    expect(byId("budget-bills-2")).toHaveLength(1);
    expect(text()).toContain("place.budget_tier_2");
    expect(text()).not.toMatch(/12\s?000|XOF|F CFA/);
    act(() => tree.unmount());
    await render(<BudgetTag price={{ tier: null }} />);
    expect(byId("budget-bills-inconnu")).toHaveLength(1);
    expect(text()).toContain("place.band_invite");
  });
});

describe("bandeau pratique", () => {
  const known = { location: located, hours: week, price: { tier: 2 as const, avg_ticket_xof: 12000 } };

  it("dit ouvert ou fermé, le budget en billets et le trajet, dans trois cases égales", async () => {
    jest.useFakeTimers().setSystemTime(AFTERNOON);
    await render(<PracticalBand place={known} distanceKm={0.72} placement="photo" />);
    const out = text();
    expect(out).toContain("place.fact_open");
    expect(out).toContain('place.fact_open_until {\\"hour\\":\\"22 h\\"}');
    expect(byId("budget-bills-2")).toHaveLength(1);
    expect(out).toContain("place.budget_tier_2");
    expect(out).toContain('place.band_trip_minutes {\\"minutes\\":12}');
    expect(out).toContain("700 m");
    expect(["band-ouvert", "band-budget", "band-trajet"].map((id) => byId(id).length)).toEqual([1, 1, 1]);
    // Aucun texte du bandeau n'est coupé : ni limite de lignes, ni points de suspension.
    expect(tree.root.findAllByType(Text).filter((n) => n.props.numberOfLines !== undefined)).toHaveLength(0);
    expect(StyleSheet.flatten(byId("practical-band-photo")[0]!.props.style).minHeight).toBe(BAND_HEIGHT);
  });

  it("dit à quelle heure le lieu ouvre quand il est fermé", async () => {
    jest.useFakeTimers().setSystemTime(MORNING);
    await render(<PracticalBand place={known} distanceKm={null} placement="photo" />);
    expect(text()).toContain("place.fact_closed");
    expect(text()).toContain('place.fact_closed_today {\\"hour\\":\\"12 h\\"}');
  });

  it("ne chiffre aucun trajet sans vraie position", async () => {
    await render(<PracticalBand place={known} distanceKm={null} placement="photo" />);
    expect(text()).toContain("place.fact_trip_no_position");
    expect(text()).not.toContain("place.band_trip_minutes");
  });

  it("invite à dire le budget inconnu, avec un billet grisé", async () => {
    await render(<PracticalBand place={{ ...known, price: { tier: null } }} distanceKm={null} placement="photo" />);
    expect(byId("budget-bills-inconnu")).toHaveLength(1);
    expect(byId("band-budget")).toHaveLength(1);
    expect(text()).toContain("place.band_invite");
  });

  it("invite à dire les horaires inconnus", async () => {
    await render(<PracticalBand place={{ ...known, hours: {} as never }} distanceKm={null} placement="photo" />);
    expect(byId("band-ouvert")).toHaveLength(1);
    expect(text()).toContain("place.fact_hours");
    expect(text()).toContain("place.band_invite");
    expect(text()).not.toContain("place.fact_open");
  });

  it("horaires et budget inconnus : une seule invitation sur deux cases", async () => {
    await render(<PracticalBand place={{ ...known, hours: {} as never, price: { tier: null } }} distanceKm={null} placement="photo" />);
    expect(byId("band-inconnu")).toHaveLength(1);
    expect(byId("band-ouvert")).toHaveLength(0);
    expect(byId("band-budget")).toHaveLength(0);
    expect(text().split("place.band_invite\"").length - 1).toBe(1);
    expect(text()).toContain("place.band_invite_both");
  });

  it("se pose en verre fumé sur la photo, ou sur papier sous l'adresse", async () => {
    await render(<PracticalBand place={known} distanceKm={null} placement="photo" />);
    expect(StyleSheet.flatten(byId("practical-band-photo")[0]!.props.style).backgroundColor).toBe(tokens.overlay.glass);
    act(() => tree.unmount());
    await render(<PracticalBand place={known} distanceKm={null} placement="adresse" />);
    const paper = StyleSheet.flatten(byId("practical-band-adresse")[0]!.props.style);
    expect(paper.backgroundColor).toBe(tokens.surface.paper);
    expect(paper.borderRadius).toBe(12);
  });

  it("écrit les distances comme le site", () => {
    expect(distanceLabel(0.01)).toBe("50 m");
    expect(distanceLabel(0.72)).toBe("700 m");
    expect(distanceLabel(1.24)).toBe("1,2 km");
    expect(distanceLabel(14.6)).toBe("15 km");
  });
});

describe("carte de l'accueil : le recto de la mini-fiche", () => {
  const review = (id: string, name: string, score: number, text: string, avatar: string | null = null) => ({
    id, spawter_id: "s-" + id, spawter_display_name: name, spawter_stage: "touriste", spawter_avatar_url: avatar,
    note_etoiles: score, note_globale: score, texte_avis: text, photos: [], created_at: "2026-11-29", is_seed: false,
  });
  const reviews = [
    review("a", "Alexandre", 4.5, "Je mets 4,5/5 à la cuisine. La déco aussi a sa personnalité."),
    review("b", "Awa", 4, "Un café où prendre son temps. Service discret."),
    review("c", "Koffi", 4, "Des bao burgers qui sortent de l'ordinaire.", "https://exemple.test/koffi.jpg"),
  ];
  const rated: PlaceWithScore = {
    place: {
      ...seed, id: leCha.placeId, name: "Le Cha", cuisine: ["cafe"], cover_photo_url: "https://exemple.test/plat.jpg", logo_url: null, signage_url: null,
      editorial_profile: null, price: { tier: 1, avg_ticket_xof: 6500 }, hours: week, location: located,
    },
    adn: { ...seed.adn, weighted_rating: 4.1, total_reviews: 4 },
    raw_score: 0.5, match_score: 70, distance_km: 0.72,
  };
  const unrated: PlaceWithScore = {
    ...rated,
    place: { ...rated.place, id: "sans-avis", name: "La Table Inconnue", cuisine: [], cover_photo_url: null, price: { tier: null }, hours: {} as never,
      location: { ...located, descriptive_address: "" } },
    adn: { ...seed.adn, weighted_rating: 4.9, total_reviews: 0 },
  };
  const card = (item: PlaceWithScore, extra: Partial<React.ComponentProps<typeof HomePlaceCard>> = {}) => (
    <HomePlaceCard item={item} index={0} width={341} hasGps onPress={jest.fn()} onOpenReviews={jest.fn()} placement="photo" {...extra} />
  );

  it("porte le nom de l'enseigne, son type et son adresse en entier, jamais coupés", async () => {
    mockReviews.mockResolvedValue(reviews);
    await render(card(rated));
    const name = tree.root.findAll((n) => n.type === Text && n.props.testID === "home-card-name")[0]!;
    expect(name.props.children).toBe("Le Chā");
    expect(name.props.numberOfLines).toBeUndefined();
    expect(text()).toContain("Rue Paul Langevin, Zone 4");
    expect(text()).toContain("cuisine.cafe");
    // Le favori est sur la carte, à la place du bouton carte (04/12/2026).
    expect(tree.root.findByType(OutingActions).props).toMatchObject({ placeId: leCha.placeId, name: "Le Chā", onHomeCard: true, homeCardSize: 48 });
  });

  it("garde les informations et les actions à 360 px, puis agrandit la photo pour les avis", async () => {
    mockReviews.mockResolvedValue(reviews);
    await render(card(rated, {width:308,compact:true,photoHeight:120}));
    const photo = () => pressable(`home-card-photo-${leCha.placeId}`)!.props.style.height;
    expect(photo()).toBe(120);
    expect(byId("practical-band-photo")).toHaveLength(1);
    expect(text()).toContain("Le Chā");
    expect(text()).toContain("Rue Paul Langevin, Zone 4");
    expect(pressable(`home-card-open-${leCha.placeId}`)!.props.style({pressed:false}).height).toBe(48);
    expect(tree.root.findByType(OutingActions).props.homeCardSize).toBe(48);
    await act(async () => pressable(`home-card-faces-${leCha.placeId}`)!.props.onPress());
    expect(photo()).toBeGreaterThan(120);
    await act(async () => pressable(`home-card-photo-${leCha.placeId}`)!.props.onPress());
    expect(photo()).toBe(120);
  });

  it("charge les trois derniers avis du lieu, à la demande, et montre leurs visages avec la note", async () => {
    mockReviews.mockResolvedValue(reviews);
    await render(card(rated));
    expect(mockReviews).toHaveBeenCalledWith(leCha.placeId, 3, { offset: 0, order: "recent", search: "" });
    expect(byId("home-card-face")).toHaveLength(3);
    expect(text()).toContain("4,1");
    expect(text()).toContain('home.card_reviews {\\"count\\":4}');
    // Aucun montant sur la carte : le budget est dans le bandeau, en billets.
    expect(text()).not.toContain("6500");
    expect(text()).not.toContain("place.currency_short");
    expect(byId("budget-bills-1")).toHaveLength(1);
  });

  it("fait monter les avis sur la photo au toucher de la note ; un avis ouvre la fiche sur ses avis", async () => {
    mockReviews.mockResolvedValue(reviews);
    const onOpenReviews = jest.fn();
    await render(card(rated, { onOpenReviews }));
    expect(byId(`home-card-reviews-${leCha.placeId}`)).toHaveLength(0);
    expect(byId("practical-band-photo")).toHaveLength(1);
    await act(async () => pressable(`home-card-faces-${leCha.placeId}`)!.props.onPress());
    expect(byId(`home-card-reviews-${leCha.placeId}`)).toHaveLength(1);
    // Les avis montés recouvrent la photo, le bandeau s'efface le temps de les lire.
    expect(byId("practical-band-photo")).toHaveLength(0);
    expect(text()).toContain("Je mets 4,5/5 à la cuisine.");
    // Le prénom s'écrit comme son auteur l'écrit, pas en capitales.
    const author = tree.root.findAll((n) => n.type === Text && n.props.children === "Alexandre")[0]!;
    expect(StyleSheet.flatten(author.props.style).textTransform).toBe("none");
    expect(text()).not.toContain("La déco aussi");
    await act(async () => pressable("home-card-review-b")!.props.onPress());
    expect(onOpenReviews).toHaveBeenCalledTimes(1);
    expect(byId(`home-card-reviews-${leCha.placeId}`)).toHaveLength(0);
  });

  it("ne monte sur la photo que les avis qu'elle peut porter, sans en couper un", async () => {
    mockReviews.mockResolvedValue(reviews);
    await render(card(rated));
    await act(async () => pressable(`home-card-faces-${leCha.placeId}`)!.props.onPress());
    const list = byId(`home-card-reviews-${leCha.placeId}`)[0]!;
    expect(tree.root.findAll((n) => typeof n.props.testID === "string" && n.props.testID.startsWith("home-card-review-") && typeof n.props.onPress === "function")).toHaveLength(3);
    // Trop haut pour la photo : le plus ancien s'efface.
    act(() => list.props.onLayout({ nativeEvent: { layout: { height: homeCardPhotoHeight(341) } } }));
    expect(tree.root.findAll((n) => typeof n.props.testID === "string" && n.props.testID.startsWith("home-card-review-") && typeof n.props.onPress === "function")).toHaveLength(2);
    expect(byId("home-card-review-c")).toHaveLength(0);
  });

  it("sans avis : aucune note, la pastille invite à donner le premier et ouvre la fiche", async () => {
    mockReviews.mockResolvedValue([]);
    const onOpenReviews = jest.fn();
    await render(card(unrated, { onOpenReviews }));
    expect(mockReviews).toHaveBeenCalledWith("sans-avis", 3, { offset: 0, order: "recent", search: "" });
    expect(text()).not.toContain("4,9");
    expect(text()).toContain("home.card_first_review_pill");
    act(() => pressable("home-card-first-review-sans-avis")!.props.onPress());
    expect(onOpenReviews).toHaveBeenCalledTimes(1);
    expect(tree.root.findByProps({ testID: "place-macaron-initial" }).props.children).toBe("T");
    // Données manquantes : une seule invitation pour les horaires et le budget, rien d'inventé.
    expect(byId("band-inconnu")).toHaveLength(1);
    // Sans adresse décrite, la carte donne le quartier.
    expect(text()).toContain("Marcory, Abidjan");
  });

  it("avis publiés mais pas encore comptés par la base : les visages sans chiffre, jamais « le 1er avis »", async () => {
    mockReviews.mockResolvedValue(reviews.slice(0, 1));
    await render(card(unrated));
    expect(byId("home-card-face")).toHaveLength(1);
    expect(text()).toContain("home.card_faces_read");
    expect(text()).not.toContain("home.card_first_review_pill");
    expect(text()).not.toContain("4,9");
    expect(text()).not.toContain("home.card_reviews");
    await act(async () => pressable("home-card-faces-sans-avis")!.props.onPress());
    expect(byId("home-card-reviews-sans-avis")).toHaveLength(1);
  });

  it("tant que les avis ne sont pas lus, une carte sans note publique n'invite à rien", async () => {
    mockReviews.mockReturnValue(new Promise(() => undefined));
    await render(card(unrated));
    expect(text()).not.toContain("home.card_first_review_pill");
    expect(text()).not.toContain("home.card_faces_read");
  });

  it("deux boutons sur la carte : « Voir la fiche » et le favori, plus rien dessous ni bouton carte", async () => {
    mockReviews.mockResolvedValue(reviews);
    const onPress = jest.fn();
    const onOpenReviews = jest.fn();
    await render(card(rated, { onPress, onOpenReviews }));
    expect(pressable(`home-card-open-${leCha.placeId}`)!.props.style({ pressed: false }).height).toBe(48);
    expect(tree.root.findByType(OutingActions).props).toMatchObject({ onHomeCard: true, homeCardSize: 48 });
    expect(pressable(`home-card-map-${leCha.placeId}`)).toBeUndefined();
    expect(pressable(`home-card-reviews-open-${leCha.placeId}`)).toBeUndefined();
    act(() => pressable(`home-card-open-${leCha.placeId}`)!.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(mockPush).not.toHaveBeenCalled();
    expect(text()).toContain("home.card_open");
    expect(text()).not.toContain("home.card_all_reviews");
  });

  it("pose le bandeau sur la photo ou sous l'adresse, selon le réglage", async () => {
    mockReviews.mockResolvedValue(reviews);
    await render(card(rated, { placement: "adresse" }));
    expect(byId("practical-band-photo")).toHaveLength(0);
    expect(byId("practical-band-adresse")).toHaveLength(1);
  });

  it("garde la même photo d'une carte à l'autre, et le macaron plus petit à 320 px", async () => {
    expect(homeCardPhotoHeight(341)).toBe(homeCardPhotoHeight(341));
    expect(homeCardPhotoHeight(268)).toBeGreaterThanOrEqual(190);
    expect(homeCardPhotoHeight(800)).toBe(300);
    atWidth(320);
    mockReviews.mockResolvedValue(reviews);
    await render(card(rated, { width: 268 }));
    expect(StyleSheet.flatten(tree.root.findAll((n) => typeof n.type === "string" && n.props.testID === "place-macaron")[0]!.props.style).width).toBe(52);
  });

  it("met en avant la première phrase d'un avis", () => {
    expect(reviewLead("Un café où prendre son temps. Service discret.")).toBe("Un café où prendre son temps.");
    expect(reviewLead("Sans point final")).toBe("Sans point final");
    expect(reviewLead(null)).toBe("");
  });
});
