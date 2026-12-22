import { z } from "zod";
import { isSupabaseConfigured } from "./data-source";
import { DataReadError, withReadTimeout } from "./data-read-error";

const schema = z.object({
  name: z.string(), area: z.string(), place_id: z.string().uuid(), place_name: z.string(),
});
export type DirectoryLink = z.infer<typeof schema>;
export interface DirectorySpawt { id: string; name: string }

/** Spawts publiés liés aux lignes du répertoire (vue 0117).
 * Une ancienne base permet encore de planifier. Une coupure permet de réessayer. */
export async function listDirectoryLinks(): Promise<DirectoryLink[]> {
  if (!isSupabaseConfigured) return [];
  const { supabase } = await import("./supabase");
  const query = supabase.from("directory_place_links").select("name,area,place_id,place_name").limit(2000);
  const { data, error } = await withReadTimeout("directory_links", signal => query.abortSignal(signal));
  if (error?.code === "PGRST205" || error?.code === "42P01") return [];
  if (error || !Array.isArray(data)) throw new DataReadError("directory_links");
  const links: DirectoryLink[] = [];
  for (const row of data) {
    const parsed = schema.safeParse(row);
    if (parsed.success) links.push(parsed.data);
  }
  return links;
}

/** Clé d'une ligne : même normalisation que la recherche du répertoire. */
export type Normalize = (text: string) => string;

/** Associe chaque ligne « Nom — Zone » à ses spawts. Le nom seul ne suffit
 * que s'il ne désigne qu'une seule ligne liée, pour ne pas ouvrir le mauvais lieu. */
export function linkIndex(links: readonly DirectoryLink[], normalize: Normalize) {
  const byName = new Map<string, Map<string, DirectorySpawt[]>>();
  for (const link of links) {
    const spawt = { id: link.place_id, name: link.place_name };
    const lineKey = normalize(link.area ? link.name + " — " + link.area : link.name);
    const nameKey = normalize(link.name);
    const lines = byName.get(nameKey) ?? new Map<string, DirectorySpawt[]>();
    const line = lines.get(lineKey) ?? [];
    if (!line.some(s => s.id === spawt.id)) line.push(spawt);
    lines.set(lineKey, line);
    byName.set(nameKey, lines);
  }
  return (title: string, name: string, uniqueArea = true): DirectorySpawt[] => {
    const nameKey = normalize(name);
    const lines = byName.get(nameKey);
    if (!lines) return [];
    const lineKey = normalize(title);
    const exact = lines.get(lineKey);
    if (exact) return exact;
    // Le nom seul ne peut jamais contredire deux zones renseignées.
    if (lines.size !== 1) return [];
    if (lineKey === nameKey) return [...lines.values()][0] ?? [];
    return uniqueArea ? lines.get(nameKey) ?? [] : [];
  };
}
