// Le duel du Palais (bêta 2, `beta-progression`) : « Tu préfères lequel ? », juste après l'avis.
// Maquette : `ecrans-spawter.js`, écran `spawter-duel`. Deux grandes photos (ou « Ta photo » quand le
// lieu n'en a pas), « Trop dur à dire » et « Passer » toujours là. Aucune note des autres, ni avant
// ni pendant le choix. Le choix touché prend la sélection (fond noir, liseré or) le temps d'un geste.

import { MotionPressable, MotionView, useReducedMotion } from "../../motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { Image, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import * as Crypto from "expo-crypto";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "../primitives/Ico";
import { useSpawterStore } from "../../store/spawter-store";
import { usePlaces } from "../../lib/use-places";
import { peekPlace } from "../../lib/place-preview";
import { currentOpponent, duelRecords, playDuel, topAfterDuels, type DuelOutcome, type DuelPlan, type TopEntry } from "../../lib/palais-duel";
import { duelSetup, verifiedPlaceIds } from "../../lib/duel-entry";
import { addDuels, loadTop, saveTop, syncProgression } from "../../lib/palais-duels-store";
import { shortDate } from "../../lib/use-progression";
import { mokaSays } from "../../lib/moka-says";
import { placeDisplayName } from "../../lib/place-name";
import type { PlaceWithAdn } from "../../lib/data-source";

/** Le temps de voir son choix sélectionné (jeton « geste »). */
const GESTE_MS = 160;

export function DuelFlow({ spawtId }: { spawtId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const spawter = useSpawterStore((s) => s.spawter);
  const allSpawts = useSpawterStore((s) => s.spawts);
  const applyDuelSignal = useSpawterStore((s) => s.applyDuelSignal);
  const { places } = usePlaces();
  const owner = spawter?.id ?? null;
  const spawts = useMemo(() => allSpawts.filter((s) => s.spawter_id === owner), [allSpawts, owner]);
  const spawt = spawts.find((s) => s.id === spawtId) ?? null;
  const byId = useMemo(() => new Map(places.map((p) => [p.id, p])), [places]);
  const placeOf = (id: string): PlaceWithAdn | null => byId.get(id) ?? peekPlace(id);
  const [top, setTop] = useState<TopEntry[] | null>(null);
  const [plan, setPlan] = useState<DuelPlan | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const finished = useRef(false);
  const reduced = useReducedMotion();
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; go: () => void } | null>(null);
  useEffect(() => () => {
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = null;
  }, [owner, spawtId]);
  useEffect(() => {
    if (!reduced || !pending.current) return;
    clearTimeout(pending.current.timer);
    pending.current.go();
  }, [reduced]);

  const leave = () => {
    if (router.canGoBack()) router.back();
    else if (spawt) router.replace(`/place/${spawt.place_id}` as never);
    else router.replace("/(tabs)" as never);
  };

  useEffect(() => {
    if (!owner) return;
    let active = true;
    void loadTop(owner).then((t0) => { if (active) setTop(t0.entries); });
    return () => { active = false; };
  }, [owner]);

  // Le plan se fait une fois, quand le top et les lieux sont lus.
  // Rien à départager (spawt inconnu, lieux lus sans adversaire) : on rend la main tout de suite.
  useEffect(() => {
    if (plan || top === null || finished.current) return;
    if (!spawt) { finished.current = true; leave(); return; }
    const setup = duelSetup(spawt, spawts, (id) => placeOf(id)?.cuisine ?? null, top);
    if (setup.plan) setPlan(setup.plan);
    else if (places.length) { finished.current = true; leave(); }
  }, [spawt, spawts, top, places.length, plan]);

  const finish = async (done: DuelPlan) => {
    if (finished.current || !owner || !top) return;
    finished.current = true;
    const verified = verifiedPlaceIds(spawts);
    const both = (opponent: string) => verified.has(done.place_id) && verified.has(opponent);
    if (done.played.length) {
      const next = topAfterDuels(top, done);
      const records = duelRecords(done, { spawtId: spawt?.id ?? null, verified: both, now: new Date(), ids: () => Crypto.randomUUID() });
      await saveTop(owner, next);
      await addDuels(owner, records);
      for (const r of records) {
        const winner = r.winner ? placeOf(r.winner) : null;
        if (winner?.adn) await applyDuelSignal(winner.adn, r.verified);
      }
      void syncProgression(owner);
      const self = placeOf(done.place_id);
      if (self) mokaSays(t("betaProgression.duel.moka_done", { name: placeDisplayName(self) }), "merci");
    }
    leave();
  };

  const choose = (outcome: DuelOutcome, pickedId: string | null = null) => {
    if (!plan || plan.done || picked || pending.current || finished.current) return;
    const next = playDuel(plan, outcome);
    const go = () => {
      pending.current = null;
      setPicked(null);
      setPlan(next);
      if (next.done) void finish(next);
    };
    if (!pickedId || reduced) { go(); return; }
    setPicked(pickedId);
    pending.current = { timer: setTimeout(go, GESTE_MS), go };
  };

  if (!spawt || !plan) {
    return <SafeAreaView testID="duel-screen" style={{ flex: 1, backgroundColor: colors.surface.base }} />;
  }
  const opponentId = currentOpponent(plan);
  const self = placeOf(plan.place_id);
  const other = opponentId ? placeOf(opponentId) : null;
  const lastVisit = (placeId: string) => spawts.filter((s) => s.place_id === placeId && !s.is_cancelled && !s.is_seed)
    .sort((a, b) => b.arrived_at.localeCompare(a.arrived_at))[0]?.arrived_at ?? null;
  const when = (iso: string | null) => {
    if (!iso) return "";
    const day = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    const diff = Math.round((day(new Date()) - day(new Date(iso))) / 86_400_000);
    return diff === 0 ? t("betaProgression.duel.when_today") : diff === 1 ? t("betaProgression.duel.when_yesterday")
      : t("betaProgression.duel.when_date", { date: shortDate(iso, t) });
  };

  const card = (place: PlaceWithAdn | null, id: string, outcome: DuelOutcome, testID: string) => {
    const name = place ? placeDisplayName(place) : "";
    const sub = [place?.location?.neighborhood, when(lastVisit(id))].filter(Boolean).join(" · ");
    const selected = picked === id;
    return <MotionPressable testID={testID} accessibilityRole="button" accessibilityLabel={t("betaProgression.duel.pick_aria", { name })}
      accessibilityState={{ selected }} onPress={() => choose(outcome, id)}
      style={({ pressed }) => ({ flex: 1, padding: spacing.sm, gap: spacing.sm, borderRadius: radius.lg, borderWidth: 2,
        borderColor: selected ? colors.brand.primary : colors.border.subtle, backgroundColor: selected ? colors.surface.inverse : pressed ? colors.surface.subtle : colors.surface.raised })}>
      {place?.cover_photo_url ? <Image source={{ uri: place.cover_photo_url }} accessible={false} resizeMode="cover"
        style={{ width: "100%", aspectRatio: 0.88, borderRadius: radius.md, backgroundColor: colors.surface.subtle }} />
        : <View testID={`${testID}-sans-photo`} style={{ width: "100%", aspectRatio: 0.88, borderRadius: radius.md, alignItems: "center", justifyContent: "center",
          gap: spacing.xs, backgroundColor: colors.surface.subtle }}>
          <Ico name="camera" size={24} color={colors.text.secondary} />
          <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color: colors.text.secondary }}>{t("betaProgression.duel.no_photo")}</Text>
        </View>}
      <View style={{ paddingHorizontal: spacing.xs, paddingBottom: spacing.xs, gap: 2 }}>
        <Text numberOfLines={2} style={{ ...preset.body, fontSize: 16, lineHeight: 20, fontFamily: "Gotham-Bold", color: selected ? colors.text.inverse : colors.brand.deep }}>{name}</Text>
        {sub ? <Text numberOfLines={1} style={{ ...preset.body, color: selected ? colors.text.inverse : colors.text.secondary }}>{sub}</Text> : null}
      </View>
    </MotionPressable>;
  };

  return <SafeAreaView testID="duel-screen" style={{ flex: 1, backgroundColor: colors.surface.base }}>
    <View style={{ flex: 1, padding: spacing.base, gap: spacing.lg }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.md }}>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text testID="duel-step" style={{ ...preset.body, fontSize: 16, lineHeight: 20, fontFamily: "Gotham-Bold", color: colors.text.secondary }}>
            {t("betaProgression.duel.step", { n: Math.min(plan.played.length + 1, plan.total), total: plan.total })}</Text>
          <Text accessibilityRole="header" style={{ ...preset.h1, color: colors.brand.deep }}>{t("betaProgression.duel.title")}</Text>
        </View>
        <MotionPressable testID="duel-close" accessibilityRole="button" accessibilityLabel={t("betaProgression.duel.close_aria")} onPress={() => choose("pass")}
          style={({ pressed }) => ({ width: 48, height: 48, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border.subtle, alignItems: "center",
            justifyContent: "center", backgroundColor: pressed ? colors.surface.subtle : colors.surface.raised, opacity: pressed ? 0.88 : 1 })}>
          <Ico name="close" size={20} color={colors.text.primary} />
        </MotionPressable>
      </View>
      <Text style={{ ...preset.body, fontSize: 16, lineHeight: 20, color: colors.text.secondary }}>
        {t("betaProgression.duel.lead", { genre: t(`betaProgression.genre.${plan.genre}`) })}</Text>
      {opponentId ? <MotionView preset="fade" replayKey={opponentId} style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        {card(self, plan.place_id, "won", "duel-choice-new")}
        <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{t("betaProgression.duel.or")}</Text>
        {card(other, opponentId, "lost", "duel-choice-other")}
      </MotionView> : null}
      <View style={{ gap: spacing.sm }}>
        <MotionPressable testID="duel-tie" accessibilityRole="button" accessibilityLabel={t("betaProgression.duel.tie")} onPress={() => choose("tie")}
          style={({ pressed }) => ({ minHeight: 48, borderRadius: radius.full, borderWidth: 2, borderColor: colors.brand.deep, alignItems: "center",
            justifyContent: "center", paddingHorizontal: spacing.base, backgroundColor: pressed ? colors.surface.subtle : "transparent", opacity: pressed ? 0.88 : 1 })}>
          <Text style={{ ...preset.body, fontSize: 16, lineHeight: 20, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{t("betaProgression.duel.tie")}</Text>
        </MotionPressable>
        <MotionPressable testID="duel-pass" accessibilityRole="button" accessibilityLabel={t("betaProgression.duel.pass")} onPress={() => choose("pass")}
          style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ ...preset.body, fontSize: 16, lineHeight: 20, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{t("betaProgression.duel.pass")}</Text>
        </MotionPressable>
      </View>
    </View>
  </SafeAreaView>;
}
