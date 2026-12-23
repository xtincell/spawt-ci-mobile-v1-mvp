// Ton Palais en clair (bêta, drapeau `beta-gout`) et sa jauge de netteté (drapeau `beta-jauge`).
//
// Écart assumé à la règle R8 de la 63 (le graphe des axes réservé à l'équipe), limité à la bêta :
// les cinq axes en curseurs à deux pôles, pas en radar. Règle « Question et réponse » de la
// grammaire : la question en petit au-dessus (« Tanière ou Nomade »), la réponse en gros dessous
// (« Plutôt Nomade »). Toucher un axe ouvre sa feuille : d'où il vient (« Tu l'as dit », « Le Chat
// l'a lu ») et ce qui l'a fait bouger, relu dans les vraies données (palais-traces.ts).
// Maquette : Beta 1/captures/palais-v2, palais-gout, palais-axe.

import { MotionPressable } from "../../motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "../primitives/Ico";
import { IcoGout, PALAIS_AXIS_ICON } from "../primitives/IcoGout";
import { GoutSheet } from "../GoutSheet";
import { useSpawterStore } from "../../store/spawter-store";
import { usePlaces } from "../../lib/use-places";
import { peekPlace } from "../../lib/place-preview";
import { axisReading, palaisAxisValue, palaisNettete, sliderPosition, PALAIS_AXIS_ORDER } from "../../lib/palais-clair";
import { axisSources, buildPalaisTraces, loadPalaisUserSignals, type AxisTrace, type CalibrationSignal, type SwipeSignal, type TracePlace } from "../../lib/palais-traces";
import type { PalaisAxis, UserPalais } from "../../types/palais";
import { STADE_DESCRIPTORS, type Stade } from "../../types/stade";

const POLE_KEY: Record<PalaisAxis, readonly [string, string]> = {
  racines_horizons: ["racines", "horizons"],
  taniere_nomade: ["taniere", "nomade"],
  exigeant_enthousiaste: ["exigeant", "enthousiaste"],
  foule_secret: ["foule", "secret"],
  maquis_table: ["maquis", "table"],
};
/** Au-delà, la feuille résume (« Et N traces plus anciennes ») : un défiloir lisible, pas un journal. */
const TRACES_SHOWN = 8;

type Translate = ReturnType<typeof useTranslation>["t"];

function useAxisWords(t: Translate) {
  return useCallback((axis: PalaisAxis, value: number) => {
    const [neg, pos] = POLE_KEY[axis];
    const poleName = (key: string) => t(`betaGout.palais.pole.${key}`);
    const question = t("betaGout.palais.question", { neg: poleName(neg), pos: poleName(pos) });
    const reading = axisReading(value);
    const poleKey = reading.pole === "neg" ? neg : reading.pole === "pos" ? pos : null;
    const answer = !poleKey ? t("betaGout.palais.reading_entre")
      : reading.strength === "franc" ? poleName(poleKey) : t("betaGout.palais.reading_plutot", { pole: poleName(poleKey) });
    return { question, answer, poleKey, negName: poleName(neg), posName: poleName(pos) };
  }, [t]);
}

/** La piste à deux pôles : le trait part du milieu vers le curseur. */
function AxisSlider({ value, label }: { value: number; label: string }) {
  const { colors, radius } = useTheme();
  const x = sliderPosition(value);
  const from = Math.min(0.5, x);
  const to = Math.max(0.5, x);
  return <View accessible accessibilityLabel={label} style={{ height: 16, justifyContent: "center" }}>
    <View style={{ height: 4, borderRadius: radius.full, backgroundColor: colors.surface.subtle }} />
    <View style={{ position: "absolute", left: `${from * 100}%`, width: `${(to - from) * 100}%`, height: 4, borderRadius: radius.full, backgroundColor: colors.brand.deep }} />
    <View style={{ position: "absolute", left: "50%", marginLeft: -1, width: 2, height: 10, backgroundColor: colors.border.strong }} />
    <View style={{ position: "absolute", left: `${x * 100}%`, marginLeft: -8, width: 16, height: 16, borderRadius: radius.full,
      borderWidth: 3, borderColor: colors.surface.raised, backgroundColor: colors.brand.deep }} />
  </View>;
}

/** Les traces du Palais : spawts et avis du store, lieux de l'inventaire, réponses et swipes en base. */
function usePalaisTraces(spawterId: string | null, enabled: boolean): { traces: AxisTrace[]; loaded: boolean } {
  const spawts = useSpawterStore((s) => s.spawts);
  const { places } = usePlaces();
  const [signals, setSignals] = useState<{ owner: string; calibration: CalibrationSignal[]; swipes: SwipeSignal[] } | null>(null);
  const asked = useRef<string | null>(null);
  useEffect(() => {
    if (!enabled || !spawterId || asked.current === spawterId) return;
    asked.current = spawterId;
    let active = true;
    void loadPalaisUserSignals(spawterId).then((read) => { if (active) setSignals({ owner: spawterId, ...read }); });
    return () => { active = false; };
  }, [enabled, spawterId]);
  const mine = signals?.owner === spawterId ? signals : null;
  const traces = useMemo(() => {
    const byId = new Map<string, TracePlace>();
    const remember = (id: string) => {
      if (byId.has(id)) return;
      const place = places.find((p) => p.id === id) ?? peekPlace(id);
      if (place) byId.set(id, { name: place.name, cuisine: place.cuisine, adn: place.adn, total_spawts: place.total_spawts ?? 0, signals: place.signals });
    };
    for (const s of spawts) remember(s.place_id);
    for (const s of mine?.swipes ?? []) remember(s.place_id);
    return buildPalaisTraces({ spawts, places: byId, swipes: mine?.swipes ?? [], calibration: mine?.calibration ?? [] });
  }, [spawts, places, mine]);
  return { traces, loaded: mine !== null };
}

function whenWords(iso: string, t: Translate, now = Date.now()): string {
  const at = Date.parse(iso);
  if (!Number.isFinite(at)) return "";
  const days = Math.max(0, Math.floor((now - at) / 86_400_000));
  if (days === 0) return t("betaGout.palais.when_today");
  if (days === 1) return t("betaGout.palais.when_yesterday");
  if (days < 14) return t("betaGout.palais.when_days", { count: days });
  if (days < 60) return t("betaGout.palais.when_weeks", { count: Math.floor(days / 7) });
  return t("betaGout.palais.when_months", { count: Math.floor(days / 30) });
}

/** « Ton goût » : les cinq axes en clair. `nettete` (drapeau `beta-jauge`) s'affiche en tête. */
export function PalaisGoutSection({ palais, spawterId, nettete }: {
  palais: Pick<UserPalais, `axe_${PalaisAxis}`>; spawterId: string | null; nettete: number | null;
}) {
  const { t } = useTranslation();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const words = useAxisWords(t);
  const [open, setOpen] = useState<PalaisAxis | null>(null);
  const [everOpened, setEverOpened] = useState(false);
  const { traces, loaded } = usePalaisTraces(spawterId, everOpened);
  return <View testID="palais-gout" style={{ gap: spacing.md }}>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
      <Text accessibilityRole="header" style={{ ...preset.display, fontSize: 24, lineHeight: 28, color: colors.brand.deep }}>{t("betaGout.palais.title")}</Text>
      {nettete !== null ? <Text testID="palais-gout-nettete" style={{ ...preset.body, color: colors.text.secondary }}>
        {t("betaGout.palais.nettete_meta", { percent: Math.round(Math.max(0, Math.min(1, nettete)) * 100) })}</Text> : null}
    </View>
    <View style={{ borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.paper, overflow: "hidden" }}>
      {PALAIS_AXIS_ORDER.map((axis, i) => {
        const value = palaisAxisValue(palais, axis);
        const w = words(axis, value);
        return <MotionPressable key={axis} testID={`palais-axe-${axis}`} accessibilityRole="button"
          accessibilityLabel={t("betaGout.palais.axis_aria", { question: w.question, answer: w.answer })}
          onPress={() => { setEverOpened(true); setOpen(axis); }}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 72, paddingHorizontal: spacing.base,
            paddingVertical: spacing.md, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border.hairline,
            backgroundColor: pressed ? colors.surface.subtle : "transparent" })}>
          <IcoGout name={PALAIS_AXIS_ICON[axis]} size={24} color={colors.brand.deep} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ ...preset.body, color: colors.text.secondary }}>{w.question}</Text>
            <Text style={{ ...preset.body, fontSize: 16, lineHeight: 20, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{w.answer}</Text>
            <View style={{ marginTop: spacing.xs }}><AxisSlider value={value} label={t("betaGout.palais.slider_aria", { neg: w.negName, pos: w.posName })} /></View>
          </View>
          <Ico name="chevron-right" size={20} color={colors.brand.deep} />
        </MotionPressable>;
      })}
    </View>
    {open ? <PalaisAxisSheet axis={open} value={palaisAxisValue(palais, open)} traces={traces} loaded={loaded} onClose={() => setOpen(null)} /> : null}
  </View>;
}

/** La feuille d'un axe : la réponse, sa source, ce qui l'a fait bouger. */
export function PalaisAxisSheet({ axis, value, traces, loaded, onClose }: {
  axis: PalaisAxis; value: number; traces: readonly AxisTrace[]; loaded: boolean; onClose: () => void;
}) {
  const { t } = useTranslation();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const w = useAxisWords(t)(axis, value);
  const [neg, pos] = POLE_KEY[axis];
  const mine = traces.filter((trace) => trace.axis === axis);
  const sources = axisSources(traces, axis);
  const shown = mine.slice(0, TRACES_SHOWN);
  const label = (trace: AxisTrace) => trace.kind === "avis" && trace.note !== undefined
    ? t("betaGout.palais.trace_avis", { count: trace.note }) : t(`betaGout.palais.trace_${trace.kind}`);
  const chip = (icon: "parole" | "paw", text: string, color: string, testID: string) => <View testID={testID}
    style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs, minHeight: 32, paddingHorizontal: spacing.md, borderRadius: radius.full,
      backgroundColor: colors.surface.subtle }}>
    {icon === "paw" ? <Ico name="paw" size={16} filled color={color} /> : <IcoGout name="parole" size={16} color={color} />}
    <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color }}>{text}</Text>
  </View>;
  return <GoutSheet visible onClose={onClose} testID="palais-axe-sheet">
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, paddingRight: 44 }}>
      <View style={{ width: 56, height: 56, borderRadius: radius.full, borderWidth: 2, borderColor: colors.brand.deep, alignItems: "center", justifyContent: "center" }}>
        <IcoGout name={PALAIS_AXIS_ICON[axis]} size={24} color={colors.brand.deep} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ ...preset.body, color: colors.text.secondary }}>{w.question}</Text>
        <Text accessibilityRole="header" style={{ ...preset.display, fontSize: 26, lineHeight: 30, color: colors.brand.deep }}>{w.answer}</Text>
      </View>
    </View>
    <Text style={{ ...preset.body, color: colors.text.primary }}>{t(`betaGout.palais.hint.${w.poleKey ?? "entre"}`)}</Text>
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
      <Ico name="lock" size={16} color={colors.text.secondary} />
      <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("betaGout.palais.private")}</Text>
    </View>
    {sources.dit || sources.lu ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
      {sources.dit ? chip("parole", t("betaGout.palais.source_dit"), colors.brand.deep, "palais-axe-source-dit") : null}
      {sources.lu ? chip("paw", t("betaGout.palais.source_lu"), colors.brand.accent, "palais-axe-source-lu") : null}
    </View> : null}
    <Text accessibilityRole="header" style={{ ...preset.h2, color: colors.brand.deep, marginTop: spacing.sm }}>{t("betaGout.palais.moved_title")}</Text>
    {shown.length ? <View>
      {shown.map((trace, i) => <View key={`${trace.kind}-${trace.placeId ?? "calibrage"}-${trace.at}-${i}`} testID="palais-axe-trace"
        style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 56, paddingVertical: spacing.sm,
          borderTopWidth: 1, borderTopColor: colors.border.hairline }}>
        <View style={{ flex: 1 }}>
          <Text style={{ ...preset.body, color: colors.text.primary }}>
            {trace.placeId ? <Text style={{ fontFamily: "Gotham-Bold" }}>{trace.placeName ?? t("betaGout.palais.trace_place_unknown")} · </Text> : null}
            {label(trace)}
          </Text>
          <Text style={{ ...preset.small, color: colors.text.secondary }}>{whenWords(trace.at, t)}</Text>
        </View>
        <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>
          {t("betaGout.palais.trace_pole", { pole: t(`betaGout.palais.pole.${trace.pole === "neg" ? neg : pos}`) })}</Text>
      </View>)}
      {mine.length > shown.length ? <Text style={{ ...preset.small, color: colors.text.secondary, paddingTop: spacing.sm }}>
        {t("betaGout.palais.moved_more", { count: mine.length - shown.length })}</Text> : null}
    </View> : null}
    {/* Le manque attend la lecture des réponses et swipes : pas de « rien » avant de savoir. */}
    {shown.length === 0 && loaded ? <View testID="palais-axe-empty" style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.base,
      borderRadius: radius.lg, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.brand.deep }}>
      <Ico name="paw" size={20} color={colors.brand.deep} />
      <Text style={{ ...preset.body, flex: 1, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{t("betaGout.palais.moved_empty")}</Text>
    </View> : null}
  </GoutSheet>;
}

/** Jauge de netteté (drapeau `beta-jauge`) : la confiance du Palais, ce qui la fait monter, un seul objectif proche. */
export function PalaisJauge({ confidence, uniqueSpots, stade }: { confidence: number; uniqueSpots: number; stade: Stade }) {
  const { t } = useTranslation();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const j = palaisNettete({ confidence, uniqueSpots, stade });
  const objective = j.objective.kind === "score" ? t("betaGout.jauge.objective_score", { count: j.objective.remaining })
    : j.objective.kind === "stade" ? t("betaGout.jauge.objective_stade", { count: j.objective.remaining,
      next: STADE_DESCRIPTORS[j.objective.next].label, percent: j.objective.percent })
      : t("betaGout.jauge.objective_max");
  return <View testID="palais-jauge" style={{ padding: spacing.base, gap: spacing.md, borderRadius: radius.lg, borderWidth: 1,
    borderColor: colors.border.hairline, backgroundColor: colors.surface.paper }}>
    <Text accessibilityRole="header" style={{ ...preset.h2, color: colors.brand.deep }}>{t("betaGout.jauge.title", { percent: j.percent })}</Text>
    <View accessible accessibilityRole="progressbar" accessibilityLabel={t("betaGout.jauge.aria", { percent: j.percent, threshold: j.thresholdPercent })}
      accessibilityValue={{ min: 0, max: 100, now: j.percent }} style={{ gap: spacing.xs }}>
      <View style={{ height: 8, borderRadius: radius.full, backgroundColor: colors.surface.subtle, overflow: "hidden" }}>
        <View style={{ width: `${Math.max(2, j.percent)}%`, height: 8, borderRadius: radius.full, backgroundColor: colors.brand.deep }} />
      </View>
      <View style={{ position: "absolute", left: `${j.thresholdPercent}%`, top: -2, width: 2, height: 12, backgroundColor: colors.text.secondary }} />
      <Text style={{ ...preset.small, marginLeft: `${Math.max(0, j.thresholdPercent - 6)}%`, color: colors.text.secondary }}>
        {t("betaGout.jauge.threshold", { percent: j.thresholdPercent })}</Text>
    </View>
    <View testID={`palais-jauge-objectif-${j.objective.kind}`} style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md,
      borderRadius: radius.lg, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.brand.deep }}>
      <Ico name="paw" size={20} color={colors.brand.deep} />
      <Text style={{ ...preset.body, flex: 1, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{objective}</Text>
    </View>
    <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("betaGout.jauge.rises")} {t("betaGout.jauge.refine")}</Text>
  </View>;
}
