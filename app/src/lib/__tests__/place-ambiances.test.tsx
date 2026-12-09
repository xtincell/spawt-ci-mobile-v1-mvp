// Bêta 1 — lecture des ambiances (vue public_place_ambiances, 0102), qui échoue en douceur.
import TestRenderer, { act } from "react-test-renderer";

interface MockResponse {
  data: unknown;
  error: { message: string } | null;
}
const mockPages: MockResponse[] = [];
const mockRanges: [number, number][] = [];
jest.mock("../data-source", () => ({ isSupabaseConfigured: true }));
jest.mock("../supabase", () => ({
  supabase: {
    from: jest.fn(() => {
      const b: Record<string, unknown> = {};
      const chain = () => jest.fn(() => b);
      b.select = chain();
      b.order = chain();
      b.abortSignal = chain();
      b.range = jest.fn((from: number, to: number) => {
        mockRanges.push([from, to]);
        return b;
      });
      b.then = (resolve: (v: MockResponse) => unknown) =>
        resolve(mockPages.shift() ?? { data: null, error: { message: "relation does not exist" } });
      return b;
    }),
  },
}));

import { groupAmbianceRows, listPlaceAmbiances, usePlaceAmbiances } from "../place-ambiances";
import type { PlaceAmbianceMap } from "../ambiance-filters";

beforeEach(() => {
  mockPages.length = 0;
  mockRanges.length = 0;
});

describe("regrouper les lignes de la vue", () => {
  it("par lieu, sans doublon ; codes inconnus, « ferme-tard » et lignes illisibles ignorés", () => {
    expect(
      groupAmbianceRows([
        { place_id: "a", ambiance: "terrasse" },
        { place_id: "a", ambiance: "terrasse" },
        { place_id: "a", ambiance: "calme" },
        { place_id: "b", ambiance: "ferme-tard" },
        { place_id: "b", ambiance: "karaoke" },
        { place_id: "", ambiance: "calme" },
        { ambiance: "calme" },
        null,
        { place_id: "c", ambiance: "maquis", source: "avis", votes: 2 },
      ]),
    ).toEqual({ a: ["terrasse", "calme"], c: ["maquis"] });
  });
});

describe("listPlaceAmbiances", () => {
  it("lit la vue page par page jusqu'à la dernière", async () => {
    const full = Array.from({ length: 1000 }, (_, i) => ({ place_id: `p${i}`, ambiance: "terrasse" }));
    mockPages.push({ data: full, error: null }, { data: [{ place_id: "z", ambiance: "calme" }], error: null });
    const map = await listPlaceAmbiances();
    expect(mockRanges).toEqual([[0, 999], [1000, 1999]]);
    expect(Object.keys(map)).toHaveLength(1001);
    expect(map.z).toEqual(["calme"]);
  });

  it("une vue absente (0102 pas appliquée) est une erreur de lecture, pas une liste vide", async () => {
    await expect(listPlaceAmbiances()).rejects.toMatchObject({ name: "DataReadError" });
  });
});

describe("usePlaceAmbiances", () => {
  let seen: PlaceAmbianceMap | undefined;
  function Probe({ enabled }: { enabled: boolean }) {
    seen = usePlaceAmbiances(enabled);
    return null;
  }

  it("drapeau éteint : aucune lecture", async () => {
    await act(async () => {
      TestRenderer.create(<Probe enabled={false} />);
    });
    expect(mockRanges).toEqual([]);
    expect(seen).toEqual({});
  });

  it("vue absente : l'écran reste entier, sans ambiance", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    await act(async () => {
      TestRenderer.create(<Probe enabled />);
    });
    expect(seen).toEqual({});
    warn.mockRestore();
  });

  it("vue présente : les ambiances arrivent", async () => {
    mockPages.push({ data: [{ place_id: "a", ambiance: "tete-a-tete" }], error: null });
    await act(async () => {
      TestRenderer.create(<Probe enabled />);
    });
    expect(seen).toEqual({ a: ["tete-a-tete"] });
  });
});
