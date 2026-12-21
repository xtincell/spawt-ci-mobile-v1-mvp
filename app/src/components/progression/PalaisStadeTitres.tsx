// « Ton stade et tes titres » (bêta 2, `beta-progression` ; plan, items 6 et 16).
// Maquette : `palais-stade`, `palais-stade-2`. Chaque stade, son seuil, ses coups de cœur par mois ;
// ce qui compte en trois tuiles ; un seul objectif proche (« À portée de fourchette ») ; les titres,
// gagnés en plein, à venir en pointillé. Ni série ni pièce ; les visites d'avant SPAWT ne comptent pas.

import { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico, type IconName } from "../primitives/Ico";
import { Bar, BlockTitle, Hearts, ProgressionScreen, QR, Tile, TileRow } from "./ProgressionUi";
import { shortDate, useProgressionBase } from "../../lib/use-progression";
import { buildTitles, catalogueMetrics, closestTitle, homeCommune, localBadges, stadeLadder, type TitleItem } from "../../lib/progression-palais";
import { listBadges } from "../../lib/data-source";
import { STADE_DESCRIPTORS } from "../../types/stade";
import type { BadgeSnapshot } from "../../types/progression";

const TITLE_ICON: Record<string, IconName> = {
  premier_spawt: "paw", palais_diversifie: "fork", traversee: "map", calibre: "pencil", chasseur_de_pepites: "search",
  maquis: "bowl", by_night: "spark",
};

/** Les titres du serveur : lus une fois ; sans eux, la métrique locale suffit. */
function useBadgeSnapshot(owner: string | null | undefined): BadgeSnapshot | null {
  const [snap, setSnap] = useState<{ owner: string; data: BadgeSnapshot } | null>(null);
  useEffect(() => {
    if (!owner) return;
    let active = true;
    void listBadges(owner).then((data) => { if (active) setSnap({ owner, data }); }).catch(() => undefined);
    return () => { active = false; };
  }, [owner]);
  return snap && snap.owner === owner ? snap.data : null;
}

export function useTitles() {
  const base = useProgressionBase();
  const snapshot = useBadgeSnapshot(base.spawter?.id);
  const titles = useMemo(() => {
    const home = homeCommune(base.spawter?.neighborhood, base.places, base.verified);
    return buildTitles({
      unlocked: snapshot?.unlocked ?? null, catalogue: snapshot?.catalogue ?? null,
      metrics: catalogueMetrics(base.spawts, base.byId),
      local: localBadges({ spawts: base.spawts, accountCreatedAt: base.createdAt, placesById: base.byId, home }),
    });
  }, [snapshot, base.spawts, base.byId, base.places, base.verified, base.createdAt, base.spawter?.neighborhood]);
  return { ...base, titles };
}

export function titleName(item: TitleItem, t: ReturnType<typeof useTranslation>["t"]): string {
  return item.kind === "catalogue" ? t(`badge.${item.code}.title`) : t(`betaProgression.stade.local.${item.code}`, { commune: item.commune ?? "" });
}

export function PalaisStadeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const { spawter, verified, titles } = useTitles();
  const stade = spawter?.stade ?? "touriste";
  const ladder = stadeLadder(stade, verified.length);
  const near = closestTitle(titles);
  const earned = titles.filter((x) => x.earned).length;
  const lead = verified.length
    ? t("betaProgression.stade.lead", { count: verified.length, date: shortDate(verified[0]!.first_at, t) })
    : t("betaProgression.stade.lead_zero");
  const cond = (item: TitleItem) => t(`betaProgression.stade.cond.${item.code}`);

  return <ProgressionScreen testID="palais-stade-titres" title={t("betaProgression.stade.title")} lead={lead}>
    <View style={{ gap: spacing.sm }}>
      <BlockTitle title={t("betaProgression.stade.ladder_title")} />
      <View style={{ borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.paper, overflow: "hidden" }}>
        {ladder.map((r, i) => {
          const here = r.state === "ici";
          const reached = r.state !== "avenir";
          return <View key={r.stade} testID={`palais-stade-${r.stade}`} style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 64,
            paddingHorizontal: spacing.md, paddingVertical: spacing.md, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border.hairline,
            backgroundColor: here ? colors.surface.subtle : "transparent" }}>
            <View style={{ width: 32, height: 32, borderRadius: radius.full, alignItems: "center", justifyContent: "center",
              backgroundColor: reached ? colors.brand.deep : "transparent", borderWidth: reached ? 0 : 1.5, borderStyle: "dashed", borderColor: colors.brand.deep }}>
              {reached ? <Ico name="check" size={16} color={colors.text.inverse} /> : null}
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ ...preset.body, fontSize: 16, lineHeight: 20, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{STADE_DESCRIPTORS[r.stade].label}</Text>
              <Text style={{ ...preset.body, color: colors.text.secondary }}>
                {r.max === null ? t("betaProgression.stade.range_top", { min: r.min }) : t("betaProgression.stade.range", { min: r.min, max: r.max })}</Text>
              {here ? <Text testID="palais-stade-ici" style={{ ...preset.small, alignSelf: "flex-start", fontFamily: "Gotham-Bold", overflow: "hidden",
                paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.full, backgroundColor: colors.brand.deep, color: colors.text.inverse }}>
                {t("betaProgression.stade.here")}</Text> : null}
              {r.remaining !== null ? <Text testID="palais-stade-encore" style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>
                {t("betaProgression.stade.remaining", { count: r.remaining })}</Text> : null}
            </View>
            <Hearts count={r.coeurs} suffix={t("betaProgression.stade.per_month")} label={t("betaProgression.stade.coeurs_aria", { count: r.coeurs })} />
          </View>;
        })}
      </View>
    </View>

    <View style={{ gap: spacing.sm }}>
      <BlockTitle title={t("betaProgression.stade.counts_title")} />
      <TileRow>
        <Tile icon="pin" label={t("betaProgression.stade.tile_sur_place")} />
        <Tile icon="calendrier" label={t("betaProgression.stade.tile_depuis")} />
        <Tile icon="lock" label={t("betaProgression.stade.tile_jamais_perdu")} />
      </TileRow>
      <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("betaProgression.stade.rule")}</Text>
    </View>

    {near ? <View testID="palais-stade-portee" style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.base,
      borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.subtle, backgroundColor: colors.surface.raised }}>
      <Ico name={TITLE_ICON[near.code] ?? "ribbon"} size={24} color={colors.brand.deep} />
      <View style={{ flex: 1, gap: spacing.xs }}>
        <QR q={t("betaProgression.stade.portee")} a={titleName(near, t)} />
        <Text style={{ ...preset.small, color: colors.text.secondary }}>{cond(near)} · {t("betaProgression.stade.progress", { current: near.current, threshold: near.threshold })}</Text>
        <Bar current={near.current ?? 0} total={near.threshold} label={t("betaProgression.stade.progress_aria", { current: near.current, threshold: near.threshold })} />
      </View>
    </View> : null}

    <View style={{ gap: spacing.sm }}>
      <BlockTitle title={t("betaProgression.stade.titres_title")} meta={t("betaProgression.stade.titres_meta", { count: earned })} />
      {titles.filter((x) => x !== near).map((item) => <View key={item.key} testID={`palais-titre-${item.key}`} style={{ flexDirection: "row", alignItems: "center",
        gap: spacing.md, minHeight: 64, padding: spacing.md, borderRadius: radius.lg, borderWidth: item.earned ? 0 : 1.5, borderStyle: item.earned ? "solid" : "dashed",
        borderColor: colors.brand.deep, backgroundColor: item.earned ? colors.brand.deep : colors.surface.raised }}>
        <Ico name={TITLE_ICON[item.code] ?? "ribbon"} size={24} color={item.earned ? colors.text.inverse : colors.brand.deep} filled={item.earned && item.code === "premier_spawt"} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ ...preset.body, fontSize: 16, lineHeight: 20, fontFamily: "Gotham-Bold", color: item.earned ? colors.text.inverse : colors.text.primary }}>{titleName(item, t)}</Text>
          <Text style={{ ...preset.small, color: item.earned ? colors.text.inverse : colors.text.secondary }}>
            {item.kind === "local" ? `${t("betaProgression.stade.local_badge")} · ` : ""}{cond(item)}</Text>
          {item.earned ? <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color: colors.text.inverse }}>
            {item.earned_at ? t("betaProgression.stade.earned_on", { date: shortDate(item.earned_at, t) }) : t("betaProgression.stade.earned")}</Text>
            : item.current !== null && item.current > 0 ? <View style={{ gap: spacing.xs }}>
              <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("betaProgression.stade.progress", { current: item.current, threshold: item.threshold })}</Text>
              <Bar current={item.current} total={item.threshold} label={t("betaProgression.stade.progress_aria", { current: item.current, threshold: item.threshold })} />
            </View> : null}
        </View>
      </View>)}
      <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("betaProgression.stade.titres_rule")}</Text>
    </View>
    <TileRow>
      <Tile icon="calendrier" testID="stade-mois" label={t("betaProgression.monthlySummary")} onPress={()=>router.push("/palais/mois")} />
      <Tile icon="map" testID="stade-commune" label={t("betaProgression.commune.title")} onPress={()=>router.push("/palais/commune")} />
      <Tile icon="heart" testID="stade-coeurs" label={t("cdc.mine_title")} onPress={()=>router.push("/palais/envies")} />
    </TileRow>
  </ProgressionScreen>;
}
