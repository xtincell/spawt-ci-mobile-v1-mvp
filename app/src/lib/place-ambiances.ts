// Ambiances portées par les lieux (bêta 1, drapeau `beta-ambiances`) : vue `public_place_ambiances`
// de la migration 0102 (validées par l'équipe, ou cochées par assez de Spawters dans des avis réels).
//
// Lecture isolée qui échoue en douceur : tant que 0102 n'est pas appliquée (vue absente), sans réseau
// ou en mode démo, la carte est vide et l'accueil ne garde que les puces déduites des horaires
// (« Ouvert maintenant », « Ça ferme tard »). Aucune ambiance d'exemple : rien d'inventé.

import { useEffect, useState } from "react";
import { z } from "zod";
import { AMBIANCES_VOTABLES, isAmbianceCode, type AmbianceCode } from "./ambiances";
import type { PlaceAmbianceMap } from "./ambiance-filters";
import { useContentRevision } from "./content-sync";
import { isSupabaseConfigured } from "./data-source";
import { DataReadError, withReadTimeout } from "./data-read-error";

export const PLACE_AMBIANCES_VIEW = "public_place_ambiances";
/** Une page de PostgREST ; 155 lieux × 9 ambiances tiennent en deux pages au pire. */
const PAGE = 1000;

const rowSchema = z.object({ place_id: z.string().min(1), ambiance: z.string() });

/** Regroupe les lignes de la vue par lieu. Une ligne illisible, un code inconnu ou « ferme-tard » (qui vient des horaires) sont ignorés. */
export function groupAmbianceRows(rows: readonly unknown[]): PlaceAmbianceMap {
  const map: Record<string, AmbianceCode[]> = {};
  for (const raw of rows) {
    const row = rowSchema.safeParse(raw);
    if (!row.success) continue;
    const code = row.data.ambiance;
    if (!isAmbianceCode(code) || !AMBIANCES_VOTABLES.includes(code)) continue;
    const list = (map[row.data.place_id] ??= []);
    if (!list.includes(code)) list.push(code);
  }
  return map;
}

/** Toutes les ambiances portées. Lève `DataReadError` si la vue ne répond pas (absente, réseau). */
export async function listPlaceAmbiances(): Promise<PlaceAmbianceMap> {
  if (!isSupabaseConfigured) return {};
  const { supabase } = await import("./supabase");
  const rows: unknown[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await withReadTimeout(PLACE_AMBIANCES_VIEW, (signal) =>
      supabase
        .from(PLACE_AMBIANCES_VIEW)
        .select("place_id,ambiance")
        .order("place_id")
        .order("ambiance")
        .range(from, from + PAGE - 1)
        .abortSignal(signal),
    );
    if (error || !Array.isArray(data)) throw new DataReadError(PLACE_AMBIANCES_VIEW);
    rows.push(...data);
    if (data.length < PAGE) return groupAmbianceRows(rows);
  }
}

const EMPTY: PlaceAmbianceMap = {};

/**
 * Les ambiances portées, relues quand le contenu publié change. Drapeau éteint : aucune lecture.
 * Un échec garde ce qui a déjà été lu (vide au départ) : l'écran reste entier.
 */
export function usePlaceAmbiances(enabled: boolean): PlaceAmbianceMap {
  const revision = useContentRevision();
  const [map, setMap] = useState<PlaceAmbianceMap>(EMPTY);
  useEffect(() => {
    if (!enabled) {
      setMap(EMPTY);
      return;
    }
    let cancelled = false;
    listPlaceAmbiances()
      .then((next) => {
        if (!cancelled) setMap(next);
      })
      .catch((err: unknown) => {
        if (__DEV__) console.warn("[home] ambiances indisponibles, puces horaires seulement", err);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, revision]);
  return map;
}
