// « Ce qui l'a fait bouger » : traces relues dans les vraies données, avec les règles du moteur.

import { axisSources, buildPalaisTraces, loadPalaisUserSignals, parseUserSignals, type TracePlace } from "../palais-traces";
import type { PlaceAdn } from "../../types/place";
import type { SpawtCheckin } from "../../types/spawt";

const mockGetSession = jest.fn();
const mockFrom = jest.fn();
jest.mock("../supabase", () => ({ supabase: { auth: { getSession: mockGetSession }, from: mockFrom } }));
jest.mock("../data-source", () => ({ isSupabaseConfigured: true }));

const adn = (o: Partial<PlaceAdn> = {}): PlaceAdn => ({
  place_id: "p", axe_local_international: 0, axe_informel_etabli: 0, axe_budget_premium: 0, axe_populaire_prive: 0,
  axe_decontracte_habille: 0, confidence_score: 0, total_reviews: 0, sample_size: 0, adn_revealed: false,
  weighted_rating: 0, updated_at: "2026-12-01T00:00:00Z", ...o,
});
const places = new Map<string, TracePlace>([
  ["cha", { name: "Le Chā", cuisine: ["asiatique", "cafe"], adn: adn({ axe_local_international: 0.6 }), total_spawts: 3, signals: [] }],
  ["maquis", { name: "Chez Tantie", cuisine: ["ivoirienne"], adn: adn({ axe_informel_etabli: -0.6 }), total_spawts: 80, signals: ["institution"] }],
]);
const spawt = (id: string, place_id: string, at: string, o: Partial<SpawtCheckin> = {}): SpawtCheckin => ({
  id, place_id, spawter_id: "s", checked_in_at: at, check_in_type: "manual", is_verified: true, is_seed: false,
  is_cancelled: false, note_etoiles: null, tags: [], created_at: at, updated_at: at, ...o,
} as SpawtCheckin);

describe("buildPalaisTraces", () => {
  const traces = buildPalaisTraces({
    spawts: [
      spawt("1", "cha", "2026-11-18T12:00:00Z"),
      spawt("2", "cha", "2026-11-30T12:00:00Z", { note_etoiles: 5, tags: ["a_refaire"] }),
      spawt("3", "maquis", "2026-12-07T22:00:00Z"),
      spawt("4", "cha", "2026-12-08T12:00:00Z", { is_seed: true }),
      spawt("5", "inconnu", "2026-12-08T12:00:00Z"),
    ],
    places,
    swipes: [{ place_id: "cha", direction: "like", at: "2026-12-05T10:00:00Z" }],
    calibration: [
      { axis: "taniere_nomade", direction: "pos", at: "2026-11-01T00:00:00Z" },
      { axis: "foule_secret", direction: "neutral", at: "2026-11-01T00:00:00Z" },
    ],
  });
  const of = (axis: string) => traces.filter((t) => t.axis === axis);

  it("lit le premier passage puis le retour, comme le moteur (PRD §20.5)", () => {
    expect(of("taniere_nomade").map((t) => [t.placeName, t.kind, t.pole])).toEqual([
      ["Chez Tantie", "premier_spawt", "pos"],
      ["Le Chā", "retour", "neg"],
      ["Le Chā", "avis", "neg"],
      ["Le Chā", "premier_spawt", "pos"],
      [null, "calibrage", "pos"],
    ]);
  });
  it("lit la cuisine, le trafic, le maquis et le spawt de nuit", () => {
    expect(of("racines_horizons").map((t) => [t.placeName, t.kind, t.pole])).toContainEqual(["Chez Tantie", "premier_spawt", "neg"]);
    expect(of("racines_horizons").map((t) => [t.placeName, t.kind])).toContainEqual(["Le Chā", "swipe_garde"]);
    expect(of("foule_secret").filter((t) => t.placeName === "Chez Tantie").map((t) => t.pole)).toEqual(["neg", "neg"]);
    expect(of("maquis_table").map((t) => [t.placeName, t.pole])).toContainEqual(["Chez Tantie", "neg"]);
  });
  it("lit la note et les étiquettes de l'avis", () => {
    const avis = traces.filter((t) => t.kind === "avis" && t.placeName === "Le Chā");
    expect(avis.map((t) => [t.axis, t.pole])).toEqual(expect.arrayContaining([["exigeant_enthousiaste", "pos"], ["taniere_nomade", "neg"]]));
    expect(avis[0]?.note).toBe(5);
  });
  it("ignore l'avis de démonstration, le lieu inconnu, la réponse neutre", () => {
    expect(traces.some((t) => t.placeId === "inconnu")).toBe(false);
    expect(of("foule_secret").some((t) => t.kind === "calibrage")).toBe(false);
    expect(traces.filter((t) => t.kind !== "calibrage").every((t) => t.at !== "2026-12-08T12:00:00Z" || t.placeId !== "cha")).toBe(true);
  });
  it("dit d'où vient chaque axe", () => {
    expect(axisSources(traces, "taniere_nomade")).toEqual({ dit: true, lu: true });
    expect(axisSources(traces, "foule_secret")).toEqual({ dit: false, lu: true });
    expect(axisSources([], "maquis_table")).toEqual({ dit: false, lu: false });
  });
});

describe("parseUserSignals", () => {
  it("préserve la date du geste différé et écarte une date future", () => {
    const created_at = "2026-12-19T14:10:00Z";
    const earlier = "2026-12-18T17:55:00Z";
    const result = parseUserSignals([
      { event_name: "calibration_answered", place_id: null, metadata: { axis: "maquis_table", direction: "neg", captured_at: earlier }, created_at },
      { event_name: "rapide_swipe_like", place_id: "cha", metadata: { captured_at: "2027-01-01T00:00:00Z" }, created_at },
    ]);
    expect(result.calibration[0]?.at).toBe(earlier);
    expect(result.swipes[0]?.at).toBe(created_at);
  });

  it("écarte la lecture d'un autre compte et une réponse reçue après le changement de compte", async () => {
    const session = (id: string) => ({ data: { session: { user: { id } } }, error: null });
    mockGetSession.mockResolvedValueOnce(session("autre")).mockResolvedValueOnce(session("moi"))
      .mockResolvedValueOnce(session("autre")).mockResolvedValue(session("moi"));
    const query = {
      select: jest.fn().mockReturnThis(), eq: jest.fn().mockReturnThis(), in: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(), limit: jest.fn().mockResolvedValue({
        data: [{ event_name: "rapide_swipe_like", place_id: "cha", metadata: {}, created_at: "2026-12-19T14:10:00Z" }],
      }),
    };
    mockFrom.mockReturnValue(query);
    expect((await loadPalaisUserSignals("moi")).swipes).toEqual([]);
    expect(mockFrom).not.toHaveBeenCalled();
    expect((await loadPalaisUserSignals("moi")).swipes).toEqual([]);
    expect((await loadPalaisUserSignals("moi")).swipes).toHaveLength(1);
    expect(query.eq).toHaveBeenCalledWith("spawter_id", "moi");
  });
  it("garde les réponses franches du calibrage et les swipes, avec le lieu", () => {
    const parsed = parseUserSignals([
      { event_name: "calibration_answered", place_id: null, metadata: { axis: "maquis_table", direction: "neg", value: -0.4, skipped: false }, created_at: "a" },
      { event_name: "calibration_answered", place_id: null, metadata: { axis: "maquis_table", value: null, skipped: true, direction: "neutral" }, created_at: "b" },
      { event_name: "rapide_swipe_like", place_id: null, metadata: { place_id: "cha" }, created_at: "c" },
      { event_name: "rapide_swipe_pass", place_id: "maquis", metadata: {}, created_at: "d" },
      { event_name: "rapide_swipe_like", place_id: null, metadata: null, created_at: "e" },
    ]);
    expect(parsed.calibration).toEqual([{ axis: "maquis_table", direction: "neg", at: "a" }]);
    expect(parsed.swipes).toEqual([{ place_id: "cha", direction: "like", at: "c" }, { place_id: "maquis", direction: "pass", at: "d" }]);
  });
});
