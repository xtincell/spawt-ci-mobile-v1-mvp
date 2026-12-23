// « Ta commune » (bêta 2, `beta-progression`) : « Marcory · 2 sur 38 », à toi seul, sans rang ni
// gain. Tes spawts ici, les lieux qui attendent leur premier avis (une invitation), tes autres
// communes et celles qui t'attendent. Maquette : `palais-commune`, `palais-commune-2`.

import { MotionPressable } from "../../motion";
import { useMemo } from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "../primitives/Ico";
import { Bar, BlockTitle, Invite, PlaceLine, ProgressionScreen, QR, Tile, TileRow } from "./ProgressionUi";
import { shortDate, useProgressionBase } from "../../lib/use-progression";
import { communeSummary, homeCommune } from "../../lib/progression-palais";
import { placeDisplayName } from "../../lib/place-name";
import { PlaceButton } from "../place/PlaceOverview";

/** Liste finie : trois lieux qui attendent, la carte montre le reste. */
const WAITING_SHOWN = 3;

export function PalaisCommuneScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const { spawter, places, fullById, verified } = useProgressionBase();
  const commune = homeCommune(spawter?.neighborhood, places, verified);
  const summary = useMemo(() => (commune ? communeSummary({ commune, places, verified }) : null), [commune, places, verified]);
  const open = (id: string) => router.push({ pathname: "/place/[id]", params: { id, ref: "direct" } } as never);
  const name = (id: string) => { const p = fullById.get(id); return p ? placeDisplayName(p) : ""; };
  const genre = (id: string) => { const c = fullById.get(id)?.cuisine?.find((x) => x !== "autre"); return c ? t(`cuisine.${c}`) : ""; };

  if (!commune || !summary) {
    return <ProgressionScreen testID="palais-commune" title={t("betaProgression.commune.title")}>
      <Invite testID="palais-commune-sans" text={t("betaProgression.commune.no_commune")} onPress={() => router.push("/(tabs)/carte" as never)} />
    </ProgressionScreen>;
  }
  const big = t("betaProgression.commune.big_a", { commune, count: summary.mine.length, total: summary.total });
  return <ProgressionScreen testID="palais-commune" title={t("betaProgression.commune.title")}>
    <View style={{ gap: spacing.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        <Ico name="map" size={24} color={colors.brand.deep} />
        <View testID="palais-commune-chiffre"><QR q={t("betaProgression.commune.big_q")} a={big} big /></View>
      </View>
      <Bar current={summary.mine.length} total={Math.max(1, summary.total)} label={big} />
      <TileRow>
        <Tile icon="check" label={t("betaProgression.commune.tile_verifie")} />
        <Tile icon="users" label={t("betaProgression.commune.tile_sans_rang")} />
        <Tile icon="bill" label={t("betaProgression.commune.tile_sans_gain")} />
      </TileRow>
    </View>

    <View style={{ gap: spacing.xs }}>
      <BlockTitle title={t("betaProgression.commune.mine_title")} />
      {summary.mine.length ? summary.mine.map((v) => <PlaceLine key={v.place_id} testID="palais-commune-mien" uri={fullById.get(v.place_id)?.cover_photo_url}
        title={name(v.place_id)} onPress={() => open(v.place_id)}
        lines={[t("betaProgression.commune.mine_line", { date: shortDate(v.first_at, t), area: fullById.get(v.place_id)?.location?.neighborhood ?? "" })]} />)
        : <Invite text={t("betaProgression.commune.mine_empty")} />}
    </View>

    {summary.waitingCount ? <View style={{ gap: spacing.xs }}>
      <BlockTitle title={t("betaProgression.commune.waiting_title")} meta={t("betaProgression.commune.waiting_meta", { count: summary.waitingCount, total: summary.total })} />
      {summary.waiting.slice(0, WAITING_SHOWN).map((p) => <PlaceLine key={p.id} testID="palais-commune-attend" uri={p.cover_photo_url} title={name(p.id)}
        onPress={() => open(p.id)} lines={[
          <Text key="i" style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.score }}>{t("betaProgression.commune.give_first")}</Text>,
          [genre(p.id), p.neighborhood].filter(Boolean).join(" · "),
        ]} />)}
      <PlaceButton testID="palais-commune-carte" label={t("betaProgression.commune.see_map")} onPress={() => router.push({pathname:"/(tabs)/carte",params:{commune}} as never)} />
    </View> : null}

    {summary.others.length || summary.untouched.length ? <View style={{ gap: spacing.md }}>
      <BlockTitle title={t("betaProgression.commune.others_title")} />
      {summary.others.map((o) => {
        const line = t("betaProgression.commune.big_a", { commune: o.commune, count: o.spawted, total: o.total });
        return <View key={o.commune} testID="palais-commune-autre" style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            <Ico name="map" size={24} color={colors.brand.deep} />
            <QR q={t("betaProgression.commune.big_q")} a={line} />
          </View>
          <Bar current={o.spawted} total={Math.max(1, o.total)} label={line} />
        </View>;
      })}
      {summary.untouched.length ? <View style={{ gap: spacing.sm }}>
        <Text style={{ ...preset.body, fontSize: 16, lineHeight: 20, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{t("betaProgression.commune.untouched_title")}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
          {summary.untouched.map((u) => <MotionPressable key={u.commune} testID="palais-commune-chip" accessibilityRole="button"
            accessibilityLabel={t("betaProgression.commune.chip", { commune: u.commune, total: u.total })} onPress={() => router.push({pathname:"/(tabs)/carte",params:{commune:u.commune}} as never)}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: spacing.xs, minHeight: 44, paddingHorizontal: spacing.md,
              borderRadius: radius.full, borderWidth: 1, borderColor: colors.border.subtle, backgroundColor: pressed ? colors.surface.subtle : colors.surface.raised })}>
            <Ico name="pin" size={16} color={colors.brand.deep} />
            <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{t("betaProgression.commune.chip", { commune: u.commune, total: u.total })}</Text>
          </MotionPressable>)}
        </View>
      </View> : null}
    </View> : null}

    <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("betaProgression.commune.source")}</Text>
  </ProgressionScreen>;
}
