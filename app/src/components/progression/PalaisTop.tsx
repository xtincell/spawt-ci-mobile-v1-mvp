// « Ton top » (bêta 2, `beta-progression`) : rangé par tes duels, jamais par une note. Chaque lieu
// dit quand tu l'as spawté, et devant ou derrière qui son dernier duel l'a mis. Puis tes duels en
// image : le lieu choisi porte la sélection (liseré or). Maquette : `palais-top`.

import { MotionView } from "../../motion";
import { useMemo } from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "../primitives/Ico";
import { BlockTitle, Invite, PlaceLine, ProgressionScreen, QR, Tile, TileRow, Vignette } from "./ProgressionUi";
import { shortDate, useProgressionBase, useTopAndDuels } from "../../lib/use-progression";
import { topNotes } from "../../lib/palais-duel";
import { placeDisplayName } from "../../lib/place-name";
import { mokaSays } from "../../lib/moka-says";

/** Les duels montrés : les plus récents, liste finie. */
const DUELS_SHOWN = 10;

export function PalaisTopScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const { spawter, spawts, fullById } = useProgressionBase();
  const { entries, duels, loaded } = useTopAndDuels(spawter?.id);
  const notes = useMemo(() => topNotes(entries, duels), [entries, duels]);
  const name = (id: string) => { const p = fullById.get(id); return p ? placeDisplayName(p) : ""; };
  const lastVisit = (id: string) => spawts.filter((s) => s.place_id === id && !s.is_seed && !s.is_cancelled)
    .sort((a, b) => b.arrived_at.localeCompare(a.arrived_at))[0]?.arrived_at ?? null;
  const open = (id: string) => router.push({ pathname: "/place/[id]", params: { id, ref: "direct" } } as never);
  const shown = entries.filter((e) => fullById.has(e.place_id));
  const recent = [...duels].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, DUELS_SHOWN);

  return <ProgressionScreen testID="palais-top" title={t("betaProgression.top.title")} lead={t("betaProgression.top.lead")}>
    {shown.length ? <MotionView preset="rise" testID="palais-top-list" style={{ borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.hairline,
      backgroundColor: colors.surface.paper, paddingHorizontal: spacing.md }}>
      {shown.map((e, i) => {
        const note = notes[e.place_id];
        const visited = lastVisit(e.place_id);
        return <View key={e.place_id} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: colors.border.hairline }}>
          <PlaceLine testID={`palais-top-${i + 1}`} uri={fullById.get(e.place_id)?.cover_photo_url} title={name(e.place_id)}
            onPress={() => open(e.place_id)}
            leading={<Text accessibilityLabel={t("betaProgression.top.rank_aria", { rank: i + 1, name: name(e.place_id) })}
              style={{ ...preset.h1, width: 32, textAlign: "center", color: colors.brand.deep }}>{i + 1}</Text>}
            lines={[
              ...(visited ? [<View key="v" style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
                <Ico name="paw" size={16} color={colors.brand.deep} />
                <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{t("betaProgression.top.spawted", { date: shortDate(visited, t) })}</Text>
              </View>] : []),
              ...(note && name(note.other) ? [t(`betaProgression.top.${note.kind}`, { name: name(note.other) })] : []),
            ]} />
        </View>;
      })}
    </MotionView> : loaded ? <Invite testID="palais-top-empty" text={t("betaProgression.top.empty")} /> : null}

    {recent.length ? <View style={{ gap: spacing.sm }}>
      <BlockTitle title={t("betaProgression.top.duels_title", { count: duels.length })} />
      {recent.map((d) => {
        const a = name(d.place_a), b = name(d.place_b);
        const ring = (id: string) => ({ borderRadius: radius.md + 2, borderWidth: 2, borderColor: d.winner === id ? colors.brand.primary : "transparent" });
        return <View key={d.id} testID="palais-top-duel" style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 64 }}>
          <View style={{ flexDirection: "row", gap: spacing.xs }}>
            <View style={ring(d.place_a)}><Vignette uri={fullById.get(d.place_a)?.cover_photo_url} size={48} /></View>
            <View style={ring(d.place_b)}><Vignette uri={fullById.get(d.place_b)?.cover_photo_url} size={48} /></View>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <QR q={t("betaProgression.top.duel_question", { a, b })} a={d.winner ? name(d.winner) : t("betaProgression.top.duel_tie")} />
            <Text style={{ ...preset.small, color: colors.text.secondary }}>
              {t("betaProgression.top.duel_meta", { date: shortDate(d.created_at, t), genre: t(`betaProgression.genre_label.${d.genre}`) })}</Text>
          </View>
        </View>;
      })}
    </View> : null}

    <TileRow>
      <Tile icon="fork" label={t("betaProgression.top.tile_genre")} />
      <Tile icon="arrow-right" label={t("betaProgression.top.tile_pass")} />
      <Tile icon="star" filled color={colors.text.score} label={t("betaProgression.top.tile_note")} />
    </TileRow>
    <TileRow>
      <Tile testID="top-journal" icon="paw" label={t("mes_spawts.title")} onPress={()=>router.push("/spawts")} />
      <Tile testID="top-moka" icon="spark" label={t("betaProgression.topTip")} onPress={()=>mokaSays(t("betaProgression.topHelp"),"salut")} />
    </TileRow>
  </ProgressionScreen>;
}
