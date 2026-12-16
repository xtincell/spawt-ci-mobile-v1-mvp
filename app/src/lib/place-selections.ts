import { z } from "zod";
import { isSupabaseConfigured } from "./data-source";
import { publicCollectionByline, queryFreeCollections, type CollectionByline } from "./collection-publication";
import { DataReadError, withReadTimeout } from "./data-read-error";

const selection = z.object({
  id: z.string(), slug: z.string().min(1), title_key: z.string().min(1),
  subtitle_key: z.string().nullable(), cover_url: z.string().url().nullable().catch(null),
});
export type PlaceSelection = z.infer<typeof selection> & CollectionByline;

export async function getPlaceSelections(placeId: string): Promise<PlaceSelection[]> {
  if (!isSupabaseConfigured) return [];
  const { supabase } = await import("./supabase");
  const { data, error } = await queryFreeCollections(newSchema =>
    withReadTimeout("place_selections", signal => {
      const metadata = newSchema ? "author_kind,author_label,access," : "";
      const query = supabase.from("explore_collections")
        .select(metadata + "id,slug,title_key,subtitle_key,cover_url,explore_items!inner(place_id)")
        .eq("is_published", true).eq("explore_items.place_id", placeId);
      return (newSchema ? query.eq("access", "free") : query)
        .order("sort_order", { ascending: true }).abortSignal(signal);
    }),
  );
  if (error) throw new DataReadError("place_selections");
  return (data ?? []).flatMap(row => {
    const parsed = selection.safeParse(row);
    const byline = publicCollectionByline(row as unknown as Record<string, unknown>);
    return parsed.success && byline ? [{ ...parsed.data, ...byline }] : [];
  });
}
