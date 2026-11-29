import { z } from "zod";
import { isSupabaseConfigured } from "./data-source";
import { DataReadError, withReadTimeout } from "./data-read-error";

const page = z.object({
  image_url: z.string().url().refine(url => url.startsWith("https://")),
  label: z.string().nullish(),
});
const document = z.object({
  id: z.string(), place_id: z.string(), title: z.string(), kind: z.enum(["image", "pdf"]),
  pages: z.array(page).min(1), observed_on: z.string().nullish(), source_label: z.string().nullish(),
});
export type MenuDocument = z.infer<typeof document>;

export async function readMenuDocuments(placeId: string): Promise<MenuDocument[]> {
  if (!isSupabaseConfigured) return [];
  const { supabase } = await import("./supabase");
  const { data, error } = await withReadTimeout("place_menu_documents", signal =>
    supabase.from("public_place_menu_documents")
      .select("id,place_id,title,kind,pages,observed_on,source_label")
      .eq("place_id", placeId).order("title").order("id").abortSignal(signal));
  if (error) throw new DataReadError("place_menu_documents");
  const result = z.array(document).safeParse(data);
  if (!result.success) throw new DataReadError("place_menu_documents", "invalid_data");
  return result.data;
}
