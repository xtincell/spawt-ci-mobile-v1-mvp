import { z } from "zod";
import { isSupabaseConfigured } from "./data-source";
import { withReadTimeout } from "./data-read-error";

const schema = z.object({
  name: z.string(), area: z.string(), place_id: z.string().uuid(), place_name: z.string(),
});
export type DirectoryLink = z.infer<typeof schema>;
export interface DirectorySpawt { id: string; name: string }

/** Spawts publiés liés aux lignes du répertoire (vue 0117).
 * Sans la vue, ou en cas d'échec, le répertoire reste lisible sans lien. */
export async function listDirectoryLinks(): Promise<DirectoryLink[]> {
  if (!isSupabaseConfigured) return [];
  try {
    const { supabase } = await import("./supabase");
    const query = supabase.from("directory_place_links").select("name,area,place_id,place_name").limit(2000);
    const { data, error } = await withReadTimeout("directory_links", signal => query.abortSignal(signal));
    if (error) return [];
    return z.array(schema).catch([]).parse(data ?? []);
  } catch {
    return [];
  }
}

/** Clé d'une ligne : même normalisation que la recherche du répertoire. */
export type Normalize = (text: string) => string;

/** Associe chaque ligne « Nom — Zone » à ses spawts. Le nom seul ne suffit
 * que s'il ne désigne qu'une seule ligne liée, pour ne pas ouvrir le mauvais lieu. */
export function linkIndex(links: readonly DirectoryLink[], normalize: Normalize) {
  const byLine = new Map<string, DirectorySpawt[]>();
  const byName = new Map<string, Map<string, DirectorySpawt[]>>();
  for (const link of links) {
    const spawt = { id: link.place_id, name: link.place_name };
    const lineKey = normalize(link.area ? link.name + " — " + link.area : link.name);
    const line = byLine.get(lineKey) ?? [];
    if (!line.some(s => s.id === spawt.id)) line.push(spawt);
    byLine.set(lineKey, line);
    const nameKey = normalize(link.name);
    const lines = byName.get(nameKey) ?? new Map<string, DirectorySpawt[]>();
    lines.set(lineKey, line);
    byName.set(nameKey, lines);
  }
  return (title: string, name: string): DirectorySpawt[] => {
    const exact = byLine.get(normalize(title));
    if (exact) return exact;
    const lines = byName.get(normalize(name));
    return lines && lines.size === 1 ? [...lines.values()][0] ?? [] : [];
  };
}
