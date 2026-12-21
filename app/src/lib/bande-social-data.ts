// La Bande de la bêta 2 (drapeau `beta-social`) : la façade des lectures.
//
// Sans base (mode démo, tests), tout rend vide ou `null` : rien n'est inventé, l'écran montre ses
// invitations. Avec la base, `bande-social.supabase.ts` est chargé à la demande (règle du data layer).
// Les lectures de la migration 0106 rendent `null` tant qu'elle n'est pas appliquée : l'écran cache
// alors la fonction (« Utile », statut du passage, accord des axes, envies des autres, voix, progression
// du badge) et garde tout le reste.

import { isSupabaseConfigured } from "./data-source";
import type { AccordAxis, Voice } from "./bande-social";
import type { ReviewProduct } from "../types/spawt";

export interface BandeReview {
  id: string;
  place_id: string;
  spawter_id: string;
  display_name: string;
  avatar_url: string | null;
  stade: string | null;
  note: number | null;
  note_cuisine: number | null;
  note_cadre: number | null;
  note_service: number | null;
  /** Produits de l'avis public uniquement, avec les indices des photos lisibles. */
  review_products: ReviewProduct[];
  texte: string | null;
  photos: string[];
  tags: string[];
  created_at: string;
  place: { name: string; neighborhood: string; cuisine: string[]; cover_photo_url: string | null };
}

export interface SpawterPlaceRef { name: string; neighborhood: string; cover_photo_url: string | null }

export interface SpawterPageData {
  id: string;
  display_name: string;
  avatar_url: string | null;
  stade: string | null;
  neighborhood: string | null;
  reviews: { id: string; place_id: string; note: number | null; created_at: string; place: SpawterPlaceRef }[];
  coups: { id: string; place_id: string; month_key: string | null; created_at: string; place: SpawterPlaceRef }[];
}

export interface BandeCarnet {
  id: string;
  slug: string;
  title_key: string;
  subtitle_key: string | null;
  published_at: string | null;
  places: { place_id: string; name: string; cover_photo_url: string | null }[];
}

const load = () => import("./bande-social.supabase");

export async function getBandeReview(id: string): Promise<BandeReview | null> {
  if (!isSupabaseConfigured) return null;
  return (await load()).getBandeReviewFromSupabase(id);
}

export async function getReviewPassages(ids: readonly string[]): Promise<Map<string, boolean> | null> {
  if (!isSupabaseConfigured) return null;
  try { return await (await load()).getReviewPassagesFromSupabase(ids); } catch { return null; }
}

// « Utile » : la table existe-t-elle ? Lu une fois par session ; un échec se relit au prochain lancement.
let usefulAvailable: Promise<boolean> | null = null;
export function isUsefulAvailable(): Promise<boolean> {
  if (!isSupabaseConfigured) return Promise.resolve(false);
  usefulAvailable ??= load().then((m) => m.probeUsefulInSupabase()).catch(() => false);
  return usefulAvailable;
}
/** Pour les tests. */
export function resetUsefulProbe(): void {
  usefulAvailable = null;
}

export async function listMyUseful(ids: readonly string[]): Promise<Set<string> | null> {
  if (!isSupabaseConfigured) return null;
  try { return await (await load()).listMyUsefulFromSupabase(ids); } catch { return null; }
}

export async function setUseful(id: string, on: boolean): Promise<boolean | null> {
  if (!isSupabaseConfigured) return null;
  try { return await (await load()).setUsefulInSupabase(id, on); } catch { return null; }
}

export async function getSpawterPage(id: string): Promise<SpawterPageData | null> {
  if (!isSupabaseConfigured) return null;
  return (await load()).getSpawterPageFromSupabase(id);
}

export async function getPalaisAccord(otherId: string): Promise<AccordAxis[] | null> {
  if (!isSupabaseConfigured) return null;
  try { return await (await load()).getPalaisAccordFromSupabase(otherId); } catch { return null; }
}

export async function listCrewMates(me: string): Promise<Voice[]> {
  if (!isSupabaseConfigured) return [];
  try { return await (await load()).listCrewMatesFromSupabase(me); } catch { return []; }
}

export async function listCrewEnvies(ids: readonly string[]): Promise<Record<string, string[]> | null> {
  if (!isSupabaseConfigured) return null;
  try { return await (await load()).listCrewEnviesFromSupabase(ids); } catch { return null; }
}

export async function listCommuneVoices(neighborhoods: readonly string[], from: string, to: string): Promise<Voice[] | null> {
  if (!isSupabaseConfigured) return null;
  try { return await (await load()).listCommuneVoicesFromSupabase(neighborhoods, from, to); } catch { return null; }
}

export async function listCarnets(): Promise<BandeCarnet[]> {
  if (!isSupabaseConfigured) return [];
  return (await load()).listCarnetsFromSupabase();
}

export async function getMyReferral(me: string): Promise<{ code: string | null; progress: number | null }> {
  if (!isSupabaseConfigured) return { code: null, progress: null };
  try {
    const m = await load();
    const code = await m.getMyReferralCodeFromSupabase(me);
    return { code, progress: code ? await m.getReferralProgressFromSupabase() : null };
  } catch {
    return { code: null, progress: null };
  }
}
