// Ce que la progression ajoute à l'onglet Palais (bêta 2, `beta-progression`), maquette `palais-v2` :
// le coup de cœur du mois en deux tuiles (le mois en cours, à donner en pointillé ; le dernier mois
// donné, qui ouvre « Ton mois »), puis trois raccourcis résumés : Ton top, Ta commune, Tes titres.
// Chaque tuile résume ; le détail vit dans sa page.

import { MotionPressable } from "../../motion";
import { useMemo, type ReactNode } from "react";
import { Image, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "../primitives/Ico";
import { BlockTitle, Tile, TileRow } from "./ProgressionUi";
import { monthName, useTopAndDuels } from "../../lib/use-progression";
import { communeSummary, homeCommune, monthKeyOf } from "../../lib/progression-palais";
import { placeDisplayName } from "../../lib/place-name";
import { useTitles } from "./PalaisStadeTitres";
import type { MonCoupDeCoeur } from "../../lib/data-source";

export function PalaisCoeurTuiles({ coeurs }: { coeurs: MonCoupDeCoeur[] | null }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const now = monthKeyOf(new Date().toISOString());
  const current = (coeurs ?? []).find((c) => c.is_current_month) ?? null;
  const last = (coeurs ?? []).filter((c) => !c.is_current_month).sort((a, b) => b.month_key.localeCompare(a.month_key))[0] ?? null;
  const tile = (key: string, testID: string, onPress: () => void, top: ReactNode, q: string, a: ReactNode, invite: boolean, label: string) =>
    <MotionPressable key={key} testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => ({ flex: 1, minHeight: 112, alignItems: "center", justifyContent: "center", gap: spacing.xs, padding: spacing.md,
        borderRadius: radius.lg, borderWidth: invite ? 1.5 : 1, borderStyle: invite ? "dashed" : "solid", borderColor: invite ? colors.brand.deep : colors.border.subtle,
        backgroundColor: pressed ? colors.surface.subtle : invite ? colors.surface.raised : colors.surface.subtle })}>
      {top}
      <Text style={{ ...preset.small, color: colors.text.secondary }}>{q}</Text>
      {a}
    </MotionPressable>;
  const answer = (text: string, heart: boolean) => <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
    <Text numberOfLines={1} style={{ ...preset.body, flexShrink: 1, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{text}</Text>
    {heart ? <Ico name="heart" size={16} filled color={colors.state.danger} /> : null}
  </View>;
  const photo = (uri: string | null) => uri ? <Image source={{ uri }} accessible={false} style={{ width: 48, height: 48, borderRadius: radius.md }} />
    : <Ico name="heart" size={24} filled color={colors.state.danger} />;
  const nowName = monthName(now, t, true);
  return <View testID="palais-coeur-tuiles" style={{ gap: spacing.sm }}>
    <BlockTitle title={t("betaProgression.palais.coeur_title")} />
    <View style={{ flexDirection: "row", gap: spacing.sm }}>
      {current
        ? tile("now", "palais-coeur-now", () => router.push("/palais/envies" as never), photo(current.cover_photo_url), nowName, answer(current.place_name, true), false,
          `${nowName}, ${current.place_name}`)
        : tile("now", "palais-coeur-now", () => router.push("/palais/envies" as never), <Ico name="heart" size={24} color={colors.state.danger} />, nowName,
          answer(t("betaProgression.envies.to_give"), false), true, `${nowName}, ${t("betaProgression.envies.to_give")}`)}
      {last ? tile("last", "palais-coeur-last", () => router.push({ pathname: "/palais/mois", params: { mois: last.month_key } } as never),
        photo(last.cover_photo_url), monthName(last.month_key, t, true), answer(last.place_name, true), false, `${monthName(last.month_key, t, true)}, ${last.place_name}`) : null}
    </View>
  </View>;
}

export function PalaisRaccourcis() {
  const { t } = useTranslation();
  const router = useRouter();
  const { spawter, places, fullById, verified, titles } = useTitles();
  const { entries } = useTopAndDuels(spawter?.id);
  const commune = homeCommune(spawter?.neighborhood, places, verified);
  const summary = useMemo(() => (commune ? communeSummary({ commune, places, verified }) : null), [commune, places, verified]);
  const first = entries.find((e) => fullById.has(e.place_id));
  const earned = titles.filter((x) => x.earned).length;
  return <View testID="palais-raccourcis">
    <TileRow>
      <Tile testID="palais-tuile-top" icon="crown" label={t("betaProgression.palais.top")} onPress={() => router.push("/palais/top" as never)}
        invite={!first} value={first ? t("betaProgression.palais.top_val", { name: placeDisplayName(fullById.get(first.place_id)!) }) : t("betaProgression.palais.top_empty")} />
      <Tile testID="palais-tuile-commune" icon="map" label={t("betaProgression.palais.commune")} onPress={() => router.push("/palais/commune" as never)}
        invite={!summary} value={summary ? t("betaProgression.commune.big_a", { commune: summary.commune, count: summary.mine.length, total: summary.total })
          : t("betaProgression.palais.commune_empty")} />
      <Tile testID="palais-tuile-titres" icon="ribbon" label={t("betaProgression.palais.titres")} onPress={() => router.push("/palais/stade" as never)}
        value={t("betaProgression.palais.titres_val", { count: earned })} />
    </TileRow>
  </View>;
}
