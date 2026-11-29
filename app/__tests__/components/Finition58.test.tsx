// Build 58 — passe de finition : bandeau noir du haut, barre d'état lisible partout,
// mention de prix sur une ligne, carte de l'accueil resserrée sur les écrans courts.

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
import { HomePlaceCard, homeCardCoverHeight } from "../../src/components/HomePlaceCard";
import { PlaceEssentials } from "../../src/components/place/PlaceEssentials";
import { hasDarkTop } from "../../src/lib/status-bar";
import { getPlaceBudgetParts } from "../../src/lib/format-price";
import fr from "../../src/i18n/fr.json";
import { SEED_PLACES } from "../../src/data/seed/places";
import type { PlaceWithScore } from "../../src/lib/matching";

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

describe("mention de prix de la fiche", () => {
  const seed = SEED_PLACES[0]!;
  const place = { name: "Sam's", location: seed.location, hours: {} as never };
  const t = ((key: string, options?: { min?: string }) => {
    const value = key.split(".").reduce((node: any, part) => node?.[part], fr) as string;
    return options?.min ? value.replace("{{min}}", options.min) : value;
  }) as never;

  it("reste courte dans les trois tranches", () => {
    const labels = [{ tier: 1 as const, avg_ticket_xof: 6000 }, { tier: 2 as const, avg_ticket_xof: 12000 }, { tier: 3 as const, avg_ticket_xof: 20000 }]
      .map((price) => getPlaceBudgetParts(price, t)!.qualifier);
    expect(labels[0]).toBe("Moins de");
    expect(labels[1]).toMatch(/^Entre 10\s000 et$/);
    expect(labels[2]).toBe("À partir de");
    for (const label of labels) expect(label.length).toBeLessThanOrEqual(15);
  });

  it.each([411, 320])("tient sur une ligne, avec ou sans prix, à %i px", (width) => {
    atWidth(width);
    for (const price of [{ qualifier: "Entre 10 000 et", amount: "15 000" }, { qualifier: "Moins de", amount: "10 000" }, null]) {
      render(<PlaceEssentials place={place} price={price} estimated={false} distanceKm={null} onHours={jest.fn()} onContributePrice={jest.fn()} />);
      const qualifier = tree.root.findAll((n) => typeof n.type === "string" && n.props.testID === "place-essentials-qualifier")[0]!;
      expect(qualifier.props.numberOfLines).toBe(1);
      expect(qualifier.props.adjustsFontSizeToFit).toBe(true);
      const amount = tree.root.findAllByType(Text).find((n) => n.props.children === (price ? price.amount : "place.budget_soon_amount"))!;
      expect(amount.props.numberOfLines).toBe(1);
      act(() => tree.unmount());
    }
  });
});

describe("carte de l'accueil sur écran court", () => {
  const seed = SEED_PLACES[0]!;
  const item: PlaceWithScore = {
    place: { ...seed, id: "lieu", name: "Sam's", cover_photo_url: null, editorial_profile: null },
    adn: { ...seed.adn, weighted_rating: 0, total_reviews: 0 }, raw_score: 0.5, match_score: 70, distance_km: 0.7,
  };
  const actionHeights = () => ["home-card-open-lieu", "home-card-map-lieu"].map((id) =>
    tree.root.findAll((n) => n.props.testID === id && typeof n.props.style === "function")[0]!.props.style({ pressed: false }).minHeight);

  it("garde ses zones et des boutons d'au moins 44 px, avec une photo plus basse", () => {
    expect(homeCardCoverHeight(367, 914)).toBe(88);
    expect(homeCardCoverHeight(367, 1000)).toBeGreaterThan(88);
    render(<HomePlaceCard item={item} index={0} width={367} hasGps={false} onPress={jest.fn()} dense />);
    expect(actionHeights()).toEqual([44, 44]);
    // Resserrée, la carte garde toutes ses zones : identité, invitation, trois repères, prix, deux actions.
    for (const key of ["home.card_to_spawt", "home.card_specialties_soon", "place.fact_trip", "place.currency_short", "home.card_open", "home.card_map"])
      expect(text()).toContain(key);
    act(() => tree.unmount());
    render(<HomePlaceCard item={item} index={0} width={367} hasGps={false} onPress={jest.fn()} />);
    expect(actionHeights()).toEqual([48, 48]);
  });

  it("l'invitation à raconter le lieu tient en une phrase courte", () => {
    expect(fr.home.card_specialties_soon.length).toBeLessThanOrEqual(36);
  });
});
