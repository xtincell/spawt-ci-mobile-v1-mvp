// Le goût sur la fiche (bêta, drapeau `beta-gout`) :
//   - la note de la Bande ne compte que les avis réels (`useBandeFiche`) ;
//   - « 87 % pour toi », petit, avec un cadenas, SOUS la note, seulement si le Palais est assez net
//     (confiance ≥ 0,3) ; « Pourquoi ? » ouvre l'explication « visible par toi seul ».
// Règle d'Alexandre du 08/12/2026 : « la notation en étoile est l'information principale de spawt.
// le pourcentage est privé à chaque spawter ». Maquette : Beta 1/captures/fiche, fiche-pourquoi.

import { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "../primitives/Ico";
import { MatchScorePourToi } from "../primitives/MatchScore";
import { GoutSheet } from "../GoutSheet";
import { useFlag } from "../../store/feature-flags";
import { useSpawterStore } from "../../store/spawter-store";
import { EMPTY_PALAIS } from "../../data/seed/sample-spawter";
import { useMatchingExtras } from "../../lib/matching-model";
import { toPlaceWithSignals } from "../../lib/matching";
import { explainMatch, whyPhrase, type MatchExplanation } from "../../lib/match-why";
import { BANDE_NOTE_FLAG, useBandeNote, type BandeNote } from "../../lib/bande-note";
import { SCORE_CONFIDENCE } from "../../lib/palais-clair";
import { listReviewsForPlace, type PlaceReview, type PlaceWithAdn } from "../../lib/data-source";
import type { ReviewData } from "./PlaceOverview";

/** Un lieu dont la note est celle des seuls avis réels : c'est elle qui entre dans le score. */
export function withBandeRating<P extends PlaceWithAdn>(place: P, bande: BandeNote | null): P {
  if (!bande) return place;
  const rating = bande.rating ?? 0;
  return { ...place, rating_display: rating, adn: { ...place.adn, weighted_rating: rating } };
}

/**
 * La note et les avis du bloc « note » de la fiche. Drapeau éteint : ceux de la 63, tels quels.
 * Allumé : note et nombre des seuls avis réels ; les avis mis en avant sont des avis réels (relus
 * dans la base s'il en manque) ; sans avis réel, le bloc invite à donner le 1er.
 */
export function useBandeFiche(place: PlaceWithAdn | null, data: ReviewData): { score: number; data: ReviewData; bande: BandeNote | null } {
  const bande = useBandeNote(place?.adn ?? null);
  const placeId = place?.id ?? null;
  const realShown = data.reviews.filter((review) => !review.is_seed);
  const wanted = bande ? Math.min(3, bande.count) : 0;
  const [extra, setExtra] = useState<{ placeId: string; reviews: PlaceReview[] } | null>(null);
  useEffect(() => {
    if (!bande || !placeId || !data.loaded || realShown.length >= wanted) return;
    let active = true;
    void listReviewsForPlace(placeId, 20).then((rows) => {
      if (active) setExtra({ placeId, reviews: rows.filter((row) => !row.is_seed).slice(0, 3) });
    }).catch(() => undefined);
    return () => { active = false; };
    // Relu quand le lieu, la lecture ou le compte réel changent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(bande), placeId, data.loaded, realShown.length, wanted]);
  return useMemo(() => {
    if (!bande || !place) return { score: place?.adn.weighted_rating ?? 0, data, bande: null };
    const reviews = realShown.length >= wanted || extra?.placeId !== place.id ? realShown : extra.reviews;
    return { score: bande.rating ?? 0, data: { ...data, reviews, total: bande.count }, bande };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bande, place, data, extra, wanted]);
}

/** « 87 % pour toi », sous la note ; rien sous 0,3 de confiance (la note suffit). */
export function PlacePourToi({ place, position }: { place: PlaceWithAdn; position: { lat: number; lng: number; source: "gps" | "fallback" } }) {
  const enabled = useFlag(BANDE_NOTE_FLAG);
  const palais = useSpawterStore((s) => s.palais ?? EMPTY_PALAIS);
  const spawts = useSpawterStore((s) => s.spawts);
  const saved = useSpawterStore((s) => s.savedPlaceIds);
  const matching = useMatchingExtras();
  const bande = useBandeNote(place.adn);
  const [open, setOpen] = useState(false);
  const visited = useMemo(() => new Set(spawts.filter((s) => s.is_verified).map((s) => s.place_id)), [spawts]);
  const explanation = useMemo(() => {
    if (!enabled || !bande || bande.pending) return null;
    return explainMatch({
      ctx: { spawter_palais: palais, spawter_lat: position.lat, spawter_lng: position.lng, visited_place_ids: visited,
        saved_place_ids: saved, now: new Date(), ...matching },
      candidate: toPlaceWithSignals(withBandeRating(place, bande)),
      hasGps: position.source === "gps",
      bande,
    });
  }, [enabled, bande, palais, position, visited, saved, matching, place]);
  if (!explanation || palais.confidence_score < SCORE_CONFIDENCE) return null;
  return <>
    <MatchScorePourToi value={explanation.score} onPress={() => setOpen(true)} />
    {open ? <MatchWhySheet explanation={explanation} onClose={() => setOpen(false)} /> : null}
  </>;
}

/** « Pourquoi 87 % pour toi ? » : la phrase, puis les cinq critères (question, réponse, poids). */
export function MatchWhySheet({ explanation, onClose }: { explanation: MatchExplanation; onClose: () => void }) {
  const { t } = useTranslation();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const phrase = whyPhrase(explanation.top, (key, params) => t(key, params ?? {}));
  return <GoutSheet visible onClose={onClose} testID="match-why-sheet">
    <Text accessibilityRole="header" style={{ ...preset.display, fontSize: 26, lineHeight: 32, color: colors.brand.deep, paddingRight: 44 }}>
      {t("betaGout.why.sheet_title", { score: explanation.score })}</Text>
    <View style={{ flexDirection: "row", gap: spacing.sm }}>
      <View style={{ marginTop: 2 }}><Ico name="lock" size={16} color={colors.text.secondary} /></View>
      <Text style={{ ...preset.body, flex: 1, color: colors.text.secondary }}>{t("betaGout.why.sheet_private")}</Text>
    </View>
    {phrase ? <View testID="match-why-phrase" accessible accessibilityLabel={t("betaGout.why.home_reason_aria", { phrase })}
      style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" }}>
      <View style={{ marginTop: 3 }}><Ico name="paw" size={16} filled color={colors.brand.accent} /></View>
      <Text style={{ ...preset.body, fontSize: 16, lineHeight: 22, flex: 1, fontStyle: "italic", color: colors.brand.accent }}>
        {t("betaGout.why.home_reason", { phrase })}</Text>
    </View> : null}
    <View style={{ borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.paper, overflow: "hidden" }}>
      {explanation.rows.map((row, i) => <View key={row.key} testID={`match-why-row-${row.key}`} style={{ flexDirection: "row",
        borderTopWidth: i ? 1 : 0, borderTopColor: colors.border.hairline }}>
        <View style={{ flex: 1, paddingHorizontal: spacing.base, paddingVertical: spacing.md, gap: 2 }}>
          <Text style={{ ...preset.body, color: colors.text.secondary }}>{t(`betaGout.why.q.${row.key}`)}</Text>
          <Text style={{ ...preset.body, fontSize: 16, lineHeight: 20, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>
            {t(row.answer.key, row.answer.params ?? {})}</Text>
        </View>
        <View style={{ width: 72, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface.subtle }}>
          <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.primary }}>
            {row.key === "envie" ? t("betaGout.why.weight_bonus", { weight: row.weight }) : t("betaGout.why.weight", { weight: row.weight })}</Text>
        </View>
      </View>)}
    </View>
    <View style={{ flexDirection: "row", gap: spacing.sm }}>
      <View style={{ marginTop: 2 }}><Ico name="check" size={16} color={colors.text.secondary} /></View>
      <Text style={{ ...preset.small, flex: 1, color: colors.text.secondary }}>{t("betaGout.why.sheet_paid")}</Text>
    </View>
  </GoutSheet>;
}
