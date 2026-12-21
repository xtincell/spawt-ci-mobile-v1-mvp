// « Ce qui l'a fait bouger » : les traces d'un axe du Palais (bêta, drapeau `beta-gout`).
//
// Le Palais n'a pas d'historique (politique « overwrite », palais-engine.ts). Les traces sont donc
// relues dans ce qui est réellement en base, avec les règles mêmes du moteur :
//   - « Tu l'as dit » : tes réponses au calibrage (`user_signals`, événement `calibration_answered`,
//     axe et sens de la réponse) ;
//   - « Le Chat l'a lu » :
//       · tes spawts vérifiés (`verifiedSpawtSignals`, PRD §20.5 : cuisine, premier passage ou retour,
//         trafic, maquis ou table) ;
//       · tes avis (note, étiquettes et signaux du lieu, `applyReviewToPalais`) ;
//       · tes swipes du mode Rapide (`rapide_swipe_like` / `rapide_swipe_pass`, mêmes relations
//         que `applySwipeToPalais`).
// Les duels (0105) ne conservent pas l'ADN du gagnant à la date du choix.
// Ils restent dans le classement privé, sans reconstituer un effet par axe.
// Un lieu absent de l'inventaire ne donne pas de trace de spawt (ses faits manquent) : rien
// n'est deviné.

import { relationPull, postureAdn } from "./matching";
import { PLACE_SIGNAL_TO_SIGNALS, TAG_TO_SIGNALS, noteToSignals, verifiedSpawtSignals, type PalaisSignal } from "./palais-signals";
import { SWIPE_ADN_THRESHOLD, SWIPE_LIKE_WEIGHT, SWIPE_PASS_WEIGHT } from "./rapide-signals";
import { PALAIS_AXES, type PalaisAxis } from "../types/palais";
import type { PlaceAdn } from "../types/place";
import type { ReviewTag, SpawtCheckin } from "../types/spawt";

export type TraceKind = "premier_spawt" | "retour" | "avis" | "swipe_garde" | "swipe_passe" | "calibrage";

export interface AxisTrace {
  axis: PalaisAxis;
  kind: TraceKind;
  /** Le pôle vers lequel la trace a poussé l'axe. */
  pole: "neg" | "pos";
  /** Poids du signal, avant facteur d'apprentissage. */
  weight: number;
  placeId: string | null;
  placeName: string | null;
  /** Note de l'avis, pour le dire (« Ton avis, 4 étoiles »). */
  note?: number;
  at: string;
}

export interface TracePlace {
  name: string;
  cuisine: readonly string[];
  adn: PlaceAdn;
  total_spawts?: number;
  signals: readonly string[];
}

export interface SwipeSignal { place_id: string; direction: "like" | "pass"; at: string }
export interface CalibrationSignal { axis: string; direction: string; at: string }

export interface TraceInput {
  spawts: readonly SpawtCheckin[];
  places: ReadonlyMap<string, TracePlace>;
  swipes: readonly SwipeSignal[];
  calibration: readonly CalibrationSignal[];
}

const isAxis = (value: string): value is PalaisAxis => (PALAIS_AXES as readonly string[]).includes(value);
const countsAsVisit = (s: SpawtCheckin) => s.is_verified && !s.is_seed && !s.is_cancelled && s.check_in_type !== "passive" && s.checked_in_at !== null;
const time = (iso: string | null | undefined) => { const t = iso ? Date.parse(iso) : NaN; return Number.isFinite(t) ? t : 0; };

function fromSignals(signals: readonly PalaisSignal[], base: Omit<AxisTrace, "axis" | "pole" | "weight">): AxisTrace[] {
  return signals.map((s) => ({ ...base, axis: s.axis, pole: s.direction > 0 ? "pos" : "neg", weight: s.weight }));
}

/** Toutes les traces, de la plus récente à la plus ancienne. */
export function buildPalaisTraces({ spawts, places, swipes, calibration }: TraceInput): AxisTrace[] {
  const out: AxisTrace[] = [];

  // Calibrage : la dernière réponse franche de chaque axe.
  const latest = new Map<PalaisAxis, CalibrationSignal>();
  for (const answer of calibration) {
    if (!isAxis(answer.axis) || (answer.direction !== "pos" && answer.direction !== "neg")) continue;
    const seen = latest.get(answer.axis);
    if (!seen || time(answer.at) >= time(seen.at)) latest.set(answer.axis, answer);
  }
  for (const [axis, answer] of latest) {
    out.push({ axis, kind: "calibrage", pole: answer.direction === "pos" ? "pos" : "neg", weight: 0.4, placeId: null, placeName: null, at: answer.at });
  }

  // Spawts vérifiés, dans l'ordre : le premier passage d'un lieu, puis les retours.
  const visits = spawts.filter(countsAsVisit).sort((a, b) => time(a.checked_in_at) - time(b.checked_in_at) || a.id.localeCompare(b.id));
  const seenPlaces = new Set<string>();
  for (const visit of visits) {
    const first = !seenPlaces.has(visit.place_id);
    seenPlaces.add(visit.place_id);
    const place = places.get(visit.place_id);
    if (!place) continue;
    const signals = verifiedSpawtSignals(
      { cuisine: place.cuisine, posture: postureAdn(place.adn), total_spawts: place.total_spawts ?? 0 },
      first, new Date(visit.checked_in_at!));
    out.push(...fromSignals(signals, { kind: first ? "premier_spawt" : "retour", placeId: visit.place_id, placeName: place.name, at: visit.checked_in_at! }));
  }

  // Avis : la note, les étiquettes, les signaux du lieu.
  for (const review of spawts) {
    if (review.is_seed || review.is_cancelled || review.note_etoiles === null || review.note_etoiles === undefined) continue;
    const place = places.get(review.place_id);
    const signals = [
      ...noteToSignals(review.note_etoiles),
      ...(review.tags ?? []).flatMap((tag) => TAG_TO_SIGNALS[tag as ReviewTag] ?? []),
      ...(place?.signals ?? []).flatMap((signal) => PLACE_SIGNAL_TO_SIGNALS[signal] ?? []),
    ];
    out.push(...fromSignals(signals, { kind: "avis", placeId: review.place_id, placeName: place?.name ?? null,
      note: review.note_etoiles, at: review.updated_at || review.created_at }));
  }

  // Swipes du mode Rapide : chaque axe que l'ADN du lieu attire assez.
  for (const swipe of swipes) {
    const place = places.get(swipe.place_id);
    if (!place) continue;
    const pull = relationPull(place.adn);
    const orientation = swipe.direction === "like" ? 1 : -1;
    for (const axis of PALAIS_AXES) {
      const value = pull[`axe_${axis}`];
      if (!Number.isFinite(value) || Math.abs(value) < SWIPE_ADN_THRESHOLD) continue;
      out.push({ axis, kind: swipe.direction === "like" ? "swipe_garde" : "swipe_passe",
        pole: Math.sign(value) * orientation > 0 ? "pos" : "neg",
        weight: swipe.direction === "like" ? SWIPE_LIKE_WEIGHT : SWIPE_PASS_WEIGHT,
        placeId: swipe.place_id, placeName: place.name, at: swipe.at });
    }
  }

  return out.sort((a, b) => time(b.at) - time(a.at));
}

/** D'où vient un axe : ce que tu as dit, ce que le Chat a lu. */
export function axisSources(traces: readonly AxisTrace[], axis: PalaisAxis): { dit: boolean; lu: boolean } {
  const mine = traces.filter((trace) => trace.axis === axis);
  return { dit: mine.some((trace) => trace.kind === "calibrage"), lu: mine.some((trace) => trace.kind !== "calibrage") };
}

export interface RawUserSignal { event_name: string; place_id: string | null; metadata: unknown; created_at: string }

/** Tri des lignes `user_signals` en réponses de calibrage et swipes. Pur. */
export function parseUserSignals(rows: readonly RawUserSignal[]): { calibration: CalibrationSignal[]; swipes: SwipeSignal[] } {
  const calibration: CalibrationSignal[] = [];
  const swipes: SwipeSignal[] = [];
  for (const row of rows) {
    const meta = row.metadata && typeof row.metadata === "object" ? row.metadata as Record<string, unknown> : {};
    // Un envoi différé peut regrouper plusieurs gestes à la même date serveur.
    const at = typeof meta.captured_at === "string" && time(meta.captured_at) > 0 &&
      time(meta.captured_at) <= time(row.created_at) ? meta.captured_at : row.created_at;
    if (row.event_name === "calibration_answered") {
      if (meta.skipped === true || typeof meta.axis !== "string" || typeof meta.direction !== "string") continue;
      calibration.push({ axis: meta.axis, direction: meta.direction, at });
    } else if (row.event_name === "rapide_swipe_like" || row.event_name === "rapide_swipe_pass") {
      const placeId = row.place_id ?? (typeof meta.place_id === "string" ? meta.place_id : null);
      if (placeId) swipes.push({ place_id: placeId, direction: row.event_name === "rapide_swipe_like" ? "like" : "pass", at });
    }
  }
  return { calibration, swipes };
}

/**
 * Lit tes réponses de calibrage et tes swipes (`user_signals`, les tiennes seulement : la ligne est
 * filtrée sur ton compte, car un compte de l'équipe peut lire celles de tous). Échec doux : vide.
 */
export async function loadPalaisUserSignals(spawterId: string): Promise<{ calibration: CalibrationSignal[]; swipes: SwipeSignal[] }> {
  const empty = { calibration: [], swipes: [] };
  try {
    const { isSupabaseConfigured } = await import("./data-source");
    if (!isSupabaseConfigured || !spawterId) return empty;
    const { supabase } = await import("./supabase");
    const isOwner = async () => {
      const session = await supabase.auth.getSession();
      return !session.error && session.data.session?.user.id === spawterId;
    };
    if (!await isOwner()) return empty;
    const { data, error } = await supabase
      .from("user_signals")
      .select("event_name, place_id, metadata, created_at")
      .eq("spawter_id", spawterId)
      .in("event_name", ["calibration_answered", "rapide_swipe_like", "rapide_swipe_pass"])
      .order("created_at", { ascending: false })
      .limit(300);
    if (error || !data || !await isOwner()) return empty;
    return parseUserSignals(data as RawUserSignal[]);
  } catch {
    return empty;
  }
}
