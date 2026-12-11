// La Bande de la bêta 2 (drapeau `beta-social`) : logique pure, sans I/O.
//
// Maquette validée : `Validation locale fiche SPAWT\Beta 1\ecrans-bande.js` (fil, avis complet, page
// d'un Spawter, décider ensemble, voix de ta commune, choix du Chat, inviter). Drapeau éteint, la Bande
// reste celle de la 1.1.11 (63) ; rien ici n'est lu.
//
// Ce module ne lit rien : il ordonne, filtre et compare ce que la base a déjà donné. Les lectures
// (et leurs échecs en douceur, tant que la migration 0106 n'est pas appliquée) sont dans
// `bande-social-data.ts`.

import { AXIS_KNOWN, SCORE_CONFIDENCE } from "./palais-clair";
import { PALAIS_AXES, type PalaisAxis } from "../types/palais";

export const BETA_SOCIAL_FLAG = "beta-social";

// ── « D'accord avec toi sur N axes sur 5 » ─────────────────────────────────

/** Ce qu'il faut d'un Palais pour le comparer : ses cinq axes et sa confiance. */
export type PalaisForAccord = {
  [K in PalaisAxis as `axe_${K}`]: number;
} & { confidence_score: number };

export interface AccordAxis {
  axis: PalaisAxis;
  /** Le pôle commun : « neg » = Racines, Tanière, Exigeant, Foule, Maquis ; « pos » = l'autre. */
  pole: "neg" | "pos";
}

/** Un axe se lit dès 0,1 (comme la lecture du Palais) ; sous ce seuil, « Entre les deux ». */
const net = (value: number): boolean => Number.isFinite(value) && Math.abs(value) >= AXIS_KNOWN;

/**
 * Les axes sur lesquels deux Spawters sont d'accord : les deux lectures sont nettes (|v| ≥ 0,1) et du
 * même côté. `null` = pas de comparaison : un des deux Palais manque ou n'est pas assez net (confiance
 * sous 0,3, le même seuil que le % pour toi sur la fiche). La migration 0106 fait le même calcul côté
 * serveur (`spawter_palais_accord`), pour ne jamais exposer le Palais de l'autre.
 */
export function palaisAccord(
  me: PalaisForAccord | null | undefined,
  other: PalaisForAccord | null | undefined,
  threshold = SCORE_CONFIDENCE,
): AccordAxis[] | null {
  if (!me || !other) return null;
  const confident = (p: PalaisForAccord) => Number.isFinite(p.confidence_score) && p.confidence_score >= threshold;
  if (!confident(me) || !confident(other)) return null;
  const out: AccordAxis[] = [];
  for (const axis of PALAIS_AXES) {
    const a = me[`axe_${axis}`];
    const b = other[`axe_${axis}`];
    if (net(a) && net(b) && Math.sign(a) === Math.sign(b)) out.push({ axis, pole: a > 0 ? "pos" : "neg" });
  }
  return out;
}

/** Relit la réponse du serveur : axes connus seulement, dans l'ordre du Palais, sans doublon. */
export function normalizeAccord(raw: unknown): AccordAxis[] | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { ready?: unknown; axes?: unknown };
  if (r.ready !== true) return null;
  const list = Array.isArray(r.axes) ? r.axes : [];
  const byAxis = new Map<PalaisAxis, AccordAxis>();
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const { axis, pole } = item as { axis?: unknown; pole?: unknown };
    if (!PALAIS_AXES.includes(axis as PalaisAxis) || (pole !== "neg" && pole !== "pos")) continue;
    if (!byAxis.has(axis as PalaisAxis)) byAxis.set(axis as PalaisAxis, { axis: axis as PalaisAxis, pole });
  }
  return PALAIS_AXES.flatMap((axis) => (byAxis.has(axis) ? [byAxis.get(axis)!] : []));
}

// ── Le fil ─────────────────────────────────────────────────────────────────

export type FilFilter = "all" | "review" | "coup";

export interface FilItemLike {
  kind: "review" | "coup";
  id: string;
  created_at: string;
  spawter_id?: string;
  place_id: string;
}

const time = (iso: string): number => {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : 0;
};

/**
 * L'ordre du fil : le plus récent d'abord (à égalité, l'identifiant), un seul avis par auteur et par
 * lieu (le plus récent : la note compte une fois par auteur), les coups de cœur tels quels. Aucun
 * compteur n'est calculé ici, ni ailleurs dans le fil.
 */
export function orderFil<T extends FilItemLike>(items: readonly T[], filter: FilFilter = "all"): T[] {
  const sorted = [...items].sort((a, b) => time(b.created_at) - time(a.created_at) || b.id.localeCompare(a.id));
  const seenReview = new Set<string>();
  const seenId = new Set<string>();
  const out: T[] = [];
  for (const item of sorted) {
    const key = `${item.kind}:${item.id}`;
    if (seenId.has(key)) continue;
    seenId.add(key);
    if (filter !== "all" && item.kind !== filter) continue;
    if (item.kind === "review" && item.spawter_id) {
      const author = `${item.spawter_id}:${item.place_id}`;
      if (seenReview.has(author)) continue;
      seenReview.add(author);
    }
    out.push(item);
  }
  return out;
}

/** Une note sur 5 à une décimale, avec la virgule : « 3,7 ». `null` hors de 1 à 5. */
export function formatNote(value: number | null | undefined): string | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 1 || value > 5) return null;
  return (Math.round(value * 10) / 10).toFixed(1).replace(".", ",");
}

/** La triple note n'apparaît que complète (cuisine, cadre, service), comme dans la 63. */
export function tripleNote(review: { note_cuisine?: number | null; note_cadre?: number | null; note_service?: number | null }):
  [number, number, number] | null {
  const parts = [review.note_cuisine, review.note_cadre, review.note_service];
  return parts.every((n) => typeof n === "number" && n >= 1 && n <= 5) ? (parts as [number, number, number]) : null;
}

/** Les mois abrégés et « 1er » viennent de fr.json : le module reste sans texte. */
export interface DateWords {
  months: readonly string[];
  first: string;
}

/** « 1er déc. », « 28 nov. » ; avec l'année : « 1er déc. 2026 ». Heure d'Abidjan (UTC). */
export function formatBandeDate(iso: string, words: DateWords, withYear = false): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const d = new Date(t);
  const day = d.getUTCDate();
  const month = words.months[d.getUTCMonth()] ?? "";
  const head = `${day === 1 ? words.first : String(day)} ${month}`.trim();
  return withYear ? `${head} ${d.getUTCFullYear()}` : head;
}

// ── Décider ensemble ───────────────────────────────────────────────────────

export const CHOICES_MIN = 2;
export const CHOICES_MAX = 4;

export interface EnvieCommune {
  place_id: string;
  /** Qui l'a dans ses envies, dans l'ordre des participants (toi d'abord). */
  who: string[];
}

export interface EnvieSections {
  /** Les envies en commun : au moins deux participants les ont enregistrées. */
  commun: EnvieCommune[];
  /** Puis celles de chaque autre participant, dans l'ordre où tu les as choisis. */
  others: { spawter_id: string; places: string[] }[];
  /** Puis les tiennes, s'il en reste. */
  mine: string[];
}

/**
 * Les envies à mettre au vote : en commun d'abord (les plus partagées en tête, puis l'ordre des
 * envies), puis celles de l'autre, puis les tiennes. Un lieu n'apparaît qu'une fois.
 */
export function envieSections(me: string, envies: Readonly<Record<string, readonly string[]>>, others: readonly string[]): EnvieSections {
  const participants = [me, ...others.filter((id) => id !== me)];
  const whoByPlace = new Map<string, string[]>();
  const firstSeen = new Map<string, number>();
  let rank = 0;
  for (const id of participants) {
    for (const place of new Set(envies[id] ?? [])) {
      const who = whoByPlace.get(place) ?? [];
      if (!who.includes(id)) who.push(id);
      whoByPlace.set(place, who);
      if (!firstSeen.has(place)) firstSeen.set(place, rank++);
    }
  }
  const commun = [...whoByPlace.entries()]
    .filter(([, who]) => who.length >= 2)
    .sort((a, b) => b[1].length - a[1].length || (firstSeen.get(a[0]) ?? 0) - (firstSeen.get(b[0]) ?? 0))
    .map(([place_id, who]) => ({ place_id, who }));
  const shown = new Set(commun.map((c) => c.place_id));
  const sections: EnvieSections = { commun, others: [], mine: [] };
  for (const id of participants.slice(1)) {
    const places = [...new Set(envies[id] ?? [])].filter((p) => !shown.has(p));
    places.forEach((p) => shown.add(p));
    if (places.length) sections.others.push({ spawter_id: id, places });
  }
  sections.mine = [...new Set(envies[me] ?? [])].filter((p) => !shown.has(p));
  return sections;
}

/** Cocher un lieu : quatre au plus (le Chat prévient), décocher toujours possible. */
export function toggleChoice(selected: readonly string[], id: string, max = CHOICES_MAX): { selected: string[]; refused: boolean } {
  if (selected.includes(id)) return { selected: selected.filter((s) => s !== id), refused: false };
  if (selected.length >= max) return { selected: [...selected], refused: true };
  return { selected: [...selected, id], refused: false };
}

export const canSendChoices = (selected: readonly string[]): boolean =>
  selected.length >= CHOICES_MIN && selected.length <= CHOICES_MAX;

// ── Les voix de ta commune ─────────────────────────────────────────────────

export interface Voice {
  spawter_id: string;
  display_name: string;
  avatar_url: string | null;
}

/** Des visages : ni rang ni nombre. L'ordre est alphabétique, pour ne rien laisser lire d'autre. */
export function orderVoices<T extends Voice>(voices: readonly T[]): T[] {
  const byId = new Map<string, T>();
  for (const v of voices) if (v.spawter_id && !byId.has(v.spawter_id)) byId.set(v.spawter_id, v);
  return [...byId.values()].sort((a, b) =>
    a.display_name.localeCompare(b.display_name, "fr", { sensitivity: "base" }) || a.spawter_id.localeCompare(b.spawter_id));
}

/** Le mois en cours, en heure d'Abidjan (UTC) : du 1er à minuit au 1er du mois suivant. */
export function monthWindow(now: Date): { from: string; to: string; month: number; year: number } {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  return { from: new Date(Date.UTC(year, month, 1)).toISOString(), to: new Date(Date.UTC(year, month + 1, 1)).toISOString(), month, year };
}

/**
 * Les quartiers de chaque commune présents dans l'inventaire des lieux (`places.neighborhood` mêle
 * communes et quartiers : « Zone 4 », « Riviera 2 », « Danga »…). Une commune compte toujours son nom.
 */
const QUARTIERS: Readonly<Record<string, readonly string[]>> = {
  cocody: ["Riviera", "Riviera 2", "Riviera 3", "Riviera 4", "Riviera Bonoumin", "Bonoumin", "II Plateaux", "Deux Plateaux", "Angré", "Danga", "Golf", "Ambassades", "Blockhauss", "Saint-Jean", "Vallon", "Palmeraie", "Cocody Riviera"],
  marcory: ["Zone 4", "Zone 4C", "Biétry", "Anoumabo", "Résidentiel", "Marcory Résidentiel"],
  plateau: [],
  yopougon: ["Niangon", "Selmer", "Toits Rouges", "Siporex"],
  treichville: ["Arras"],
  koumassi: ["Remblais"],
  port_bouet: ["Vridi", "Gonzagueville"],
  abobo: [],
  adjame: [],
  anyama: [],
  attecoube: [],
  bingerville: [],
  songon: [],
};

const fold = (s: string): string => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[\s'’-]+/g, " ").trim().toLowerCase();

/** Les noms de quartier à chercher pour une commune : la commune elle-même, puis ses quartiers. */
export function communeNeighborhoods(code: string, name: string): string[] {
  return [name, ...(QUARTIERS[code] ?? [])];
}

/** La commune d'un quartier déclaré (« Cocody Riviera » → cocody), `null` si on ne la connaît pas. */
export function communeOf(neighborhood: string | null | undefined, communes: readonly { code: string; name: string }[]): string | null {
  if (!neighborhood?.trim()) return null;
  const n = fold(neighborhood);
  for (const c of communes) {
    if (c.code === "autre") continue;
    if (fold(c.name) === n || n.startsWith(`${fold(c.name)} `)) return c.code;
  }
  for (const c of communes) {
    if ((QUARTIERS[c.code] ?? []).some((q) => fold(q) === n)) return c.code;
  }
  return null;
}

// ── Liens ──────────────────────────────────────────────────────────────────

export const SITE_URL = "https://spawt.online";

/** Le lien d'invitation porte ton code de parrainage s'il existe (format du quiz : 6 caractères). */
export function bandeInviteUrl(code: string | null | undefined): string {
  const clean = code?.trim();
  return clean && /^[A-Za-z0-9]{6}$/.test(clean) ? `${SITE_URL}/?ref=${encodeURIComponent(clean)}` : SITE_URL;
}

/** Le vote du Crew part par un lien https (aperçu dans WhatsApp) : la page de vote est sur le site. */
export function crewVoteUrl(code: string): string {
  return `${SITE_URL}/vote/${encodeURIComponent(code.trim().toUpperCase())}`;
}

// ── Les choix du Chat ──────────────────────────────────────────────────────

/**
 * La phrase d'un carnet, telle que l'éditorial l'a écrite, sans ses notes de fabrication : l'étiquette
 * d'édition en tête (« Édition exploration · ») et les phrases sur la couverture.
 */
export function carnetPhrase(subtitle: string | null | undefined): string {
  if (!subtitle) return "";
  const body = subtitle.replace(/^\s*Édition[^·]*·\s*/u, "");
  const sentences = body.match(/[^.!?…]+[.!?…]*/gu) ?? [body];
  return sentences.filter((s) => !/^\s*couverture\b/iu.test(s)).join("").trim();
}
