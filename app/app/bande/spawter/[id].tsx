// La page d'un Spawter (bêta 2, drapeau `beta-social`), maquette `bande-spawter` ; elle n'existe pas
// dans la 63.
//
// Son visage, son stade, son quartier ; ses spawts publics (ses avis réels, `is_seed = false`) et ses
// coups de cœur. Ses envies restent privées (elles ne se montrent qu'en Crew). Ses passages sans avis
// aussi : la base ne les publie pas (qui, où, quand).
// « D'accord avec toi sur N axes sur 5 » : visible par toi seul, calculé par le serveur sur les deux
// Palais (migration 0106, `spawter_palais_accord`), seulement si les deux sont assez nets (0,3, le seuil
// du %). Sans la migration, ou sous le seuil, la ligne se cache.

import { MotionPressable } from "../../../src/motion";
import { useEffect, useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../../src/theme/ThemeProvider";
import { Ico, type IconName } from "../../../src/components/primitives/Ico";
import { SpawterAvatar } from "../../../src/components/SpawterAvatar";
import { BandeGate, BandeLoading, BandePage } from "../../../src/components/bande/BandeGate";
import { BandeH2, BandeTop, PlaceThumb, PressVeil, useDateWords } from "../../../src/components/bande/BandeParts";
import { stadeLabel } from "../../../src/components/bande/BandeFilCard";
import { getPalaisAccord, getSpawterPage, type SpawterPageData } from "../../../src/lib/bande-social-data";
import { formatBandeDate, formatNote, type AccordAxis } from "../../../src/lib/bande-social";
import { SCORE_CONFIDENCE } from "../../../src/lib/palais-clair";
import { PALAIS_AXIS_LABELS } from "../../../src/types/palais";
import { useSpawterStore } from "../../../src/store/spawter-store";

export default function BandeSpawterScreen() {
  return <BandeGate><BandeSpawter /></BandeGate>;
}

function BandeSpawter() {
  const { id: raw } = useLocalSearchParams<{ id?: string | string[] }>();
  const id = (Array.isArray(raw) ? raw[0] : raw) ?? "";
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const words = useDateWords();
  const me = useSpawterStore((s) => s.spawter?.id ?? null);
  const myConfidence = useSpawterStore((s) => s.palais?.confidence_score ?? 0);
  const [page, setPage] = useState<SpawterPageData | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [accord, setAccord] = useState<AccordAxis[] | null>(null);
  const self = Boolean(me && id === me);

  useEffect(() => {
    let alive = true;
    setPage(undefined);
    setFailed(false);
    getSpawterPage(id)
      .then((read) => { if (alive) setPage(read); })
      .catch(() => { if (alive) { setFailed(true); setPage(null); } });
    return () => { alive = false; };
  }, [id]);

  useEffect(() => {
    // Ton Palais sous le seuil : pas de comparaison, rien à demander au serveur.
    if (self || !me || myConfidence < SCORE_CONFIDENCE) { setAccord(null); return undefined; }
    let alive = true;
    void getPalaisAccord(id).then((read) => { if (alive) setAccord(read); });
    return () => { alive = false; };
  }, [id, me, self, myConfidence]);

  if (page === undefined) return <BandePage><BandeTop title="" /><BandeLoading /></BandePage>;
  if (!page) {
    return (
      <BandePage testID="bande-spawter-missing">
        <BandeTop title="" />
        <Text style={{ ...preset.body, color: colors.text.secondary, margin: spacing.base }}>{t(failed ? "betaSocial.read_failed" : "betaSocial.spawter.missing")}</Text>
      </BandePage>
    );
  }

  const stade = stadeLabel(t, page.stade);
  const fact = (icon: IconName, n: number, label: string, first: boolean) => (
    <View key={label} style={{ flex: 1, alignItems: "center", gap: spacing.xs, paddingVertical: spacing.md, borderLeftWidth: first ? 0 : 1, borderLeftColor: colors.border.hairline }}>
      <Ico name={icon} size={24} color={colors.brand.deep} />
      <Text style={{ fontFamily: "Gotham-Bold", fontSize: 20, lineHeight: 25, color: colors.text.primary }}>{n}</Text>
      <Text style={{ ...preset.small, color: colors.text.secondary }}>{label}</Text>
    </View>
  );
  const row = (key: string, uri: string | null, name: string, line: ReactNode, onPress: () => void, first: boolean) => (
    <MotionPressable scaleTo={0.988} key={key} testID={`bande-spawter-row-${key}`} accessibilityRole="button" accessibilityLabel={name} onPress={onPress}
      style={{ minHeight: 64, flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderTopWidth: first ? 0 : 1, borderTopColor: colors.border.hairline }}>
      {({ pressed }) => <>
        <PlaceThumb uri={uri} size={48} />
        <View style={{ flex: 1 }}>
          <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{name}</Text>
          {line}
        </View>
        <Ico name="chevron-right" size={20} color={colors.brand.deep} />
        <PressVeil pressed={pressed} />
      </>}
    </MotionPressable>
  );
  const list = { marginHorizontal: spacing.base, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.paper, overflow: "hidden" as const };
  const monthOf = (key: string | null, iso: string) => {
    const m = /^(\d{4})-(\d{2})$/.exec(key ?? "");
    const year = m ? Number(m[1]) : new Date(iso).getUTCFullYear();
    const month = m ? Number(m[2]) - 1 : new Date(iso).getUTCMonth();
    return `${t(`betaSocial.month_long.${month}`)} ${year}`;
  };

  return (
    <BandePage testID="bande-spawter">
      <BandeTop title={page.display_name} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.base, marginHorizontal: spacing.base, marginTop: spacing.base }}>
        <SpawterAvatar url={page.avatar_url} size={72} />
        <View style={{ alignItems: "flex-start", gap: spacing.sm }}>
          {stade ? (
            <View style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.full, backgroundColor: colors.brand.deep }}>
              <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.inverse }}>{stade}</Text>
            </View>
          ) : null}
          {page.neighborhood ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
              <Ico name="pin" size={16} color={colors.text.secondary} />
              <Text style={{ ...preset.body, color: colors.text.secondary }}>{page.neighborhood}</Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={{ flexDirection: "row", marginHorizontal: spacing.base, marginTop: spacing.base, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.paper }}>
        {fact("paw", page.reviews.length, t("betaSocial.spawter.spawts", { count: page.reviews.length }), true)}
        {fact("heart", page.coups.length, t("betaSocial.spawter.coups", { count: page.coups.length }), false)}
      </View>

      {accord ? (
        <View testID="bande-accord" accessible accessibilityLabel={t("betaSocial.spawter.accord_aria", { count: accord.length })}
          style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, marginHorizontal: spacing.base, marginTop: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border.hairline }}>
          <Ico name="lock" size={16} color={colors.brand.deep} />
          <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.xs }}>
            <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color: colors.brand.deep, width: "100%" }}>{t("betaSocial.spawter.accord", { count: accord.length })}</Text>
            {accord.map((a) => {
              const labels = PALAIS_AXIS_LABELS[a.axis];
              return (
                <View key={a.axis} style={{ paddingHorizontal: spacing.sm, borderRadius: radius.full, backgroundColor: colors.surface.subtle }}>
                  <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{t(`betaSocial.pole.${a.axis}.${a.pole}`, { defaultValue: a.pole === "pos" ? labels.positivePole : labels.negativePole })}</Text>
                </View>
              );
            })}
          </View>
          <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("betaSocial.spawter.only_you")}</Text>
        </View>
      ) : null}

      {page.reviews.length ? <>
        <BandeH2>{t("betaSocial.spawter.his_spawts")}</BandeH2>
        <View style={list}>
          {page.reviews.map((r, i) => {
            const note = formatNote(r.note);
            return row(r.id, r.place.cover_photo_url, r.place.name,
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
                {note ? <><Ico name="star" size={16} color={colors.text.score} filled /><Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{note}</Text></> : null}
                <Text style={{ ...preset.small, color: colors.text.secondary }}>{t(note ? "betaSocial.spawter.review_of_dot" : "betaSocial.spawter.review_of", { date: formatBandeDate(r.created_at, words) })}</Text>
              </View>,
              () => router.push({ pathname: "/bande/avis/[id]", params: { id: r.id } }), i === 0);
          })}
        </View>
      </> : null}

      {page.coups.length ? <>
        <BandeH2>{t("betaSocial.spawter.his_coups")}</BandeH2>
        <View style={list}>
          {page.coups.map((c, i) => row(c.id, c.place.cover_photo_url, c.place.name,
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
              <Ico name="heart" size={16} color={colors.state.danger} filled />
              <Text style={{ ...preset.small, color: colors.text.secondary }}>{(() => { const month = monthOf(c.month_key, c.created_at); return t(/^[aeiouyéèêh]/i.test(month) ? "betaSocial.spawter.coup_of_vowel" : "betaSocial.spawter.coup_of", { month }); })()}</Text>
            </View>,
            () => router.push(`/place/${c.place_id}`), i === 0))}
        </View>
      </> : null}
    </BandePage>
  );
}
