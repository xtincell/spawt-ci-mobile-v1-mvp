import { publicCollectionByline, queryFreeCollections } from "../collection-publication";

it("lit la signature gratuite telle qu’elle a été saisie", () => {
  expect(publicCollectionByline({ access: "free", author_kind: "equipe", author_label: "  La sélection du jour  " }))
    .toEqual({ author_kind: "equipe", author_label: "La sélection du jour" });
  expect(publicCollectionByline({ access: "free", author_kind: "partenaire" })).toBeNull();
  expect(publicCollectionByline({ access: "free", author_kind: "inconnu", author_label: "Nom" })).toBeNull();
});

it("exclut les carnets payants et lit les anciens carnets sans colonnes de signature", () => {
  expect(publicCollectionByline({ access: "paid", author_kind: "partenaire", author_label: "Nom" })).toBeNull();
  expect(publicCollectionByline({ slug: "ancien-carnet" })).toEqual({});
});

it("ne relance la lecture sans les colonnes d’accès que si elles sont absentes", async () => {
  const missing = jest.fn(async (newSchema: boolean) => ({ error: newSchema ? { code: "42703" } : null }));
  expect(await queryFreeCollections(missing)).toEqual({ error: null });
  expect(missing.mock.calls).toEqual([[true], [false]]);

  const forbidden = jest.fn(async () => ({ error: { code: "42501" } }));
  expect(await queryFreeCollections(forbidden)).toEqual({ error: { code: "42501" } });
  expect(forbidden).toHaveBeenCalledTimes(1);
});
