const mockFrom = jest.fn();
const mockRpc = jest.fn();
jest.mock("../supabase", () => ({ supabase: { from: (...a: unknown[]) => mockFrom(...a), rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../data-source", () => ({ isSupabaseConfigured: true }));

import { fetchRoute, freshnessReportsAvailable, readHoursFreshness, resetFreshnessCacheForTest, submitFreshnessReport } from "../place-freshness";

/** Une chaîne PostgREST qui rend `result` à la fin (maybeSingle, ou abortSignal pour un head). */
function chain(result: unknown) {
  const c: Record<string, unknown> = {};
  for (const k of ["select", "eq", "limit"]) c[k] = jest.fn(() => c);
  c.abortSignal = jest.fn(() => Object.assign(Promise.resolve(result), c));
  c.maybeSingle = jest.fn(() => Promise.resolve(result));
  return c;
}

beforeEach(() => {
  jest.clearAllMocks();
  resetFreshnessCacheForTest();
});

describe("horaires datés, lus à part", () => {
  it("rend la date et la source quand la base les a", async () => {
    mockFrom.mockReturnValue(chain({ data: { hours_confirmed_at: "2026-12-06T10:00:00Z", hours_source: "equipe" }, error: null }));
    expect(await readHoursFreshness("lieu")).toEqual({ confirmedAt: "2026-12-06T10:00:00Z", source: "equipe" });
    expect(mockFrom).toHaveBeenCalledWith("places");
  });
  it("se tait tant que la migration 0103 n'est pas appliquée (colonne absente)", async () => {
    mockFrom.mockReturnValue(chain({ data: null, error: { code: "42703", message: "column places.hours_confirmed_at does not exist" } }));
    expect(await readHoursFreshness("lieu")).toBeNull();
  });
  it("ignore une source inconnue ou une date absente", async () => {
    mockFrom.mockReturnValue(chain({ data: { hours_confirmed_at: null, hours_source: null }, error: null }));
    expect(await readHoursFreshness("a")).toBeNull();
    mockFrom.mockReturnValue(chain({ data: { hours_confirmed_at: "2026-12-06T10:00:00Z", hours_source: "voisin" }, error: null }));
    expect(await readHoursFreshness("b")).toBeNull();
  });
});

describe("signalement", () => {
  it("n'est proposé que si la table existe et se lit", async () => {
    mockFrom.mockReturnValue(chain({ data: null, error: { code: "42P01", message: "relation does not exist" } }));
    expect(await freshnessReportsAvailable()).toBe(false);
    mockFrom.mockReturnValue(chain({ data: null, error: null, count: null }));
    expect(await freshnessReportsAvailable()).toBe(true);
    expect(mockFrom).toHaveBeenLastCalledWith("place_freshness_reports");
  });
  it("exige l'accusé de réception du serveur", async () => {
    mockRpc.mockReturnValue({ abortSignal: () => Promise.resolve({ data: "id-1", error: null }) });
    expect(await submitFreshnessReport("id-1", "lieu", "ferme")).toBe("id-1");
    expect(mockRpc).toHaveBeenCalledWith("report_place_freshness", { p_id: "id-1", p_place_id: "lieu", p_kind: "ferme" });
    mockRpc.mockReturnValue({ abortSignal: () => Promise.resolve({ data: null, error: null }) });
    await expect(submitFreshnessReport("id-1", "lieu", "ferme")).rejects.toThrow("missing_receipt");
    mockRpc.mockReturnValue({ abortSignal: () => Promise.resolve({ data: null, error: { message: "report_rate_limit" } }) });
    await expect(submitFreshnessReport("id-2", "lieu", "prix")).rejects.toThrow("report_rate_limit");
  });
});

describe("tracé", () => {
  const from = { lat: 5.3, lng: -4 }, to = { lat: 5.2875, lng: -3.98 };
  const realFetch = global.fetch;
  afterEach(() => { global.fetch = realFetch; });
  it("sans service d'itinéraire, aucune requête et aucun trait", async () => {
    global.fetch = jest.fn();
    expect(await fetchRoute(from, to, null)).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });
  it("rend le tracé du service, ou rien s'il échoue", async () => {
    const body = { code: "Ok", routes: [{ duration: 300, distance: 2500, geometry: { type: "LineString", coordinates: [[-4, 5.3], [-3.98, 5.2875]] } }] };
    global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(body) })) as unknown as typeof fetch;
    expect(await fetchRoute(from, to, "https://osrm.example.test")).toMatchObject({ coordinates: [[-4, 5.3], [-3.98, 5.2875]] });
    expect((global.fetch as jest.Mock).mock.calls[0][0]).toBe("https://osrm.example.test/route/v1/driving/-4,5.3;-3.98,5.2875?overview=full&geometries=geojson");
    global.fetch = jest.fn(() => Promise.resolve({ ok: false, json: () => Promise.resolve({}) })) as unknown as typeof fetch;
    expect(await fetchRoute(from, to, "https://osrm.example.test")).toBeNull();
    global.fetch = jest.fn(() => Promise.reject(new Error("offline"))) as unknown as typeof fetch;
    expect(await fetchRoute(from, to, "https://osrm.example.test")).toBeNull();
  });
});
