// Bêta 2, bloc social : les écrans de la Bande (avis complet, page d'un Spawter, décider ensemble,
// voix de ta commune, choix du Chat, inviter), drapeau `beta-social` éteint (retour à la Bande de la
// 63) puis allumé, avec et sans la migration 0106.

import { type ReactElement, type ReactNode } from "react";
// @ts-ignore — react-test-renderer ships JS only
import TestRenderer from "react-test-renderer";
import { Text } from "react-native";

jest.mock("react-native-safe-area-context", () => {
  const ReactMock = jest.requireActual("react") as typeof import("react");
  const RNMock = jest.requireActual("react-native") as typeof import("react-native");
  const Pass = ({ children }: { children: ReactNode }) => ReactMock.createElement(RNMock.View, null, children);
  return { SafeAreaView: Pass, SafeAreaProvider: Pass, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string, params?: Record<string, unknown>) => params && Object.keys(params).length ? `${key}|${JSON.stringify(params)}` : key }),
}));
const mockPush = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => {
  const RNMock = jest.requireActual("react-native") as typeof import("react-native");
  const ReactMock = jest.requireActual("react") as typeof import("react");
  return {
    useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
    useLocalSearchParams: () => mockParams,
    Redirect: ({ href }: { href: string }) => ReactMock.createElement(RNMock.Text, { testID: "redirect" }, `redirect:${href}`),
  };
});
let mockFlags: Record<string, boolean> = {};
jest.mock("../../src/store/feature-flags", () => ({ useFlag: (code: string) => mockFlags[code] ?? false }));
jest.mock("../../src/lib/analytics", () => ({ track: jest.fn() }));
const mockMoka = jest.fn();
jest.mock("../../src/lib/moka-says", () => ({ mokaSays: (...a: unknown[]) => mockMoka(...a), mokaSaysOnReturn: jest.fn() }));
jest.mock("../../src/components/crew/CrewBlock", () => ({ CrewBlock: () => null }));
jest.mock("../../src/components/crew/CrewPlacePicker", () => ({ CrewPlacePicker: () => null }));
jest.mock("../../src/components/ReportReviewSheet", () => {
  const RNMock = jest.requireActual("react-native") as typeof import("react-native");
  const ReactMock = jest.requireActual("react") as typeof import("react");
  return { ReportReviewSheet: ({ visible }: { visible: boolean }) => (visible ? ReactMock.createElement(RNMock.Text, null, "report-sheet") : null) };
});
const mockWhatsApp = jest.fn();
jest.mock("../../src/lib/crew/crew-session", () => ({ openWhatsAppWithMessage: (m: string) => mockWhatsApp(m) }));

const ME = "11111111-1111-4111-8111-000000000001";
const ALEXANDRE = "11111111-1111-4111-8111-000000000002";
const STEPH = "11111111-1111-4111-8111-000000000003";
const REVIEW = "22222222-2222-4222-8222-000000000001";

const mockData = {
  getBandeReview: jest.fn(),
  getReviewPassages: jest.fn(),
  isUsefulAvailable: jest.fn(() => Promise.resolve(true)),
  listMyUseful: jest.fn(() => Promise.resolve(new Set<string>())),
  setUseful: jest.fn(() => Promise.resolve(true)),
  getSpawterPage: jest.fn(),
  getPalaisAccord: jest.fn(),
  listCrewMates: jest.fn(),
  listCrewEnvies: jest.fn(),
  listCommuneVoices: jest.fn(),
  listCarnets: jest.fn(),
  getMyReferral: jest.fn(),
};
jest.mock("../../src/lib/bande-social-data", () => Object.fromEntries([
  "getBandeReview", "getReviewPassages", "isUsefulAvailable", "listMyUseful", "setUseful", "getSpawterPage", "getPalaisAccord",
  "listCrewMates", "listCrewEnvies", "listCommuneVoices", "listCarnets", "getMyReferral",
].map((name) => [name, (...args: unknown[]) => (mockData as unknown as Record<string, (...a: unknown[]) => unknown>)[name]!(...args)])));

const place = (id: string, name: string, total_reviews = 0, weighted_rating = 0) => ({
  id, name, cover_photo_url: null, location: { neighborhood: "Zone 4" }, cuisine: [],
  adn: { place_id: id, total_reviews, sample_size: total_reviews, weighted_rating },
});
const inventory = [place("antika", "Madame Antika", 2, 3.9), place("sams", "Sam's"), place("texas", "Texas Grillz"), place("kaiten", "Kaiten"), place("lgr", "La Grande République")];
let mockPlaces = inventory;
jest.mock("../../src/lib/use-places", () => ({ usePlaces: () => ({ places: mockPlaces, loading: false, failed: false, refreshing: false, reload: jest.fn() }) }));

const mockRef = { session_id: "sess-1", code: "BQ7KZ", expires_at: "2099-12-11T20:00:00Z" };
const mockCrew = {
  start: jest.fn(async () => mockRef),
  self: { id: ME }, persistedRef: mockRef,
  session: { id: "sess-1", host_id: ME, code: mockRef.code, status: "open", expires_at: mockRef.expires_at },
  proposals: [] as { place_id: string }[],
  refresh: jest.fn(async () => {}),
  propose: jest.fn(async (p: { id: string }): Promise<string> => {
    mockCrew.proposals.push({ place_id: p.id });
    return "ok";
  }),
};
jest.mock("../../src/store/crew-store", () => {
  const hook = (selector: (s: typeof mockCrew) => unknown) => selector(mockCrew);
  hook.getState = () => mockCrew;
  return { useCrewStore: hook };
});
const mockSpawter = {
  spawter: { id: ME, display_name: "Toi", avatar_url: null, neighborhood: "Marcory" } as Record<string, unknown> | null,
  palais: { confidence_score: 0.5 } as { confidence_score: number } | null,
  savedPlaceIds: new Set<string>(["sams", "kaiten"]),
  toggleSaved: jest.fn(() => Promise.resolve(true)),
};
jest.mock("../../src/store/spawter-store", () => ({
  useSpawterStore: Object.assign((selector: (s: typeof mockSpawter) => unknown) => selector(mockSpawter), { getState: () => mockSpawter }),
}));

import { ThemeProvider } from "../../src/theme/ThemeProvider";
import AvisScreen from "../../app/bande/avis/[id]";
import SpawterScreen from "../../app/bande/spawter/[id]";
import DeciderScreen from "../../app/bande/decider";
import CommuneScreen from "../../app/bande/commune";
import ChoixDuChatScreen from "../../app/bande/choix-du-chat";
import InviterScreen from "../../app/bande/inviter";

type Node = { props: Record<string, unknown>; type: unknown };
type Renderer = { root: { findAll: (p: (n: Node) => boolean) => Node[]; findAllByType: (t: unknown) => Node[] }; unmount: () => void };

async function render(Screen: () => ReactElement | null): Promise<Renderer> {
  let tree: Renderer | null = null;
  await TestRenderer.act(async () => {
    tree = TestRenderer.create(<ThemeProvider><Screen /></ThemeProvider>) as unknown as Renderer;
    for (let i = 0; i < 8; i++) await Promise.resolve();
  });
  return tree!;
}
const texts = (r: Renderer): string[] => r.root.findAllByType(Text).flatMap((n) => {
  const c = n.props.children;
  return (Array.isArray(c) ? c : [c]).filter((x): x is string => typeof x === "string");
});
const all = (r: Renderer) => texts(r).join("\n");
const has = (r: Renderer, id: string) => r.root.findAll((n) => n.props.testID === id && typeof n.type !== "string").length > 0;
const press = async (r: Renderer, id: string) => {
  await TestRenderer.act(async () => {
    const node = r.root.findAll((n) => n.props.testID === id && typeof n.props.onPress === "function")[0]!;
    (node.props.onPress as () => void)();
    for (let i = 0; i < 8; i++) await Promise.resolve();
  });
};
const unmount = (r: Renderer) => TestRenderer.act(async () => r.unmount());

const review = {
  id: REVIEW, place_id: "cha", spawter_id: ALEXANDRE, display_name: "Alexandre", avatar_url: null, stade: "touriste", note: 3.7,
  note_cuisine: 4, note_cadre: 4, note_service: 3,
  texte: "Je mets 4,5/5 à la cuisine pour le goût qui sort de l’ordinaire.", photos: ["https://exemple.test/cha.webp"], tags: [],
  created_at: "2026-12-01T18:00:00Z", place: { name: "Le Chā", neighborhood: "Zone 4", cuisine: ["asiatique", "cafe"], cover_photo_url: null },
};

beforeEach(() => {
  jest.clearAllMocks();
  mockCrew.proposals = [];
  mockCrew.session.status = "open";
  mockPlaces = inventory;
  mockFlags = { "beta-social": true, "mode-crew": true, "mode-explore": true };
  mockParams = {};
  mockSpawter.spawter = { id: ME, display_name: "Toi", avatar_url: null, neighborhood: "Marcory" };
  mockSpawter.palais = { confidence_score: 0.5 };
  mockSpawter.savedPlaceIds = new Set(["sams", "kaiten"]);
  mockData.isUsefulAvailable.mockImplementation(() => Promise.resolve(true));
  mockData.getBandeReview.mockResolvedValue(review);
  mockData.getReviewPassages.mockResolvedValue(new Map([[REVIEW, false]]));
  mockData.getSpawterPage.mockResolvedValue({
    id: ALEXANDRE, display_name: "Alexandre", avatar_url: null, stade: "touriste", neighborhood: "Cocody",
    reviews: [{ id: REVIEW, place_id: "cha", note: 3.7, created_at: "2026-12-01T18:00:00Z", place: { name: "Le Chā", neighborhood: "Zone 4", cover_photo_url: null } }],
    coups: [{ id: "c1", place_id: "kajazoma", month_key: "2026-08", created_at: "2026-08-27T12:00:00Z", place: { name: "Kajazoma", neighborhood: "II Plateaux", cover_photo_url: null } }],
  });
  mockData.getPalaisAccord.mockResolvedValue([{ axis: "taniere_nomade", pole: "pos" }, { axis: "maquis_table", pole: "pos" }]);
  mockData.listCrewMates.mockResolvedValue([{ spawter_id: STEPH, display_name: "Steph", avatar_url: null }]);
  mockData.listCrewEnvies.mockResolvedValue({ [STEPH]: ["kaiten", "sams", "texas", "antika"] });
  mockData.listCommuneVoices.mockResolvedValue(null);
  mockData.listCarnets.mockResolvedValue([
    { id: "k1", slug: "zone-4-trois-pistes-octobre-2026", title_key: "Zone 4 · Trois pistes à goûter",
      subtitle_key: "Édition exploration · Trois adresses. Couverture illustrée.", published_at: "2026-10-18T10:00:00Z",
      places: [{ place_id: "kaiten", name: "Kaiten", cover_photo_url: null }, { place_id: "sams", name: "Sam's", cover_photo_url: null }] },
  ]);
  mockData.getMyReferral.mockResolvedValue({ code: "AB12CD", progress: 1 });
});

describe("drapeau beta-social éteint : chaque écran revient à la Bande de la 63", () => {
  it.each([
    ["avis", AvisScreen], ["spawter", SpawterScreen], ["décider", DeciderScreen],
    ["commune", CommuneScreen], ["choix du Chat", ChoixDuChatScreen], ["inviter", InviterScreen],
  ] as const)("%s", async (_name, Screen) => {
    mockFlags = {};
    mockParams = { id: REVIEW };
    const r = await render(Screen);
    expect(texts(r)).toEqual(["redirect:/(tabs)/meute"]);
    expect(mockData.getBandeReview).not.toHaveBeenCalled();
    expect(mockData.getSpawterPage).not.toHaveBeenCalled();
    await unmount(r);
  });
});

describe("l'avis complet", () => {
  it("les deux goûts sont publics, la triple note est unique et seul un plat identifié ouvre la fiche", async () => {
    mockParams = { id: REVIEW };
    mockData.getBandeReview.mockResolvedValue({
      ...review, note: 3.8, note_cuisine: 4.5, texte: null,
      review_products: [
        { id: STEPH, name: "Cheese Corn Dog", rating: 5, price_paid_xof: 3000, comment: "Encore chaud.", photo_indexes: [0] },
        { id: null, name: "Bubble Milk Tea", rating: 4, comment: "Peu de sucre." },
      ],
    });
    const r = await render(AvisScreen);
    const content = texts(r);
    expect(content).toContain("Cheese Corn Dog");
    expect(content).toContain("Bubble Milk Tea");
    expect(content.filter(x => x === "reviewProducts.taste")).toHaveLength(2);
    for (const label of ["betaSocial.cuisine", "betaSocial.cadre", "betaSocial.service"]) {
      expect(content.filter(x => x === label)).toHaveLength(1);
    }
    expect(content).toContain('betaSocial.avis.out_of_5|{"n":"4,5"}');
    expect(content).toContain('betaSocial.avis.out_of_5|{"n":5}');
    expect(content).toContain('reviewProducts.paidAmount|{"price":"3 000"}');
    expect(content).toContain('betaSocial.quote|{"text":"Encore chaud."}');
    expect(content).toContain('betaSocial.quote|{"text":"Peu de sucre."}');
    expect(has(r, "bande-dish-1")).toBe(false);
    await press(r, "bande-dish-0");
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/place/[id]", params: { id: "cha", dishId: STEPH } });
    await unmount(r);
  });
  it("le lieu, l'auteur, la date et le statut du passage en pictos, la triple note, les mots entiers, « Utile », « Signaler »", async () => {
    mockParams = { id: REVIEW };
    const r = await render(AvisScreen);
    const t = all(r);
    expect(t).toContain('betaSocial.avis.title|{"name":"Alexandre"}');
    expect(t).toContain("Le Chā");
    expect(t).toContain("3,7");
    expect(t).toContain("betaSocial.date_first betaSocial.month_short.11 2026");
    expect(t).toContain("betaSocial.avis.visit_declared");
    expect(t).toContain('betaSocial.avis.out_of_5|{"n":3}');
    expect(t).toContain('betaSocial.quote|{"text":"Je mets 4,5/5 à la cuisine pour le goût qui sort de l’ordinaire."}');
    expect(has(r, "bande-avis-useful")).toBe(true);
    await press(r, "bande-avis-useful");
    expect(mockData.setUseful).toHaveBeenCalledWith(REVIEW, true);
    await press(r, "bande-avis-report");
    expect(texts(r)).toContain("report-sheet");
    await press(r, "bande-avis-who");
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/bande/spawter/[id]", params: { id: ALEXANDRE } });
    await unmount(r);
  });
  it("sans la migration 0106 : ni statut du passage ni « Utile », l'avis reste entier", async () => {
    mockParams = { id: REVIEW };
    mockData.getReviewPassages.mockResolvedValue(null);
    mockData.isUsefulAvailable.mockImplementation(() => Promise.resolve(false));
    const r = await render(AvisScreen);
    expect(all(r)).not.toContain("betaSocial.avis.visit_");
    expect(has(r, "bande-avis-useful")).toBe(false);
    expect(has(r, "bande-avis-report")).toBe(true);
    expect(all(r)).toContain("betaSocial.quote");
    await unmount(r);
  });
  it("son propre avis : ni « Utile » ni « Signaler »", async () => {
    mockParams = { id: REVIEW };
    mockData.getBandeReview.mockResolvedValue({ ...review, spawter_id: ME });
    const r = await render(AvisScreen);
    expect(has(r, "bande-avis-useful")).toBe(false);
    expect(has(r, "bande-avis-report")).toBe(false);
    await unmount(r);
  });
  it("un avis de démonstration ou retiré n'est pas lu : l'écran le dit", async () => {
    mockParams = { id: REVIEW };
    mockData.getBandeReview.mockResolvedValue(null);
    const r = await render(AvisScreen);
    expect(texts(r)).toContain("betaSocial.avis.missing");
    await unmount(r);
  });
});

describe("la page d'un Spawter", () => {
  it("son stade, ses spawts, son coup de cœur et « D'accord avec toi sur 2 axes sur 5 », visible par toi seul", async () => {
    mockParams = { id: ALEXANDRE };
    const r = await render(SpawterScreen);
    const t = all(r);
    expect(t).toContain("Alexandre");
    expect(t).toContain("stade.touriste");
    expect(t).toContain("Cocody");
    expect(t).toContain("betaSocial.spawter.his_spawts");
    expect(t).toContain('betaSocial.spawter.coup_of|{"month":"betaSocial.month_long.7 2026"}');
    expect(has(r, "bande-accord")).toBe(true);
    expect(t).toContain('betaSocial.spawter.accord|{"count":2}');
    expect(t).toContain("betaSocial.pole.taniere_nomade.pos");
    expect(t).toContain("betaSocial.spawter.only_you");
    expect(mockData.getPalaisAccord).toHaveBeenCalledWith(ALEXANDRE);
    await unmount(r);
  });
  it("ton Palais sous 0,3 : pas de comparaison, rien n'est demandé au serveur", async () => {
    mockParams = { id: ALEXANDRE };
    mockSpawter.palais = { confidence_score: 0.2 };
    const r = await render(SpawterScreen);
    expect(has(r, "bande-accord")).toBe(false);
    expect(mockData.getPalaisAccord).not.toHaveBeenCalled();
    await unmount(r);
  });
  it("sans la migration 0106 (ou l'autre Palais trop flou), la ligne se cache", async () => {
    mockParams = { id: ALEXANDRE };
    mockData.getPalaisAccord.mockResolvedValue(null);
    const r = await render(SpawterScreen);
    expect(has(r, "bande-accord")).toBe(false);
    expect(all(r)).toContain("betaSocial.spawter.his_coups");
    await unmount(r);
  });
});

describe("décider ensemble", () => {
  it("les envies en commun d'abord, puis celles de l'autre, de 2 à 4 lieux et un code dans WhatsApp", async () => {
    const r = await render(DeciderScreen);
    expect(all(r)).toContain("betaSocial.decider.your_envies");
    expect(has(r, `bande-mate-${STEPH}`)).toBe(true);
    await press(r, `bande-mate-${STEPH}`);
    expect(mockData.listCrewEnvies).toHaveBeenCalledWith([STEPH]);
    const t = all(r);
    expect(t.indexOf("betaSocial.decider.commun")).toBeGreaterThan(-1);
    expect(t.indexOf("betaSocial.decider.commun")).toBeLessThan(t.indexOf("betaSocial.decider.envies_of"));
    expect(t).toContain('betaSocial.decider.envies_of|{"name":"Steph"}');
    expect(has(r, "bande-decider-send")).toBe(true);
    for (const id of ["sams", "kaiten", "texas", "antika"]) await press(r, `bande-choice-${id}`);
    await press(r, "bande-choice-sams");
    await press(r, "bande-choice-sams");
    expect(all(r)).toContain('betaSocial.decider.count|{"count":4,"min":2,"max":4}');
    await press(r, "bande-decider-send");
    expect(mockCrew.start).toHaveBeenCalled();
    expect(mockCrew.propose).toHaveBeenCalledTimes(4);
    expect(mockWhatsApp).toHaveBeenCalledWith('betaSocial.decider.message|{"code":"BQ7KZ"}');
    expect(mockPush).toHaveBeenCalledWith("/crew/sess-1");
    await unmount(r);
  });
  it("un deuxième ajout refusé conserve la session et reprend sur ce seul lieu", async () => {
    const r = await render(DeciderScreen);
    await press(r, "bande-choice-sams");
    await press(r, "bande-choice-kaiten");
    mockCrew.propose.mockImplementationOnce(async p => {
      mockCrew.proposals.push({ place_id: p.id });
      return "ok";
    }).mockResolvedValueOnce("error");
    await press(r, "bande-decider-send");
    expect(all(r)).toContain('betaSocial.decider.missing|{"place":"Kaiten"}');
    expect(mockWhatsApp).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
    await press(r, "bande-decider-send");
    expect(mockCrew.start).toHaveBeenCalledTimes(1);
    expect(mockCrew.propose.mock.calls.map(([p]) => p.id)).toEqual(["sams", "kaiten", "kaiten"]);
    expect(mockWhatsApp).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith("/crew/sess-1");
    await unmount(r);
  });

  it("un lieu disparu du catalogue est signalé et reste retirable, sans créer de vote", async () => {
    const r = await render(DeciderScreen);
    await press(r, "bande-choice-sams");
    await press(r, "bande-choice-kaiten");
    mockPlaces = inventory.filter(p => p.id !== "kaiten");
    await press(r, `bande-mate-${STEPH}`);
    await press(r, "bande-decider-send");
    expect(mockCrew.start).not.toHaveBeenCalled();
    expect(mockWhatsApp).not.toHaveBeenCalled();
    expect(all(r)).toContain('betaSocial.decider.missing|{"place":"Kaiten"}');
    await press(r, "bande-remove-kaiten");
    expect(all(r)).toContain('betaSocial.decider.count|{"count":1,"min":2,"max":4}');
    await unmount(r);
  });

  it.each(["missing", "extra", "expired", "changed-owner"])("ne partage pas un vote invalide après relecture (%s)", async problem => {
    const r = await render(DeciderScreen);
    await press(r, "bande-choice-sams");
    await press(r, "bande-choice-kaiten");
    mockCrew.refresh.mockImplementationOnce(async () => {
      if (problem === "missing") mockCrew.proposals.pop();
      if (problem === "extra") mockCrew.proposals.push({ place_id: "texas" });
      if (problem === "expired") mockCrew.session.status = "expired";
      if (problem === "changed-owner") mockSpawter.spawter = null;
    });
    await press(r, "bande-decider-send");
    expect(mockCrew.refresh).toHaveBeenCalled();
    expect(mockWhatsApp).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
    await unmount(r);
  });

  it("sous deux lieux, rien ne part ; au-delà de quatre, le Chat prévient", async () => {
    mockSpawter.savedPlaceIds = new Set(["sams", "kaiten", "texas", "antika", "lgr"]);
    const r = await render(DeciderScreen);
    await press(r, "bande-choice-sams");
    await press(r, "bande-decider-send");
    expect(mockCrew.start).not.toHaveBeenCalled();
    for (const id of ["kaiten", "texas", "antika", "lgr"]) await press(r, `bande-choice-${id}`);
    expect(mockMoka).toHaveBeenCalledWith("betaSocial.decider.max_moka|{\"max\":4}", "curieux");
    expect(all(r)).toContain('betaSocial.decider.count|{"count":4,"min":2,"max":4}');
    await unmount(r);
  });
  it("sans la migration 0106 : tes envies seules, le vote reste possible", async () => {
    mockData.listCrewEnvies.mockResolvedValue(null);
    const r = await render(DeciderScreen);
    await press(r, `bande-mate-${STEPH}`);
    expect(all(r)).not.toContain("betaSocial.decider.envies_of");
    expect(all(r)).toContain("betaSocial.decider.your_envies");
    await unmount(r);
  });
});

describe("les voix de ta commune", () => {
  it("une réponse vide confirme qu'il n'y a pas de voix et propose de spawter un lieu", async () => {
    mockData.listCommuneVoices.mockResolvedValue([]);
    const r = await render(CommuneScreen);
    expect(has(r, "bande-commune-invite")).toBe(true);
    expect(all(r)).not.toContain("common.data_read_error");
    expect(all(r)).toContain("betaSocial.commune.rule_verified");
    expect(all(r)).toContain("betaSocial.commune.rule_useful");
    expect(mockData.listCommuneVoices).toHaveBeenCalledWith(expect.arrayContaining(["Marcory", "Zone 4"]), expect.any(String), expect.any(String));
    await press(r, "bande-commune-spawter");
    expect(mockPush).toHaveBeenCalledWith("/(tabs)/spawter");
    await unmount(r);
  });
  it("réessaie dans la commune choisie après une lecture indisponible sans inviter à tort", async () => {
    mockData.listCommuneVoices.mockResolvedValueOnce([]).mockResolvedValueOnce(null)
      .mockResolvedValueOnce([{ spawter_id: STEPH, display_name: "Steph", avatar_url: null }]);
    const r = await render(CommuneScreen);
    await press(r, "bande-commune-choose");
    await press(r, "bande-commune-cocody");
    expect(all(r)).toContain("common.data_read_error");
    expect(has(r, "bande-commune-invite")).toBe(false);
    expect(mockData.listCommuneVoices).toHaveBeenLastCalledWith(expect.arrayContaining(["Cocody"]), expect.any(String), expect.any(String));
    await TestRenderer.act(async () => {
      const button = r.root.findAll(n => n.props.accessibilityLabel === "common.retry" && typeof n.props.onPress === "function")[0]!;
      (button.props.onPress as () => void)();
    });
    expect(mockData.listCommuneVoices.mock.calls).toHaveLength(3);
    expect(mockData.listCommuneVoices.mock.calls[2]).toEqual(mockData.listCommuneVoices.mock.calls[1]);
    expect(all(r)).not.toContain("common.data_read_error");
    expect(has(r, `bande-voice-${STEPH}`)).toBe(true);
    await unmount(r);
  });
  it("ignore une erreur tardive après un changement de commune", async () => {
    let fail!: () => void;
    mockData.listCommuneVoices.mockReturnValueOnce(new Promise((_, reject) => { fail = () => reject(new Error("network")); }))
      .mockResolvedValueOnce([{ spawter_id: STEPH, display_name: "Steph", avatar_url: null }]);
    const r = await render(CommuneScreen);
    await press(r, "bande-commune-choose");
    await press(r, "bande-commune-cocody");
    await TestRenderer.act(async () => { fail(); });
    expect(all(r)).not.toContain("common.data_read_error");
    expect(has(r, `bande-voice-${STEPH}`)).toBe(true);
    await unmount(r);
  });
  it("des visages, ni rang ni nombre", async () => {
    mockData.listCommuneVoices.mockResolvedValue([
      { spawter_id: STEPH, display_name: "Steph", avatar_url: null },
      { spawter_id: ALEXANDRE, display_name: "Alexandre", avatar_url: null },
    ]);
    const r = await render(CommuneScreen);
    const faces = r.root.findAll((n) => typeof n.props.testID === "string" && /^bande-voice-/.test(n.props.testID as string) && typeof n.props.onPress === "function")
      .map((n) => n.props.testID);
    expect(faces).toEqual([`bande-voice-${ALEXANDRE}`, `bande-voice-${STEPH}`]);
    expect(all(r)).not.toMatch(/\b[0-9]+ ?(avis|utiles?|voix)\b/);
    await unmount(r);
  });
});

describe("les choix du Chat", () => {
  it("le mot du Chat signé et daté, les carnets réels avec leurs lieux, puis « Deviens Guide »", async () => {
    const r = await render(ChoixDuChatScreen);
    const t = all(r);
    expect(t).toContain('betaSocial.chat.signature_dated|{"month":"betaSocial.month_long.9","year":2026}');
    expect(t).toContain("Zone 4 · Trois pistes à goûter");
    expect(t).toContain("Trois adresses.");
    expect(t).not.toContain("Couverture");
    expect(t).toContain("Kaiten");
    await press(r, "bande-carnet-zone-4-trois-pistes-octobre-2026");
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/explore/[slug]", params: { slug: "zone-4-trois-pistes-octobre-2026" } });
    expect(has(r, "bande-guide-tile")).toBe(true);
    await unmount(r);
  });
});

describe("inviter ta bande", () => {
  it("un lien https qui porte ton code, WhatsApp en tête ; le badge de réputation ; ni répertoire ni argent", async () => {
    const r = await render(InviterScreen);
    const t = all(r);
    expect(t).toContain('home.grow_share_message|{"url":"https://spawt.online/?ref=AB12CD"}');
    expect(has(r, "bande-invite-badge")).toBe(true);
    expect(has(r, "bande-invite-progress")).toBe(true);
    expect(t).toContain("badge.bouche_a_oreille.title");
    expect(t).toContain("betaSocial.inviter.no_contacts");
    expect(t).toContain("betaSocial.inviter.no_money");
    expect(t).not.toMatch(/F CFA|FCFA|argent offert|cashback/i);
    await press(r, "bande-invite-whatsapp");
    expect(mockWhatsApp).toHaveBeenCalledWith(expect.stringContaining("https://spawt.online/?ref=AB12CD"));
    await unmount(r);
  });
  it("sans code : le lien du site, et pas de badge promis qu'on ne pourrait pas compter", async () => {
    mockData.getMyReferral.mockResolvedValue({ code: null, progress: null });
    const r = await render(InviterScreen);
    expect(all(r)).toContain('home.grow_share_message|{"url":"https://spawt.online"}');
    expect(has(r, "bande-invite-badge")).toBe(false);
    await unmount(r);
  });
});
