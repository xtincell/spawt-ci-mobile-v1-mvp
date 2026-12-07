// Choix du modèle de score (drapeau `matching-v2`) et ce qu'il demande en plus du contexte PRD.
// Drapeau éteint : `model: "prd"`, la formule §20.6 à la lettre. Allumé : le modèle v2 (relations
// fonctionnelles composées, plan validé par Alexandre le 07/12/2026).

import { useMemo } from "react";
import { useFeatureFlagsStore, useFlag } from "../store/feature-flags";
import { useSpawterStore } from "../store/spawter-store";
import type { SpawtCheckin } from "../types/spawt";
import type { MatchingContext } from "./matching";

export const MATCHING_V2_FLAG = "matching-v2";

type MatchingExtras = Pick<MatchingContext, "model" | "loved_place_ids">;

/** Les lieux faits et aimés : note de 4 ou plus, ou « À refaire ». La Tanière y revient. */
export function lovedPlaceIds(spawts: readonly SpawtCheckin[]): Set<string> {
  return new Set(
    spawts
      .filter((s) => !s.is_seed && !s.is_cancelled && ((s.note_etoiles ?? 0) >= 4 || (s.tags ?? []).includes("a_refaire")))
      .map((s) => s.place_id),
  );
}

const extras = (v2: boolean, spawts: readonly SpawtCheckin[]): MatchingExtras =>
  v2 ? { model: "v2", loved_place_ids: lovedPlaceIds(spawts) } : { model: "prd" };

/** Pour un écran : se met à jour quand le drapeau ou les spawts changent. */
export function useMatchingExtras(): MatchingExtras {
  const v2 = useFlag(MATCHING_V2_FLAG);
  const spawts = useSpawterStore((s) => s.spawts);
  return useMemo(() => extras(v2, spawts), [v2, spawts]);
}

/** Pour une photo prise hors rendu (deck Rapide, départage du Crew). */
export function matchingExtrasNow(): MatchingExtras {
  // Lecture prudente : hors application (tests qui remplacent ces modules), on retombe sur le PRD.
  const v2 = useFeatureFlagsStore?.getState?.().flags?.[MATCHING_V2_FLAG] ?? false;
  return extras(v2, useSpawterStore?.getState?.().spawts ?? []);
}
