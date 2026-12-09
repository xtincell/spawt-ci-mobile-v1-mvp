// La raison du Chat sur la carte d'accueil (bêta, drapeau `beta-gout`).
// Grammaire bêta 1 : pas de pourcentage sur les cartes ; quand ton Palais est net (confiance ≥ 0,3),
// une raison lisible, dite par le Chat (vert chat, italique, guillemets) ; rien sinon.
// La raison vient des contributions réelles du score (match-why.ts) : sans signal, rien n'est dit.
// Maquette : Beta 1/captures/accueil-palais-net.

import { useMemo } from "react";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { Ico } from "./primitives/Ico";
import { useFlag } from "../store/feature-flags";
import { useSpawterStore } from "../store/spawter-store";
import { EMPTY_PALAIS } from "../data/seed/sample-spawter";
import { useMatchingExtras } from "../lib/matching-model";
import { toPlaceWithSignals, type PlaceWithScore } from "../lib/matching";
import { explainMatch, whyPhrase } from "../lib/match-why";
import { BANDE_NOTE_FLAG, useBandeNote } from "../lib/bande-note";
import { SCORE_CONFIDENCE } from "../lib/palais-clair";

export function HomeCardReason({ item, hasGps }: { item: PlaceWithScore; hasGps: boolean }) {
  const { t } = useTranslation();
  const { colors, spacing, typography: { preset } } = useTheme();
  const enabled = useFlag(BANDE_NOTE_FLAG);
  const palais = useSpawterStore((s) => s.palais ?? EMPTY_PALAIS);
  const spawts = useSpawterStore((s) => s.spawts);
  const saved = useSpawterStore((s) => s.savedPlaceIds);
  const matching = useMatchingExtras();
  const bande = useBandeNote(item.adn);
  const visited = useMemo(() => new Set(spawts.filter((s) => !s.is_seed && !s.is_cancelled && s.check_in_type !== "passive"
    && s.checked_in_at !== null).map((s) => s.place_id)), [spawts]);
  const phrase = useMemo(() => {
    if (!enabled || !bande || bande.pending || palais.confidence_score < SCORE_CONFIDENCE) return null;
    const rating = bande.rating ?? 0;
    const candidate = toPlaceWithSignals({ ...item.place, adn: { ...item.adn, weighted_rating: rating } });
    const why = explainMatch({
      ctx: { spawter_palais: palais, spawter_lat: 0, spawter_lng: 0, visited_place_ids: visited, saved_place_ids: saved, now: new Date(), ...matching },
      candidate, hasGps, bande, km: item.distance_km,
    });
    return whyPhrase(why.top, (key, params) => t(key, params ?? {}));
  }, [enabled, bande, palais, item, visited, saved, matching, hasGps, t]);
  if (!phrase) return null;
  return <View testID={`home-card-reason-${item.place.id}`} accessible accessibilityLabel={t("betaGout.why.home_reason_aria", { phrase })}
    style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start", marginTop: spacing.md }}>
    <View style={{ marginTop: 2 }}><Ico name="paw" size={16} filled color={colors.brand.accent} /></View>
    <Text numberOfLines={2} style={{ ...preset.body, flex: 1, fontStyle: "italic", color: colors.brand.accent }}>{t("betaGout.why.home_reason", { phrase })}</Text>
  </View>;
}
