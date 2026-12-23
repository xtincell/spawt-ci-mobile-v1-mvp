// « Ton mois » et « Tes envies et tes coups de cœur » (bêta 2, `beta-progression`).
// Ton mois est attaché au coup de cœur mensuel : la photo et le nom du coup de cœur du mois, ses
// lieux, passages et quartiers, puis le coup de cœur du mois en cours à donner. Le Wrapped reste
// annuel. Maquette : `palais-mois`, `palais-envies`, `palais-envies-2`.
//
// Donner son coup de cœur : la zone du lieu ouvre sa fiche ; le geste est à côté, libellé, jamais
// dans la zone. Le cœur se remplit, et la bulle du Chat confirme tout de suite.

import { MotionPressable, MotionView } from "../../motion";
import { useMemo, useRef, useState } from "react";
import { Image, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "../primitives/Ico";
import { BlockTitle, Hearts, Invite, PlaceLine, ProgressionScreen, QR, Tile, TileRow, Vignette } from "./ProgressionUi";
import { monthName, shortDate, useMyCoeurs, useProgressionBase } from "../../lib/use-progression";
import { isFirstMonth, monthKeyOf, monthPlaces, monthSummary, previousMonthKey } from "../../lib/progression-palais";
import { giveCoupDeCoeur, removeCoupDeCoeur, type MonCoupDeCoeur } from "../../lib/data-source";
import { mokaSays } from "../../lib/moka-says";
import { placeDisplayName } from "../../lib/place-name";
import { useSpawterStore } from "../../store/spawter-store";
import { STADE_DESCRIPTORS } from "../../types/stade";

type Translate = ReturnType<typeof useTranslation>["t"];
const currentMonthKey = () => monthKeyOf(new Date().toISOString());

/** Donner, ou reprendre, le coup de cœur du mois en cours. */
function useGiveCoeur(reload: () => Promise<void>) {
  const { t } = useTranslation();
  const busy = useRef(false);
  const [pending, setPending] = useState<string | null>(null);
  const month = monthName(currentMonthKey(), t);
  const run = async (placeId: string, name: string, given: boolean) => {
    if (busy.current) return;
    busy.current = true; setPending(placeId);
    try {
      const res = given ? await removeCoupDeCoeur(placeId) : await giveCoupDeCoeur(placeId);
      if (!res) mokaSays(t("betaProgression.mois.moka_error"), "bof");
      else if (res.ok) mokaSays(given ? t("betaProgression.mois.moka_removed", { month }) : t("betaProgression.mois.moka_given", { month, name }), given ? "salut" : "coupdecoeur");
      else if (res.code === "quota_exhausted") mokaSays(t("betaProgression.mois.moka_quota", { month }), "bof");
      await reload();
    } finally { busy.current = false; setPending(null); }
  };
  return { run, pending };
}

/** La zone du lieu (vers sa fiche) et, à côté, le geste « Coup de cœur ». */
function CoeurDonner({ placeId, given, onToggle, busy, t }: { placeId: string; given: boolean; onToggle: () => void; busy: boolean; t: Translate }) {
  const router = useRouter();
  const [confirm,setConfirm]=useState(false);
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const { fullById, spawts } = useProgressionBase();
  const place = fullById.get(placeId);
  const name = place ? placeDisplayName(place) : "";
  const visited = spawts.filter((s) => s.place_id === placeId && !s.is_seed && !s.is_cancelled).sort((a, b) => b.arrived_at.localeCompare(a.arrived_at))[0]?.arrived_at;
  const month = monthName(currentMonthKey(), t);
  return <View testID="coeur-donner" style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
    <MotionPressable accessibilityRole="button" accessibilityLabel={name} onPress={() => router.push({ pathname: "/place/[id]", params: { id: placeId, ref: "direct" } } as never)}
      style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 64, borderRadius: radius.lg,
        backgroundColor: pressed ? colors.surface.subtle : "transparent" })}>
      <Vignette uri={place?.cover_photo_url} size={48} />
      <QR q={visited ? t("betaProgression.mois.spawted_on", { date: shortDate(visited, t) }) : month} a={name} />
    </MotionPressable>
    <View style={{maxWidth:"48%"}}>
    <MotionPressable testID="coeur-donner-btn" accessibilityRole="button" disabled={busy} accessibilityState={{ selected: given, busy }}
      accessibilityLabel={given ? confirm?t("cdc.confirm_remove"):t("betaProgression.mois.take_back_aria", { month }) : t("betaProgression.mois.give_aria", { month, name })}
      onPress={()=>{if(given&&!confirm){setConfirm(true);return;}setConfirm(false);onToggle();}}
      style={({ pressed }) => ({ minWidth: 88, minHeight: 64, alignItems: "center", justifyContent: "center", gap: 2, paddingHorizontal: spacing.sm,
        borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.subtle, backgroundColor: pressed ? colors.surface.subtle : colors.surface.raised,
        opacity: pressed ? 0.88 : 1 })}>
      <Ico name="heart" size={24} filled={given} color={colors.state.danger} />
      <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{given ? confirm?t("cdc.confirm_remove"):t("betaProgression.mois.given") : t("betaProgression.mois.give")}</Text>
    </MotionPressable>
    {given&&confirm?<MotionPressable testID="coeur-cancel" accessibilityRole="button" style={{minHeight:44,alignItems:"center",justifyContent:"center"}} onPress={()=>setConfirm(false)}>
      <Text style={{...preset.small,color:colors.brand.deep}}>{t("common.cancel")}</Text>
    </MotionPressable>:null}
    </View>
  </View>;
}

/** Le coup de cœur du mois en cours : celui donné, ou un lieu du mois à qui le donner. */
function CurrentCoeur({ coeurs, reload, t }: { coeurs: MonCoupDeCoeur[] | null; reload: () => Promise<void>; t: Translate }) {
  const { spawts, createdAt } = useProgressionBase();
  const stade = useSpawterStore((s) => s.spawter?.stade ?? "touriste");
  const { run, pending } = useGiveCoeur(reload);
  const key = currentMonthKey();
  const given = (coeurs ?? []).filter((c) => c.is_current_month);
  const quota = STADE_DESCRIPTORS[stade].coupsDeCoeurBase;
  const candidates = monthPlaces(spawts, key, createdAt).filter((id) => !given.some((g) => g.place_id === id));
  const { fullById } = useProgressionBase();
  const nameOf = (id: string, fallback = "") => { const p = fullById.get(id); return p ? placeDisplayName(p) : fallback; };
  if (coeurs === null) return null;
  return <View style={{ gap: 4 }}>
    {given.map((g) => <CoeurDonner key={g.place_id} placeId={g.place_id} given busy={pending === g.place_id} t={t}
      onToggle={() => void run(g.place_id, nameOf(g.place_id, g.place_name), true)} />)}
    {given.length < quota ? candidates[0] ? <CoeurDonner placeId={candidates[0]} given={false} busy={pending === candidates[0]} t={t}
      onToggle={() => void run(candidates[0]!, nameOf(candidates[0]!), false)} />
      : <Invite testID="coeur-donner-vide" text={t("betaProgression.mois.give_none")} /> : null}
  </View>;
}

export function PalaisMoisScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, radius, spacing } = useTheme();
  const params = useLocalSearchParams<{ mois?: string }>();
  const { spawts, byId, fullById, createdAt } = useProgressionBase();
  const { coeurs, reload } = useMyCoeurs();
  const now = currentMonthKey();
  const fallback = (coeurs ?? []).filter((c) => !c.is_current_month).sort((a, b) => b.month_key.localeCompare(a.month_key))[0]?.month_key ?? now;
  const key = params.mois && /^\d{4}-(0[1-9]|1[0-2])$/.test(params.mois) ? params.mois : fallback;
  const ids = monthPlaces(spawts,key,createdAt);
  const summary = useMemo(() => monthSummary(spawts, key, byId, createdAt), [spawts, key, byId, createdAt]);
  const before = useMemo(() => monthSummary(spawts, previousMonthKey(key), byId, createdAt), [spawts, key, byId, createdAt]);
  const coeur = (coeurs ?? []).find((c) => c.month_key === key) ?? null;
  const month = monthName(key, t);
  const lead = isFirstMonth(createdAt, key) ? t("betaProgression.mois.lead_first")
    : t("betaProgression.mois.lead_compare", { count: before.lieux, month: monthName(previousMonthKey(key), t) });
  const photo = coeur ? fullById.get(coeur.place_id)?.cover_photo_url ?? coeur.cover_photo_url : null;
  return <ProgressionScreen testID="palais-mois" title={t("betaProgression.mois.title", { month })} lead={lead}>
    <View style={{ gap: spacing.md }}>
      {photo ? <Image source={{ uri: photo }} accessible={false} resizeMode="cover" style={{ width: "100%", aspectRatio: 1.25, borderRadius: radius.md, backgroundColor: colors.surface.subtle }} /> : null}
      <View testID="palais-mois-coeur" style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        <View style={{ flex: 1 }}><QR q={t("betaProgression.mois.coeur_q", { month })} a={coeur ? coeur.place_name : t("betaProgression.mois.coeur_none")} big /></View>
        {coeur ? <MotionView preset="pop" replayKey={key}><Ico name="heart" size={24} filled color={colors.state.danger} /></MotionView> : null}
      </View>
    </View>
    <TileRow>
      <Tile icon="pin" label={t("betaProgression.mois.tile_lieux")} value={String(summary.lieux)} testID="palais-mois-lieux" />
      <Tile icon="paw" label={t("betaProgression.mois.tile_passages")} value={String(summary.passages)} testID="palais-mois-passages" />
      <Tile icon="map" label={t("betaProgression.mois.tile_quartiers")} value={String(summary.quartiers)} testID="palais-mois-quartiers" />
    </TileRow>
    {ids.length ? <View testID="month-addresses" style={{gap:spacing.xs}}>
      <BlockTitle title={t("betaProgression.monthlyPlaces")} />
      {ids.map(id=>{
        const p=fullById.get(id);
        return p ? <PlaceLine key={id} testID={"month-open-"+id} title={placeDisplayName(p)} uri={p.cover_photo_url}
          lines={[p.location?.neighborhood].filter(Boolean)} onPress={()=>router.push({pathname:"/place/[id]",params:{id,ref:"direct"}} as never)}/>
          : <Invite key={id} text={t("betaProgression.unknownPlace")} />;
      })}
    </View> : null}
    <Tile icon="paw" testID="month-journal" label={t("mes_spawts.title")} onPress={()=>router.push("/spawts")} />
    {key !== now ? <View style={{ gap: spacing.sm }}>
      <BlockTitle title={t("betaProgression.mois.coeur_q", { month: monthName(now, t) })} />
      <CurrentCoeur coeurs={coeurs} reload={reload} t={t} />
    </View> : !coeur ? <CurrentCoeur coeurs={coeurs} reload={reload} t={t} /> : null}
  </ProgressionScreen>;
}

export function PalaisEnviesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const { fullById } = useProgressionBase();
  const savedIds = useSpawterStore((s) => s.savedPlaceIds);
  const { coeurs, reload } = useMyCoeurs();
  const now = currentMonthKey();
  const past = (coeurs ?? []).filter((c) => !c.is_current_month).sort((a, b) => b.month_key.localeCompare(a.month_key));
  const given = (coeurs ?? []).filter((c) => c.is_current_month);
  const saved = [...savedIds].map((id) => fullById.get(id)).filter((p): p is NonNullable<typeof p> => Boolean(p));
  const open = (id: string) => router.push({ pathname: "/place/[id]", params: { id, ref: "direct" } } as never);
  const rule: [number, string][] = [[1, "rule_detective"], [2, "rule_djidji"], [3, "rule_guide"]];
  return <ProgressionScreen testID="palais-envies" title={t("betaProgression.envies.title")}>
    <View style={{ gap: spacing.sm }}>
      <BlockTitle title={t("betaProgression.envies.coeurs_title")} meta={coeurs ? t("betaProgression.envies.coeurs_meta", { count: coeurs.length }) : null} />
      {coeurs && !given.length ? <View testID="palais-envies-a-donner" style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 56,
        padding: spacing.md, borderRadius: radius.lg, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.brand.deep }}>
        <Ico name="heart" size={24} color={colors.state.danger} />
        <QR q={monthName(now, t, true)} a={t("betaProgression.envies.to_give")} />
      </View> : null}
      <CurrentCoeur coeurs={coeurs} reload={reload} t={t} />
      {past.map((c) => <PlaceLine key={`${c.month_key}-${c.place_id}`} testID="palais-envies-mois" uri={fullById.get(c.place_id)?.cover_photo_url ?? c.cover_photo_url}
        title={c.place_name} lines={[t("betaProgression.envies.closed", { month: monthName(c.month_key, t, true) })]}
        onPress={() => router.push({ pathname: "/palais/mois", params: { mois: c.month_key } } as never)} />)}
      <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("betaProgression.envies.rule")}</Text>
      <TileRow>
        {rule.map(([n, k]) => <Tile key={k} icon={<Hearts count={n} label={t("betaProgression.stade.coeurs_aria", { count: n })} />} label={t(`betaProgression.envies.${k}`)} />)}
      </TileRow>
    </View>
    <View style={{ gap: spacing.xs }}>
      <BlockTitle title={t("betaProgression.envies.envies_title")} meta={t("betaProgression.envies.envies_places", { count: saved.length })} />
      <Tile icon="bookmark" testID="envies-lists" label={t("betaProgression.lists")} onPress={()=>router.push("/saved")} />
      {saved.length ? saved.map((p) => <PlaceLine key={p.id} testID="palais-envies-lieu" uri={p.cover_photo_url} title={placeDisplayName(p)} onPress={() => open(p.id)}
        lines={[[p.cuisine?.find((c) => c !== "autre") ? t(`cuisine.${p.cuisine.find((c) => c !== "autre")}`) : null, p.location?.neighborhood].filter(Boolean).join(" · ")]} />)
        : <Invite testID="palais-envies-vide" icon="bookmark" text={t("betaProgression.envies.envies_empty")} />}
    </View>
  </ProgressionScreen>;
}
