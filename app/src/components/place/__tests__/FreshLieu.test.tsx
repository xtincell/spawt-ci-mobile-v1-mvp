import type { ReactNode } from "react";
import TestRenderer, { act } from "react-test-renderer";
import type { Place } from "../../../types/place";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children, testID }: { children: ReactNode; testID?: string }) => {
    const { View } = jest.requireActual("react-native");
    return <View testID={testID}>{children}</View>;
  },
}));
// Mercredi 9 décembre 2026, 19 h à Abidjan.
jest.mock("../place-facts", () => ({ useMinuteClock: () => new Date("2026-12-09T19:00:00Z") }));
let mockFreshness: { hours: { confirmedAt: string; source: "equipe" | "lieu" | "signalement" } | null; canReport: boolean } = { hours: null, canReport: true };
const mockSubmit = jest.fn();
jest.mock("../../../lib/place-freshness", () => ({
  FRESHNESS_KINDS: ["ferme", "horaires", "prix"],
  usePlaceFreshness: () => mockFreshness,
  submitFreshnessReport: (...a: unknown[]) => mockSubmit(...a),
}));
let mockMapUrl: string | null = null;
jest.mock("../../../lib/static-map", () => ({ buildStaticMapUrl: () => mockMapUrl }));
let mockOwner: string | undefined = "spawter-1";
jest.mock("../../../store/spawter-store", () => ({
  useSpawterStore: (selector: (s: { spawter: { id: string } | null }) => unknown) => selector({ spawter: mockOwner ? { id: mockOwner } : null }),
}));
const mockMoka = jest.fn();
jest.mock("../../../lib/moka-says", () => ({ mokaSays: (...a: unknown[]) => mockMoka(...a) }));
jest.mock("expo-crypto", () => ({ randomUUID: () => "11111111-2222-4333-8444-555555555555" }));

import { FreshLieu } from "../FreshLieu";

const HOURS: Place["hours"] = {
  mon: [], tue: [{ open: "12:00", close: "22:00" }], wed: [{ open: "12:00", close: "22:00" }], thu: [{ open: "12:00", close: "22:00" }],
  fri: [{ open: "12:00", close: "23:00" }], sat: [{ open: "12:00", close: "23:00" }], sun: [{ open: "12:00", close: "22:00" }],
};
const LE_CHA = {
  id: "le-cha", phone: null, whatsapp: null, hours: HOURS,
  location: { lat: 5.2875504, lng: -3.9800921, descriptive_address: "Rue Paul Langevin, Zone 4", neighborhood: "Zone 4", city: "Abidjan" },
};
const KAITEN = {
  id: "kaiten", phone: "+225 27 22 00 00 00", whatsapp: "+225 07 00 00 00 00",
  hours: Object.fromEntries(["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((d) => [d, [{ open: "11:00", close: "15:00" }, { open: "18:30", close: "23:00" }]])) as Place["hours"],
  location: { lat: 5.32, lng: -3.99, descriptive_address: "Rue du Docteur Blanchard", neighborhood: "Zone 4", city: "Abidjan" },
};

let tree: TestRenderer.ReactTestRenderer;
const onHours = jest.fn();
const render = (props: Partial<Parameters<typeof FreshLieu>[0]> = {}) => {
  act(() => { tree = TestRenderer.create(<FreshLieu place={LE_CHA} name="Le Chā" onHours={onHours} {...props} />); });
};
const byId = (id: string) => tree.root.findAll((n) => typeof n.type !== "string" && n.props.testID === id && typeof n.props.onPress === "function");
const hostIds = () => tree.root.findAll((n) => typeof n.type === "string" && typeof n.props.testID === "string").map((n) => n.props.testID as string);
const text = () => JSON.stringify(tree.toJSON());

beforeEach(() => {
  jest.clearAllMocks();
  mockFreshness = { hours: null, canReport: true };
  mockMapUrl = null;
  mockOwner = "spawter-1";
});
afterEach(() => act(() => tree?.unmount()));

describe("« Le lieu » de la fiche fraîche", () => {
  it("Le Chā : une carte, le plan non touchable, l'adresse et un seul bouton « Itinéraire »", () => {
    mockMapUrl = "https://maps.example.test/plan.png";
    render();
    const ids = hostIds();
    expect(ids).toContain("fiche-lieu-card");
    expect(ids).toContain("fiche-lieu-plan");
    expect(tree.root.findAll((n) => n.props.testID === "fiche-lieu-plan" && typeof n.props.onPress === "function")).toHaveLength(0);
    // Plus de « Voir sur la carte SPAWT », ni de Yango, ni d'« Infos » à côté.
    for (const gone of ["place.internal_map", "place.all_practical", "Yango"]) expect(text()).not.toContain(gone);
    const buttons = tree.root.findAll((n) => typeof n.type === "string" && n.props.accessibilityRole === "button")
      .filter((n) => n.props.testID === "fiche-itineraire");
    expect(buttons).toHaveLength(1);
    expect(text()).toContain("Rue Paul Langevin, Zone 4");
    // Ni téléphone ni WhatsApp en base : pas de bouton.
    expect(ids).not.toContain("fiche-appeler");
    expect(ids).not.toContain("fiche-whatsapp");
    act(() => byId("fiche-itineraire")[0]!.props.onPress());
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/(tabs)/carte", params: { lieu: "le-cha", mode: "itineraire" } });
  });

  it("les horaires en une ligne : l'état, les sept jours, et toute la ligne mène à Infos", () => {
    render();
    expect(text()).toContain("betaFiche.hours.open");
    expect(text()).toContain("betaFiche.hours.open_until");
    const ids = hostIds();
    expect(ids).toContain("fiche-jour-wed-auj");
    expect(ids).toContain("fiche-jour-mon-ferme");
    expect(ids.filter((id) => id.startsWith("fiche-jour-"))).toHaveLength(7);
    expect(ids).not.toContain("fiche-horaires-vus");
    act(() => byId("fiche-horaires")[0]!.props.onPress());
    expect(onHours).toHaveBeenCalledTimes(1);
  });

  it("« À toi de le dire » : une tuile en pointillé par manque, dans l'ordre", () => {
    render();
    expect(hostIds().filter((id) => id.startsWith("fiche-tuile-"))).toEqual(["fiche-tuile-numero", "fiche-tuile-repere", "fiche-tuile-ouvert", "fiche-tuile-change"]);
    const tile = tree.root.findAll((n) => typeof n.type === "string" && n.props.testID === "fiche-tuile-numero")[0]!;
    expect(tile.props.style).toMatchObject({ borderStyle: "dashed", minHeight: 72 });
    act(() => byId("fiche-tuile-numero")[0]!.props.onPress());
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/contribute/[id]", params: { id: "le-cha", name: "Le Chā" } });
  });

  it("Kaiten : Appeler et WhatsApp dans la même carte, horaires datés et sourcés", () => {
    mockFreshness = { hours: { confirmedAt: "2026-12-06T10:00:00Z", source: "equipe" }, canReport: true };
    const onCall = jest.fn(), onWhatsApp = jest.fn();
    render({ place: KAITEN, name: "Kaiten", onCall, onWhatsApp });
    const card = tree.root.findAll((n) => typeof n.type === "string" && n.props.testID === "fiche-lieu-card")[0]!;
    expect(card.findAll((n) => n.props.testID === "fiche-appeler").length).toBeGreaterThan(0);
    expect(card.findAll((n) => n.props.testID === "fiche-whatsapp").length).toBeGreaterThan(0);
    act(() => byId("fiche-appeler")[0]!.props.onPress());
    act(() => byId("fiche-whatsapp")[0]!.props.onPress());
    expect(onCall).toHaveBeenCalledTimes(1);
    expect(onWhatsApp).toHaveBeenCalledTimes(1);
    expect(hostIds()).toContain("fiche-horaires-vus");
    expect(text()).toContain("betaFiche.seen_line");
    // Numéro connu, horaires datés, repère absent de l'adresse.
    expect(hostIds().filter((id) => id.startsWith("fiche-tuile-"))).toEqual(["fiche-tuile-repere", "fiche-tuile-change"]);
  });

  it("sans la table des signalements (migration non appliquée), « Changé ? » se cache", () => {
    mockFreshness = { hours: null, canReport: false };
    render();
    expect(hostIds()).not.toContain("fiche-tuile-change");
  });

  it("un lieu sans repère GPS n'a pas de bouton « Itinéraire »", () => {
    render({ place: { ...LE_CHA, location: { ...LE_CHA.location, lat: null, lng: null } } });
    expect(hostIds()).not.toContain("fiche-itineraire");
  });
});

describe("« Changé ? » : le signalement en un geste", () => {
  const openSheet = () => act(() => byId("fiche-tuile-change")[0]!.props.onPress());

  it("la bulle du Chat confirme seulement après l'accusé de réception", async () => {
    mockSubmit.mockResolvedValue("11111111-2222-4333-8444-555555555555");
    render();
    openSheet();
    expect(hostIds()).toContain("fiche-signaler");
    await act(async () => { byId("fiche-signaler-ferme")[0]!.props.onPress(); });
    expect(mockSubmit).toHaveBeenCalledWith("11111111-2222-4333-8444-555555555555", "le-cha", "ferme");
    expect(mockMoka).toHaveBeenCalledWith("betaFiche.report.done_ferme", "merci");
  });

  it("un échec reste dans la feuille, sans bulle", async () => {
    mockSubmit.mockRejectedValue(new Error("network"));
    render();
    openSheet();
    await act(async () => { byId("fiche-signaler-horaires")[0]!.props.onPress(); });
    expect(mockMoka).not.toHaveBeenCalled();
    expect(hostIds()).toContain("fiche-signaler-erreur");
    expect(text()).toContain("betaFiche.report.failed");
  });

  it("sans compte, la feuille le dit et n'envoie rien", async () => {
    mockOwner = undefined;
    render();
    openSheet();
    expect(hostIds()).toContain("fiche-signaler-connexion");
    await act(async () => { byId("fiche-signaler-prix")[0]!.props.onPress(); });
    expect(mockSubmit).not.toHaveBeenCalled();
  });
});
