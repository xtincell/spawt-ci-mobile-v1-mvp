import { getAdnTrace, parseAdnTrace, type AdnKind } from "../adn-trace";

const mockRpc = jest.fn();
jest.mock("../supabase", () => ({ supabase: { rpc: mockRpc } }));
jest.mock("../data-source", () => ({ isSupabaseConfigured: true }));
const id = "10000000-0000-4000-8000-000000000001";
const other = "10000000-0000-4000-8000-000000000002";
const known = (kind: AdnKind, traits: Record<string, unknown>) =>
  parseAdnTrace(kind, id, { kind, id, traits })!.traits.filter(t => t.value !== null);

beforeEach(() => mockRpc.mockReset());

it("plat publié : le tarif et la provenance datée sont indépendants", () => {
  const [origin, price] = known("dish", {
    origin: { source: "editorial", value: "Corée", sourceLabel: "Carte du chef", observedAt: "2026-10-01" },
    price_xof: { source: "menu", value: 0, observedAt: "2026-12-16" },
    presentation: { source: "editorial", value: "Soignée" },
    notoriety: { source: "reviews", value: "Populaire", count: 20 },
    anchoring: { source: "traffic", value: 0.6 },
  });
  expect(origin).toMatchObject({ axis: "origin", sourceLabel: "Carte du chef", observedAt: "2026-10-01" });
  expect(price).toMatchObject({ axis: "price_xof", value: 0 });
  expect(parseAdnTrace("dish", id, { id, kind: "dish", traits: {} })!.traits.map(t => t.value))
    .toEqual([null, null, null, null, null]);
});

it("événement : garde le tarif enfant, refuse une date invalide et une ambiance héritée du lieu", () => {
  expect(known("event", {
    child_xof: { value: 2000, source: "event" },
    adult_xof: { value: -1, source: "event" },
    starts_at: { value: "mercredi", source: "event" },
    ambiance: { value: "Calme", source: "event" },
    weighted_rating: { value: 4.8, source: "event" },
  }).map(t => t.axis)).toEqual(["child_xof"]);
});

it("lieu : n'accepte que les axes, sources et seuils compatibles", () => {
  const source = "reviews";
  expect(known("place", {
    local_international: { value: -0.5, source, count: 19 },
    populaire_prive: { value: 0.5, source, count: 4 },
    budget_premium: { value: 0.5, source, count: 5 },
    informel_etabli: { value: 0.09, source: "editorial" },
    decontracte_habille: { value: 0.8, source: "price" },
  }).map(t => t.axis)).toEqual(["budget_premium"]);
});

it("Palais privé : refuse un objet étranger, respecte la netteté et les inconnues", () => {
  const raw = { id, kind: "spawter", confidence: 0, traits: {
    maquis_table: { value: -0.3, source: "palais" },
    foule_secret: { value: 0, source: "palais" },
    taniere_nomade: { value: 1.1, source: "palais" },
  } };
  expect(parseAdnTrace("spawter", other, raw)).toBeNull();
  expect(parseAdnTrace("place", id, raw)).toBeNull();
  const mine = parseAdnTrace("spawter", id, raw)!;
  expect(mine.confidence).toBe(0);
  expect(mine.traits.filter(t => t.source).map(t => t.axis)).toEqual(["maquis_table"]);
});

it("aucune requête pour une référence uniquement locale", async () => {
  expect(await getAdnTrace("dish", "local-catalogue")).toBeNull();
  expect(mockRpc).not.toHaveBeenCalled();
});

it("ne sert pas une lecture antérieure quand le serveur refuse ou ne répond plus", async () => {
  mockRpc.mockResolvedValueOnce({ data: { kind: "spawter", id, confidence: 0.75, traits: {} }, error: null })
    .mockResolvedValueOnce({ data: null, error: { code: "42501" } })
    .mockRejectedValueOnce(new Error("hors connexion"));
  expect(await getAdnTrace("spawter", id)).toMatchObject({ id, confidence: 0.75 });
  expect(mockRpc).toHaveBeenCalledWith("adn_trace", { p_kind: "spawter", p_id: id });
  expect(await getAdnTrace("spawter", id)).toBeNull();
  expect(await getAdnTrace("spawter", id)).toBeNull();
});
