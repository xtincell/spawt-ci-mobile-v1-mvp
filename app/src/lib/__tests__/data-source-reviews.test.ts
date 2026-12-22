// Story 4.9 — AC #1 + AC #7 : `listReviewsForPlaceFromSupabase`.
//
// Depuis la migration 0066, la lecture passe par la VUE `public_reviews` et
// non plus par la table `spawt_checkin` : celle-ci porte la position du
// spawter et l'horodatage de son passage, et la policy qui la rendait publique
// ouvrait ses 30 colonnes à `anon`. La vue ne rend que les colonnes
// affichables et joint l'auteur côté serveur — donc plus de relation
// embarquée à aplatir.
//
// Ces tests verrouillent les deux choses qui comptent : on lit bien la vue
// (jamais la table), et l'auteur arrive à plat.

type MockBuilder = {
  select: jest.Mock;
  eq: jest.Mock;
  not: jest.Mock;
  order: jest.Mock;
  limit: jest.Mock;
  range: jest.Mock;
  ilike: jest.Mock;
};

interface MockResponse {
  data: unknown[] | null;
  error: { message: string } | null;
}

// Préfixe `mock` requis par jest pour pouvoir hoister `jest.mock()` au top et
// référencer ces variables depuis la factory.
const mockOnce: MockResponse[] = [];
let mockResponse: MockResponse = { data: [], error: null };
const mockCalls: { kind: string; args: unknown[] }[] = [];

function mockMakeBuilder(): MockBuilder {
  const b: Partial<MockBuilder> = {};
  b.select = jest.fn((...args: unknown[]) => {
    mockCalls.push({ kind: "select", args });
    return b as MockBuilder;
  });
  b.eq = jest.fn((...args: unknown[]) => {
    mockCalls.push({ kind: "eq", args });
    return b as MockBuilder;
  });
  b.not = jest.fn((...args: unknown[]) => {
    mockCalls.push({ kind: "not", args });
    return b as MockBuilder;
  });
  b.order = jest.fn((...args: unknown[]) => {
    mockCalls.push({ kind: "order", args });
    return b as MockBuilder;
  });
  // `limit` est le terminateur de chaîne — il déclenche la résolution.
  b.limit = jest.fn((...args: unknown[]) => {
    mockCalls.push({ kind: "limit", args });
    return Promise.resolve(mockOnce.shift() ?? mockResponse);
  });
  b.ilike = jest.fn((...args: unknown[]) => {
    mockCalls.push({ kind: "ilike", args });
    return b as MockBuilder;
  });
  b.range = jest.fn((...args: unknown[]) => {
    mockCalls.push({ kind: "range", args });
    return Promise.resolve(mockOnce.shift() ?? mockResponse);
  });
  return b as MockBuilder;
}

jest.mock("../supabase", () => ({
  supabase: {
    from: jest.fn((..._args: unknown[]) => mockMakeBuilder()),
  },
}));

import { listReviewsForPlaceFromSupabase } from "../data-source.supabase";

describe("listReviewsForPlaceFromSupabase — Story 4.9 AC #1", () => {
  beforeEach(() => {
    mockCalls.length = 0;
    mockResponse = { data: [], error: null };
  });

  it("mappe les rows Supabase (relation objet) vers PlaceReview", async () => {
    mockResponse = {
      data: [
        {
          id: "r1",
          spawter_id: "s1",
          note_etoiles: 5,
          texte_avis: "Top",
          created_at: "2025-12-01T10:00:00Z",
          is_seed: true,
          photos: ["https://x/p1.jpg", "https://x/p2.jpg"],
           display_name: "Stéphanie", avatar_url: "https://x/y.jpg" ,
        },
      ],
      error: null,
    };
    const out = await listReviewsForPlaceFromSupabase("place-1", 5);
    expect(out).toEqual([
      {
        id: "r1",
        spawter_id: "s1",
        spawter_display_name: "Stéphanie",
        spawter_avatar_url: "https://x/y.jpg",
        note_etoiles: 5,
        texte_avis: "Top",
        photos: ["https://x/p1.jpg", "https://x/p2.jpg"],
        created_at: "2025-12-01T10:00:00Z",
        is_seed: true,
      },
    ]);
  });

  it("mappe un avis sans texte ni avatar", async () => {
    mockResponse = {
      data: [
        {
          id: "r2",
          spawter_id: "s2",
          note_etoiles: 4,
          texte_avis: null,
          created_at: "2025-11-01T08:00:00Z",
          is_seed: false,
          photos: [],
           display_name: "Kidam", avatar_url: null ,
        },
      ],
      error: null,
    };
    const out = await listReviewsForPlaceFromSupabase("place-1", 5);
    expect(out).toHaveLength(1);
    expect(out[0]?.spawter_display_name).toBe("Kidam");
    expect(out[0]?.spawter_avatar_url).toBeNull();
  });

  // La vue joint l'auteur en SQL, donc un `display_name` manquant ne devrait
  // pas arriver — mais un avis affiché sans auteur serait pire qu'un avis
  // absent, alors on garde le garde-fou et on le teste.
  it("drope les avis sans auteur", async () => {
    mockResponse = {
      data: [
        {
          id: "r-bad",
          spawter_id: "s-bad",
          note_etoiles: 3,
          texte_avis: "x",
          created_at: "2025-10-01T08:00:00Z",
          is_seed: false,
          photos: [],
          display_name: null,
        },
        {
          id: "r-ok",
          spawter_id: "s-ok",
          note_etoiles: 4,
          texte_avis: "y",
          created_at: "2025-10-01T08:00:00Z",
          is_seed: false,
          photos: [],
           display_name: "OK", avatar_url: null ,
        },
      ],
      error: null,
    };
    const out = await listReviewsForPlaceFromSupabase("place-1", 5);
    expect(out).toHaveLength(1);
    expect(out[0]?.id).toBe("r-ok");
  });

  it("signale l’erreur réseau au lieu de simuler une liste vide", async () => {
    mockResponse = { data: null, error: { message: "boom" } };
    await expect(listReviewsForPlaceFromSupabase("place-1", 5)).rejects.toThrow();
  });

  it("retourne [] si data null sans erreur", async () => {
    mockResponse = { data: null, error: null };
    const out = await listReviewsForPlaceFromSupabase("place-1", 5);
    expect(out).toEqual([]);
  });

  it("appelle Supabase avec le tri qualité-puis-fraîcheur et limit", async () => {
    mockResponse = { data: [], error: null };
    await listReviewsForPlaceFromSupabase("place-42", 3);
    // L'auteur arrive à plat : la vue a fait la jointure.
    const select = mockCalls.find((c) => c.kind === "select");
    expect(select?.args[0]).toContain("display_name");
    expect(select?.args[0]).not.toContain("spawters_public");
    // eq sur place_id avec la valeur transmise.
    const eq = mockCalls.find((c) => c.kind === "eq");
    expect(eq?.args).toEqual(["place_id", "place-42"]);
    // Plus de filtre `note_etoiles is not null` : la vue le porte déjà.
    expect(mockCalls.find((c) => c.kind === "not")).toBeUndefined();
    // 2 orders : note_etoiles desc puis created_at desc.
    const orders = mockCalls.filter((c) => c.kind === "order");
    expect(orders).toHaveLength(2);
    expect(orders[0]?.args[0]).toBe("note_globale");
    expect(orders[1]?.args[0]).toBe("created_at");
    // limit transmis intact.
    const limit = mockCalls.find((c) => c.kind === "limit");
    expect(limit?.args[0]).toBe(3);
  });

  it("normalise avatar_url vide → null", async () => {
    mockResponse = {
      data: [
        {
          id: "r3",
          spawter_id: "s3",
          note_etoiles: 4,
          texte_avis: null,
          created_at: "2025-12-01T10:00:00Z",
          is_seed: false,
          photos: [],
           display_name: "X", avatar_url: "" ,
        },
      ],
      error: null,
    };
    const out = await listReviewsForPlaceFromSupabase("place-1", 5);
    expect(out[0]?.spawter_avatar_url).toBeNull();
  });
});

it("cherche sur la vue publique entière puis pagine avec un ordre stable", async () => {
  mockCalls.length = 0;
  mockResponse = {data: [], error: null};
  await listReviewsForPlaceFromSupabase("IN", 25, {order: "recent", offset: 24, search: "brunch_20%"});
  expect(mockCalls).toContainEqual({kind: "eq", args: ["place_id", "IN"]});
  expect(mockCalls).toContainEqual({kind: "ilike", args: ["texte_avis", "%brunch\\_20\\%%"]});
  expect(mockCalls.filter(c => c.kind === "order").map(c => c.args[0])).toEqual(["created_at","id"]);
  expect(mockCalls).toContainEqual({kind: "range", args: [24, 48]});
});

it("ne lit que les produits publics et garde une seule visite pour deux notes de goût", async () => {
  mockCalls.length = 0;
  const review_products = [{ id: null, name: "Corn Dog", rating: 5, comment: "Croustillant" }, { id: null, name: "Thé", rating: 4 }];
  mockResponse = { data: [{ id: "r", spawter_id: "s", display_name: "Rose", note_etoiles: 4, note_cuisine: 4.5,
    note_cadre: 4, note_service: 3, review_products, consumed_products: [{ name: "Privé" }] }], error: null };
  const rows = await listReviewsForPlaceFromSupabase("place", 5);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ review_products, note_globale: 3.8 });
  expect(JSON.stringify(rows)).not.toContain("Privé");
  const columns = mockCalls.find(c => c.kind === "select")!.args[0];
  expect(columns).toContain("review_products");
  expect(columns).not.toContain("consumed_products");
});

it("relit la même page sans les produits si la colonne manque sur un ancien serveur", async () => {
  mockCalls.length = 0;
  mockOnce.push({ data: null, error: { message: "column review_products does not exist" } });
  mockResponse = { data: [{ id: "r", display_name: "Rose", note_etoiles: 4 }], error: null };
  const rows = await listReviewsForPlaceFromSupabase("place", 25, { order: "recent", offset: 24, search: "bon" });
  expect(rows).toHaveLength(1);
  const columns = mockCalls.filter(c => c.kind === "select");
  expect(columns).toHaveLength(2);
  expect(columns[1]!.args[0]).not.toContain("review_products");
  expect(mockCalls.filter(c => c.kind === "range").map(c => c.args)).toEqual([[24,48],[24,48]]);
  expect(mockCalls.filter(c => c.kind === "ilike")).toHaveLength(2);
});

it("garde les produits quand seule la marque d'auteur manque (base sans 0116)", async () => {
  mockCalls.length = 0;
  mockOnce.push({ data: null, error: { message: "column public_reviews.is_team does not exist" } });
  mockResponse = { data: [{ id: "r", display_name: "Rose", note_etoiles: 4 }], error: null };
  await listReviewsForPlaceFromSupabase("place", 25);
  const columns = mockCalls.filter(c => c.kind === "select");
  expect(columns).toHaveLength(2);
  expect(columns[0]!.args[0]).toContain("is_team, displayed_title");
  expect(columns[1]!.args[0]).toContain("review_products");
  expect(columns[1]!.args[0]).not.toContain("is_team");
});

it("lit la marque équipe et le titre affiché de l'auteur", async () => {
  mockCalls.length = 0;
  mockResponse = { data: [
    { id: "a", display_name: "Alexandre", note_etoiles: 4, is_team: true, displayed_title: "title.archetype.braise" },
    { id: "b", display_name: "Rose", note_etoiles: 4, is_team: false, displayed_title: "titre.inconnu" },
  ], error: null };
  const rows = await listReviewsForPlaceFromSupabase("place", 25);
  expect(rows[0]).toMatchObject({ spawter_is_team: true, spawter_title_key: "title.archetype.braise" });
  expect(rows[1]!.spawter_is_team).toBeUndefined();
  expect(rows[1]!.spawter_title_key).toBeUndefined();
});
