import { queryFreeCollections } from "./collection-publication";
// La Bande de la bêta 2 (drapeau `beta-social`) : lectures et gestes sur la base.
//
// Chargé à la demande par `bande-social-data.ts`, jamais en mode démo. Deux familles de lectures :
//   - celles du schéma de production actuel (vues `public_reviews`, `spawters_public`, tables
//     `coups_de_coeur`, `crew_members`, `explore_collections`, sa propre ligne `spawters`) : elles ne
//     demandent que des colonnes qui existent déjà ;
//   - celles de la migration 0106 (`review_useful`, `review_passages`, `spawter_palais_accord`,
//     `crew_envies`, `commune_voices`, `referral_progress`) : chacune est isolée et rend `null` en cas
//     d'échec. L'écran cache alors la fonction et reste entier.

import { supabase } from "./supabase";
import { resolveReviewPhotoUrls } from "./storage-photos";
import { normalizeAccord, type AccordAxis, type Voice } from "./bande-social";
import type { BandeCarnet, BandeReview, SpawterPageData } from "./bande-social-data";
import { publicProducts } from "./public-review-products";
import { isMissingColumnError } from "./review-structured";

type Row = Record<string, unknown>;
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const one = (v: unknown): Row | null => ((Array.isArray(v) ? v[0] : v) as Row | null) ?? null;
const UUID = /^[0-9a-f-]{36}$/i;

/** Les colonnes de `public_reviews` en production (la 0101 en ajoute d'autres, non lues ici). */
const REVIEW_COLUMNS =
  "id, place_id, spawter_id, note_etoiles, note_globale, note_cuisine, note_cadre, note_service, texte_avis, photos, tags, created_at, display_name, avatar_url, stade";

export async function getBandeReviewFromSupabase(id: string): Promise<BandeReview | null> {
  if (!UUID.test(id)) return null;
  const read = (withProducts: boolean) => supabase
    .from("public_reviews")
    .select(`${REVIEW_COLUMNS}, ${withProducts ? "review_products, " : ""}places!inner(name, neighborhood, cuisine, cover_photo_url, is_published)`)
    .eq("id", id)
    .eq("is_seed", false)
    .eq("places.is_published", true)
    .maybeSingle();
  const response = await read(true);
  // Avant 0112 l'avis classique reste lisible. Une erreur réseau ne change pas la requête.
  const { data, error } = isMissingColumnError(response.error) ? await read(false) : response;
  if (error) throw error;
  if (!data) return null;
  const row = data as unknown as Row;
  const place = one(row.places);
  if (!place) return null;
  const paths = Array.isArray(row.photos) ? row.photos.slice(0, 3) : [];
  const urls = await resolveReviewPhotoUrls(paths.filter((p): p is string => typeof p === "string"))
    .catch(() => new Map<string, string>());
  // Un lien expiré ne doit pas décaler les photos des autres produits.
  const photoPositions = new Map<number, number>();
  const photos: string[] = [];
  paths.forEach((path, i) => {
    const uri = typeof path === "string" && urls.get(path);
    if (uri) { photoPositions.set(i, photos.length); photos.push(uri); }
  });
  return {
    id: String(row.id),
    place_id: String(row.place_id),
    spawter_id: String(row.spawter_id),
    display_name: str(row.display_name) ?? "Spawter",
    avatar_url: str(row.avatar_url),
    stade: str(row.stade),
    note: num(row.note_globale) ?? num(row.note_etoiles),
    note_cuisine: num(row.note_cuisine),
    note_cadre: num(row.note_cadre),
    note_service: num(row.note_service),
    texte: str(row.texte_avis),
    review_products: publicProducts(row.review_products, photoPositions),
    photos,
    tags: Array.isArray(row.tags) ? row.tags.filter((t): t is string => typeof t === "string" && t.trim().length > 0) : [],
    created_at: String(row.created_at),
    place: {
      name: String(place.name ?? ""),
      neighborhood: str(place.neighborhood) ?? "",
      cuisine: Array.isArray(place.cuisine) ? place.cuisine.filter((c): c is string => typeof c === "string") : [],
      cover_photo_url: str(place.cover_photo_url),
    },
  };
}

// ── 0106 : statut du passage d'un avis (vérifié ou déclaré) ──────────────────
export async function getReviewPassagesFromSupabase(ids: readonly string[]): Promise<Map<string, boolean> | null> {
  const clean = ids.filter((id) => UUID.test(id));
  if (!clean.length) return new Map();
  const { data, error } = await supabase.rpc("review_passages", { p_ids: clean });
  if (error || !Array.isArray(data)) return null;
  const out = new Map<string, boolean>();
  for (const row of data as Row[]) if (typeof row.review_id === "string") out.set(row.review_id, row.verified === true);
  return out;
}

// ── 0106 : « Utile », une seule réaction sur un avis ────────────────────────
export async function probeUsefulInSupabase(): Promise<boolean> {
  const { error } = await supabase.from("review_useful").select("review_id").limit(1);
  return !error;
}

export async function listMyUsefulFromSupabase(ids: readonly string[]): Promise<Set<string> | null> {
  const clean = ids.filter((id) => UUID.test(id));
  if (!clean.length) return new Set();
  const { data, error } = await supabase.from("review_useful").select("review_id").in("review_id", clean);
  if (error) return null;
  return new Set((data ?? []).map((row) => String((row as Row).review_id)));
}

/** `true` / `false` = l'état confirmé par le serveur ; `null` = rien n'a changé (échec). */
export async function setUsefulInSupabase(id: string, on: boolean): Promise<boolean | null> {
  if (!UUID.test(id)) return null;
  const { data, error } = await supabase.rpc("set_review_useful", { p_review: id, p_on: on });
  if (error || typeof data !== "boolean") return null;
  return data;
}

// ── La page d'un Spawter ───────────────────────────────────────────────────
export async function getSpawterPageFromSupabase(id: string): Promise<SpawterPageData | null> {
  if (!UUID.test(id)) return null;
  const selectPlace = "places!inner(name, neighborhood, cover_photo_url, is_published)";
  const [profileQ, reviewsQ, coupsQ] = await Promise.all([
    supabase.from("spawters_public").select("id, display_name, avatar_url, stade, neighborhood").eq("id", id).maybeSingle(),
    supabase
      .from("public_reviews")
      .select(`id, place_id, note_etoiles, note_globale, created_at, ${selectPlace}`)
      .eq("spawter_id", id)
      .eq("is_seed", false)
      .eq("places.is_published", true)
      .order("created_at", { ascending: false })
      .limit(30),
    supabase
      .from("coups_de_coeur")
      .select(`id, place_id, month_key, created_at, ${selectPlace}`)
      .eq("spawter_id", id)
      .eq("places.is_published", true)
      .order("created_at", { ascending: false })
      .limit(12),
  ]);
  if (profileQ.error) throw profileQ.error;
  if (!profileQ.data) return null;
  if (reviewsQ.error) throw reviewsQ.error;
  if (coupsQ.error) throw coupsQ.error;
  const p = profileQ.data as Row;
  const place = (row: Row) => {
    const pl = one(row.places);
    return { name: String(pl?.name ?? ""), neighborhood: str(pl?.neighborhood) ?? "", cover_photo_url: str(pl?.cover_photo_url) };
  };
  return {
    id: String(p.id),
    display_name: str(p.display_name) ?? "Spawter",
    avatar_url: str(p.avatar_url),
    stade: str(p.stade),
    neighborhood: str(p.neighborhood),
    reviews: ((reviewsQ.data ?? []) as Row[]).map((row) => ({
      id: String(row.id),
      place_id: String(row.place_id),
      note: num(row.note_globale) ?? num(row.note_etoiles),
      created_at: String(row.created_at),
      place: place(row),
    })),
    coups: ((coupsQ.data ?? []) as Row[]).map((row) => ({
      id: String(row.id),
      place_id: String(row.place_id),
      month_key: str(row.month_key),
      created_at: String(row.created_at),
      place: place(row),
    })),
  };
}

// ── 0106 : « D'accord avec toi sur N axes sur 5 », calculé côté serveur ─────
export async function getPalaisAccordFromSupabase(otherId: string): Promise<AccordAxis[] | null> {
  if (!UUID.test(otherId)) return null;
  const { data, error } = await supabase.rpc("spawter_palais_accord", { p_other: otherId });
  if (error) return null;
  return normalizeAccord(data);
}

// ── Décider ensemble ───────────────────────────────────────────────────────
/** Ceux qui ont déjà voté avec toi dans un Crew (RLS : on ne lit que ses propres sessions). */
export async function listCrewMatesFromSupabase(me: string): Promise<Voice[]> {
  const mine = await supabase.from("crew_members").select("session_id, joined_at").eq("spawter_id", me)
    .order("joined_at", { ascending: false }).limit(20);
  if (mine.error) throw mine.error;
  const sessions = (mine.data ?? []).map((row) => String((row as Row).session_id));
  if (!sessions.length) return [];
  const { data, error } = await supabase
    .from("crew_members")
    .select("spawter_id, joined_at, spawters_public!inner(display_name, avatar_url)")
    .in("session_id", sessions)
    .neq("spawter_id", me)
    .order("joined_at", { ascending: false })
    .limit(60);
  if (error) throw error;
  const out: Voice[] = [];
  const seen = new Set<string>();
  for (const row of (data ?? []) as Row[]) {
    const id = String(row.spawter_id);
    if (seen.has(id)) continue;
    seen.add(id);
    const pub = one(row.spawters_public);
    out.push({ spawter_id: id, display_name: str(pub?.display_name) ?? "Spawter", avatar_url: str(pub?.avatar_url) });
    if (out.length >= 8) break;
  }
  return out;
}

/** 0106 : les envies de ceux qui ont déjà décidé avec toi. `null` = indisponible. */
export async function listCrewEnviesFromSupabase(ids: readonly string[]): Promise<Record<string, string[]> | null> {
  const clean = ids.filter((id) => UUID.test(id));
  if (!clean.length) return {};
  const { data, error } = await supabase.rpc("crew_envies", { p_spawters: clean });
  if (error || !Array.isArray(data)) return null;
  const out: Record<string, string[]> = {};
  for (const row of data as Row[]) {
    if (typeof row.spawter_id !== "string" || typeof row.place_id !== "string") continue;
    (out[row.spawter_id] ??= []).push(row.place_id);
  }
  return out;
}

// ── 0106 : les voix de ta commune ──────────────────────────────────────────
export async function listCommuneVoicesFromSupabase(neighborhoods: readonly string[], from: string, to: string): Promise<Voice[] | null> {
  const { data, error } = await supabase.rpc("commune_voices", { p_neighborhoods: [...neighborhoods], p_from: from, p_to: to });
  if (error || !Array.isArray(data)) return null;
  return (data as Row[]).flatMap((row) =>
    typeof row.spawter_id === "string"
      ? [{ spawter_id: row.spawter_id, display_name: str(row.display_name) ?? "Spawter", avatar_url: str(row.avatar_url) }]
      : []);
}

// ── Les choix du Chat : les carnets publiés ────────────────────────────────
export async function listCarnetsFromSupabase(): Promise<BandeCarnet[]> {
  const { data, error } = await queryFreeCollections((newSchema) => {
    const query = supabase.from("explore_collections")
      .select("id, slug, title_key, subtitle_key, created_at, explore_items(place_id, sort_order, places(name, cover_photo_url, is_published))")
      .eq("is_published", true);
    return (newSchema ? query.eq("access", "free").eq("author_kind", "redaction") : query)
      .order("sort_order", { ascending: true });
  });
  if (error) throw error;
  return ((data ?? []) as Row[]).flatMap((row) => {
    if (typeof row.slug !== "string" || typeof row.title_key !== "string") return [];
    const items = (Array.isArray(row.explore_items) ? row.explore_items : []) as Row[];
    const places = items
      .map((item) => ({ order: num(item.sort_order) ?? 0, place_id: String(item.place_id), place: one(item.places) }))
      .filter((item) => item.place && item.place.is_published !== false)
      .sort((a, b) => a.order - b.order)
      .map((item) => ({ place_id: item.place_id, name: String(item.place?.name ?? ""), cover_photo_url: str(item.place?.cover_photo_url) }));
    return [{
      id: String(row.id),
      slug: row.slug,
      title_key: row.title_key,
      subtitle_key: str(row.subtitle_key),
      published_at: str(row.created_at),
      places,
    }];
  });
}

// ── Inviter ta bande ───────────────────────────────────────────────────────
/** Ton code de parrainage (hérité du quiz), sur ta propre ligne. `null` si tu n'en as pas. */
export async function getMyReferralCodeFromSupabase(me: string): Promise<string | null> {
  const { data, error } = await supabase.from("spawters").select("referral_code").eq("id", me).maybeSingle();
  if (error || !data) return null;
  return str((data as Row).referral_code);
}

/** 0106 : combien de Spawters sont entrés grâce à ton code (la mesure du badge). `null` = indisponible. */
export async function getReferralProgressFromSupabase(): Promise<number | null> {
  const { data, error } = await supabase.rpc("referral_progress");
  if (error) return null;
  const n = typeof data === "number" ? data : Number(data);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
}
