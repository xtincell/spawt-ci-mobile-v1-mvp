export interface CollectionByline {
  author_kind?: "redaction" | "equipe" | "partenaire";
  author_label?: string;
}

export function publicCollectionByline(row: Record<string, unknown>): CollectionByline | null {
  if (row.access !== undefined && row.access !== "free") return null;
  const label = typeof row.author_label === "string" ? row.author_label.trim() : "";
  if (row.author_kind === "equipe" || row.author_kind === "partenaire") {
    return label ? { author_kind: row.author_kind, author_label: label } : null;
  }
  if (row.author_kind !== undefined && row.author_kind !== "redaction") return null;
  return label ? { author_kind: "redaction", author_label: label } : {};
}

/** Une base locale amorcée avant l'ajout des colonnes ne contient que des carnets gratuits. */
export async function queryFreeCollections<T extends { error: { code: string } | null }>(
  query: (withAccessColumns: boolean) => PromiseLike<T>,
): Promise<T> {
  const result = await query(true);
  return result.error?.code === "42703" ? await query(false) : result;
}
