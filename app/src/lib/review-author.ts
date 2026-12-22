import type { TFunction } from "i18next";
import type { PlaceReview } from "./data-source";
import { STADE_DESCRIPTORS } from "../types/stade";
import { isKnownTitleKey } from "./titres-catalogue";

export type PublicAuthor = Pick<PlaceReview, "spawter_is_team" | "spawter_title_key" | "spawter_stage">;

// Utiliser exclusivement le titre public choisi. Ne jamais le déduire du quiz ou du nom.
export function reviewAuthor(author: PublicAuthor, t: TFunction) {
  const badge = author.spawter_is_team === true ? t("review.team_badge") : "";
  const title = author.spawter_title_key && isKnownTitleKey(author.spawter_title_key)
    ? t(author.spawter_title_key) : "";
  const stage = author.spawter_stage ? STADE_DESCRIPTORS[author.spawter_stage].label : "";
  const line = [title, stage !== title && stage].filter(Boolean).join(" · ");
  return { badge, line, label: [badge, line].filter(Boolean).join(" · ") };
}
