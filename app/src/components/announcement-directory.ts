import type { Announcement } from "../lib/announcements";
import { directoryIdeas, searchable } from "../lib/vacation";
import { linkIndex, type DirectoryLink, type DirectorySpawt } from "../lib/directory-links";

export function partNumber(article: Announcement) {
  const match = /^Non confirmé\s*·\s*Répertoire des sorties\s*\((\d+)\/(\d+)\)\s*$/i.exec(article.title);
  return match ? { number: Number(match[1]), total: Number(match[2]) } : null;
}

export function linkedPart(article: Announcement) {
  if (!partNumber(article)) return;
  const id = /^\/actualites\/([^/?#]+)(?:[?#].*)?$/.exec(article.deep_link ?? "")?.[1];
  return id && id !== article.id ? id : undefined;
}

// Seuls deux lots réciproques d'une même publication forment un seul répertoire.
// Une annonce ordinaire reste un article, même si elle renvoie à une liste.
export function directoryPair(article: Announcement, rows: readonly Announcement[]) {
  const part = partNumber(article);
  const id = linkedPart(article);
  if (!part || !id || part.total !== 2) return;
  const other = rows.find(row => row.id === id);
  if (!other || linkedPart(other) !== article.id || partNumber(other)?.total !== 2 ||
    partNumber(other)?.number !== 3 - part.number) return;
  return other;
}

export interface DirectoryEntry {
  title: string;
  articleId: string;
  name: string;
  area: string;
  key: string;
  /** Spawts publiés liés à la ligne (0117). Vide tant que rien n'est relié. */
  spawts?: DirectorySpawt[];
}
export const normalize = (text: string) => searchable(text).replace(/[-–—’'.,:]/g, " ").replace(/\s+/g, " ").trim();

export function directoryRows(articles: readonly Announcement[]): DirectoryEntry[] {
  return directoryIdeas(articles).map(idea => {
    // Les zones composites sont des libellés fournis par la rédaction.
    // Un nom seul n'indique ni commune, ni établissement référencé sur la carte.
    const separator = idea.title.indexOf(" — ");
    const name = separator < 0 ? idea.title : idea.title.slice(0, separator).trim();
    const area = separator < 0 ? "" : idea.title.slice(separator + 3).trim();
    return { ...idea, name, area, key: normalize(idea.title) };
  });
}

export function withSpawts(entries: readonly DirectoryEntry[], links: readonly DirectoryLink[]): DirectoryEntry[] {
  if (!links.length) return [...entries];
  const find = linkIndex(links, normalize);
  // Une fiche sans zone ne doit pas être attribuée à plusieurs quartiers homonymes.
  const areas = new Map<string, Set<string>>();
  for (const row of entries) {
    if (!row.area) continue;
    const key = normalize(row.name);
    const zones = areas.get(key) ?? new Set<string>();
    zones.add(normalize(row.area));
    areas.set(key, zones);
  }
  return entries.map(row => ({
    ...row, spawts: find(row.title, row.name, (areas.get(normalize(row.name))?.size ?? 0) <= 1),
  }));
}

export function matchingEntries(entries: readonly DirectoryEntry[], search: string, zone: string | null) {
  const terms = normalize(search).split(" ").filter(Boolean);
  return entries.filter(row => (zone === null || row.area === zone) && terms.every(term => row.key.includes(term)));
}

export function directoryGroups(rows: readonly Announcement[]) {
  const grouped = new Set<string>();
  const result: { article: Announcement; partner?: Announcement; entries: DirectoryEntry[] }[] = [];
  for (const row of rows) {
    if (grouped.has(row.id)) continue;
    const pair = directoryPair(row, rows);
    if (pair && directoryRows([row]).length && directoryRows([pair]).length) {
      const [article, partner] = partNumber(pair)?.number === 1 ? [pair, row] as const : [row, pair] as const;
      grouped.add(pair.id);
      result.push({ article, partner, entries: directoryRows([article, partner]) });
    } else {
      result.push({ article: row, entries: directoryRows([row]) });
    }
  }
  return result;
}
