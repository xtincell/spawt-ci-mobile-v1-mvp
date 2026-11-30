// Build 57 — ce que la fiche reprend de la maquette validée : macaron rond avec le coup
// de cœur, bloc « L'essentiel » (prix à gauche, trois repères à droite).

import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { Image } from "react-native";

jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options && Object.keys(options).length ? `${key} ${JSON.stringify(options)}` : key,
  }),
}));
const mockSays = jest.fn();
jest.mock("../../src/lib/moka-says", () => ({ mokaSays: (...args: unknown[]) => mockSays(...args) }));
const mockState = jest.fn();
const mockGive = jest.fn();
const mockRemove = jest.fn();
jest.mock("../../src/lib/data-source", () => ({
  isSupabaseConfigured: true,
  getCoupDeCoeurState: (...args: unknown[]) => mockState(...args),
  giveCoupDeCoeur: (...args: unknown[]) => mockGive(...args),
  removeCoupDeCoeur: (...args: unknown[]) => mockRemove(...args),
}));

import { ThemeProvider } from "../../src/theme/ThemeProvider";
import { PlaceEssentials } from "../../src/components/place/PlaceEssentials";
import { MacaronHeart, PlaceMacaron, placeInitial } from "../../src/components/place/PlaceMacaron";
import { SEED_PLACES } from "../../src/data/seed/places";
import type { DayOfWeek, OpeningSlot } from "../../src/types/place";

let tree: ReactTestRenderer;
afterEach(() => { if (tree) act(() => tree.unmount()); });
beforeEach(() => jest.clearAllMocks());
const render = async (node: React.ReactElement) => {
  await act(async () => { tree = TestRenderer.create(<ThemeProvider>{node}</ThemeProvider>); });
  return tree;
};
const text = () => JSON.stringify(tree.toJSON());
const pressable = (testID: string) => tree.root.findAll((n) => n.props.testID === testID && typeof n.props.onPress === "function")[0];

const seed = SEED_PLACES[0]!;
const allDay: OpeningSlot[] = [{ open: "00:00", close: "23:59" }];
const always = { mon: allDay, tue: allDay, wed: allDay, thu: allDay, fri: allDay, sat: allDay, sun: allDay } as Record<DayOfWeek, OpeningSlot[]>;
const located = { ...seed.location, neighborhood: "Marcory", city: "Abidjan", descriptive_address: "Rue Paul Langevin", lat: 5.3, lng: -4 };

describe("bloc « L'essentiel »", () => {
  it("donne le budget en billets à gauche et les trois repères à droite, chacun menant quelque part", async () => {
    const onOpenMap = jest.fn();
    const onHours = jest.fn();
    await render(<PlaceEssentials place={{ name: "Le Chā", location: located, hours: always }}
      tier={1} estimated={false} distanceKm={0.72}
      onOpenMap={onOpenMap} onHours={onHours} onContributePrice={jest.fn()} />);
    const out = text();
    // Plus de montant : un billet et son nom.
    expect(tree.root.findAllByProps({ testID: "budget-bills-1" }).length).toBeGreaterThan(0);
    expect(out).toContain("place.budget_tier_1");
    expect(out).not.toContain("10 000");
    expect(out).not.toContain("place.currency_short");
    expect(out).toContain("place.budget_basis");
    expect(out).toContain("Marcory");
    expect(out).toContain("Rue Paul Langevin");
    expect(out).toContain("place.fact_open");
    expect(out).toContain('place.fact_trip_minutes {\\"minutes\\":12}');
    expect(pressable("place-contribute-budget")).toBeUndefined();
    act(() => pressable("place-open-internal-map")!.props.onPress());
    act(() => pressable("place-essentials-trip")!.props.onPress());
    expect(onOpenMap).toHaveBeenCalledTimes(2);
    act(() => pressable("place-essentials-hours")!.props.onPress());
    expect(onHours).toHaveBeenCalledTimes(1);
  });

  it("garde chaque zone pour un lieu sans données et invite à spawter, sans rien inventer", async () => {
    const onContributePrice = jest.fn();
    await render(<PlaceEssentials place={{ name: "Kaiten", location: { ...seed.location, neighborhood: "", city: "", descriptive_address: "", lat: null, lng: null }, hours: {} as never }}
      tier={null} estimated={false} distanceKm={null} onHours={jest.fn()} onContributePrice={onContributePrice} />);
    const out = text();
    expect(tree.root.findAllByProps({ testID: "budget-bills-inconnu" }).length).toBeGreaterThan(0);
    for (const key of ["place.band_invite", "place.budget_soon_note",
      "place.fact_area_soon", "place.fact_hours", "place.fact_hours_soon", "place.fact_trip", "place.fact_trip_no_pin"]) expect(out).toContain(key);
    expect(out).not.toContain("place.currency_short");
    expect(out).not.toContain("place.fact_open");
    expect(out).not.toContain("place.fact_closed");
    // Sans carte à ouvrir, le quartier et le trajet ne sont pas des boutons.
    expect(pressable("place-open-internal-map")).toBeUndefined();
    act(() => pressable("place-contribute-budget")!.props.onPress());
    expect(onContributePrice).toHaveBeenCalledTimes(1);
  });

  it("ne répète pas le quartier dans sa précision et écrit lisiblement une grande distance", async () => {
    await render(<PlaceEssentials
      place={{ name: "La Grande République", hours: always, location: { ...located, neighborhood: "Riviera Bonoumin", descriptive_address: "Riviera Bonoumin, près du carrefour" } }}
      tier={null} estimated={false} distanceKm={12055} onOpenMap={jest.fn()} onHours={jest.fn()} onContributePrice={jest.fn()} />);
    const out = text();
    expect(out).toContain("Riviera Bonoumin");
    expect(out).not.toContain("près du carrefour");
    expect(out).toContain("Abidjan");
    // Au-delà de 50 km : une distance à vol d'oiseau, milliers séparés, sans durée ni voiture.
    expect(out).toMatch(/place\.fact_trip_km \{\\"km\\":\\"12\s055\\"\}/);
    expect(out).toContain("place.fact_trip_direct");
    expect(out).not.toContain("place.fact_trip_minutes");
  });

  it("ne coupe aucun texte : quartier, horaires et trajet passent à la ligne à 320 px", async () => {
    const RN = require("react-native");
    jest.spyOn(RN, "useWindowDimensions").mockReturnValue({ width: 320, height: 711, scale: 1, fontScale: 1 });
    await render(<PlaceEssentials place={{ name: "Kaiten", location: { ...located, lat: null, lng: null }, hours: {} as never }}
      tier={null} estimated={false} distanceKm={null} onHours={jest.fn()} onContributePrice={jest.fn()} />);
    const { Text } = jest.requireActual("react-native");
    expect(tree.root.findAllByType(Text).filter((n: { props: { numberOfLines?: number } }) => n.props.numberOfLines !== undefined)).toHaveLength(0);
    expect(text()).toContain("place.fact_hours_soon");
    expect(text()).toContain("place.fact_trip_no_pin");
    jest.restoreAllMocks();
  });

  it("signale un prix estimé d'après la carte", async () => {
    await render(<PlaceEssentials place={{ name: "Le Chā", location: located, hours: always }}
      tier={1} estimated distanceKm={null} onHours={jest.fn()} onContributePrice={jest.fn()} />);
    expect(text()).toContain("place.budget_basis_estimated_short");
    expect(text()).toContain("place.fact_trip_no_position");
  });
});

describe("macaron de l'enseigne", () => {
  it("prend l'initiale sans l'article quand le lieu n'a pas de logo", async () => {
    expect([placeInitial("Le Chā"), placeInitial("L’Atelier"), placeInitial("Les Tontons"), placeInitial("kaiten")]).toEqual(["C", "A", "T", "K"]);
    await render(<PlaceMacaron place={{ id: "sans-logo", name: "La Table", logo_url: null, signage_url: null }} />);
    expect(tree.root.findByProps({ testID: "place-macaron-initial" }).props.children).toBe("T");
    expect(tree.root.findAllByType(Image)).toHaveLength(0);
  });

  it("montre le logo, et retombe sur l'initiale si l'image ne charge pas", async () => {
    await render(<PlaceMacaron place={{ id: "avec-logo", name: "Kaiten", logo_url: "https://example.test/logo.png", signage_url: null }} />);
    const logo = tree.root.findByType(Image);
    expect(logo.props.source).toEqual({ uri: "https://example.test/logo.png" });
    act(() => logo.props.onError());
    expect(tree.root.findByProps({ testID: "place-macaron-initial" }).props.children).toBe("K");
  });
});

describe("coup de cœur sur le macaron", () => {
  it("donne puis reprend le cœur du mois, et Moka répond à chaque toucher", async () => {
    mockState.mockResolvedValue({ given: false, place_count: 0, remaining: 1 });
    mockGive.mockResolvedValue({ ok: true, code: "given", quota: 1, remaining: 0 });
    mockRemove.mockResolvedValue({ ok: true, code: "removed", quota: 1, remaining: 1 });
    await render(<MacaronHeart placeId="lieu-1" name="Kaiten" />);
    const heart = () => pressable("macaron-heart")!;
    expect(heart().props.accessibilityState).toMatchObject({ selected: false, disabled: false });
    await act(async () => { heart().props.onPress(); });
    expect(mockGive).toHaveBeenCalledWith("lieu-1");
    expect(heart().props.accessibilityState).toMatchObject({ selected: true });
    expect(mockSays).toHaveBeenLastCalledWith('moka.heart_given {"name":"Kaiten"}', "coupdecoeur");
    await act(async () => { heart().props.onPress(); });
    expect(mockRemove).toHaveBeenCalledWith("lieu-1");
    expect(mockSays).toHaveBeenLastCalledWith("moka.heart_removed", "curieux");
  });

  it("explique le refus quand le cœur du mois est déjà donné ailleurs", async () => {
    mockState.mockResolvedValue({ given: false, place_count: 0, remaining: 0 });
    mockGive.mockResolvedValue({ ok: false, code: "quota_exhausted", quota: 1, remaining: 0 });
    await render(<MacaronHeart placeId="lieu-2" name="DipnDip" />);
    await act(async () => { pressable("macaron-heart")!.props.onPress(); });
    expect(pressable("macaron-heart")!.props.accessibilityState).toMatchObject({ selected: false });
    expect(mockSays).toHaveBeenCalledTimes(1);
    expect(mockSays.mock.calls[0]![0]).toContain("cdc.quota_exhausted");
    expect(mockSays.mock.calls[0]![1]).toBe("bof");
  });

  it("reste inactif tant que l'état réel du cœur n'est pas connu", async () => {
    mockState.mockResolvedValue(null);
    await render(<MacaronHeart placeId="lieu-3" name="Le Chā" />);
    expect(tree.root.findAll((n) => n.props.testID === "macaron-heart" && n.props.disabled === true).length).toBeGreaterThan(0);
  });
});
