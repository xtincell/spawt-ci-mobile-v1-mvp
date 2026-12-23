// Les choix du Chat (bêta 2, drapeau `beta-social`), maquettes `bande-choix-du-chat` et `-2`.
//
// L'éditorial parle avec la voix du Chat, signé et daté, puis les carnets réellement publiés
// (`explore_collections`, comme l'écran Explore de la 63), avec leurs lieux ; un carnet mène à sa page
// de la 63 (`/explore/[slug]`). Personne ne paie pour y entrer. Les Guides : aucun n'est validé par
// l'équipe aujourd'hui, l'écran invite donc à le devenir, avec ce que demande le stade.

import { MotionPressable } from "../../src/motion";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../src/theme/ThemeProvider";
import { Ico } from "../../src/components/primitives/Ico";
import { CatMarkBadge } from "../../src/components/brand/CatMark";
import { BandeGate, BandeLoading, BandePage } from "../../src/components/bande/BandeGate";
import { BandeH2, BandePicto, BandeTile, BandeTop, PlaceThumb, PressVeil, useDateWords } from "../../src/components/bande/BandeParts";
import { listCarnets, type BandeCarnet } from "../../src/lib/bande-social-data";
import { carnetPhrase, formatBandeDate } from "../../src/lib/bande-social";
import { STADE_FIRST_SPOT } from "../../src/lib/palais-clair";
import { useFlag } from "../../src/store/feature-flags";

export default function ChoixDuChatScreen() {
  return <BandeGate><ChoixDuChat /></BandeGate>;
}

function ChoixDuChat() {
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const words = useDateWords();
  const exploreEnabled = useFlag("mode-explore");
  const [carnets, setCarnets] = useState<BandeCarnet[] | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!exploreEnabled) { setCarnets([]); return undefined; }
    let alive = true;
    setFailed(false);
    listCarnets()
      .then((read) => { if (alive) setCarnets(read); })
      .catch(() => { if (alive) { setFailed(true); setCarnets([]); } });
    return () => { alive = false; };
  }, [exploreEnabled, retry]);

  const latest = (carnets ?? []).map((c) => c.published_at).filter((d): d is string => Boolean(d)).sort().at(-1);
  const signed = latest ? (() => {
    const d = new Date(latest);
    return t("betaSocial.chat.signature_dated", { month: t(`betaSocial.month_long.${d.getUTCMonth()}`), year: d.getUTCFullYear() });
  })() : t("betaSocial.chat.signature");

  return (
    <BandePage testID="bande-choix-du-chat">
      <BandeTop title={t("betaSocial.chat.title")} />
      {carnets === undefined ? <BandeLoading /> : <>
        {carnets.length ? (
          <View style={{ marginHorizontal: spacing.base, marginTop: spacing.base, padding: spacing.base, gap: spacing.md, borderRadius: radius.lg, backgroundColor: colors.brand.deep }}>
            <Text style={{ ...preset.body, fontSize: 16, lineHeight: 21, fontStyle: "italic", color: colors.text.inverse }}>
              {t("betaSocial.quote", { text: t("betaSocial.chat.word", { count: carnets.length }) })}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
              <CatMarkBadge pose="recommande" size={28} />
              <Text style={{ ...preset.small, color: colors.text.inverse }}>{signed}</Text>
            </View>
          </View>
        ) : (
          <Text style={{ ...preset.body, color: colors.text.secondary, margin: spacing.base }}>
            {t(failed ? "betaSocial.read_failed" : "editorial.collections_empty")}
          </Text>
        )}
        {failed ? (
          <MotionPressable accessibilityRole="button" onPress={() => setRetry((n) => n + 1)} style={{ minHeight: 44, justifyContent: "center", marginHorizontal: spacing.base }}>
            <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{t("betaSocial.retry")}</Text>
          </MotionPressable>
        ) : null}

        <View style={{ gap: spacing.md, marginHorizontal: spacing.base, marginTop: spacing.md }}>
          {carnets.map((c) => {
            const title = t(c.title_key);
            const phrase = carnetPhrase(c.subtitle_key ? t(c.subtitle_key) : "");
            const date = c.published_at ? formatBandeDate(c.published_at, words, true) : "";
            return (
              <MotionPressable key={c.id} testID={`bande-carnet-${c.slug}`} accessibilityRole="button"
                accessibilityLabel={t("explore.collection_open_aria", { title })}
                onPress={() => router.push({ pathname: "/explore/[slug]", params: { slug: c.slug } })}
                style={{ gap: spacing.sm, paddingVertical: spacing.md, paddingHorizontal: spacing.base, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.paper }}>
                {({ pressed }) => <>
                  <Text style={{ fontFamily: "KlinsmanTypefaceBold", fontSize: 16, lineHeight: 20, color: colors.text.primary }}>{title}</Text>
                  {phrase ? <Text style={{ ...preset.small, color: colors.text.secondary }}>{phrase}</Text> : null}
                  {c.places.length ? (
                    <View style={{ flexDirection: "row", gap: spacing.sm }}>
                      {c.places.slice(0, 3).map((p) => (
                        <View key={p.place_id} style={{ flex: 1, alignItems: "center", gap: spacing.xs, maxWidth: "33%" }}>
                          <PlaceThumb uri={p.cover_photo_url} size={48} />
                          <Text numberOfLines={2} style={{ ...preset.small, textAlign: "center", color: colors.text.primary }}>{p.name}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                    <Text style={{ ...preset.small, color: colors.text.secondary }}>
                      {[t("betaSocial.chat.places", { count: c.places.length }), date].filter(Boolean).join(" · ")}
                    </Text>
                    <Ico name="chevron-right" size={20} color={colors.brand.deep} />
                  </View>
                  <PressVeil pressed={pressed} radius={radius.lg} />
                </>}
              </MotionPressable>
            );
          })}
        </View>
      </>}

      <BandeH2>{t("betaSocial.chat.guides")}</BandeH2>
      <View style={{ marginHorizontal: spacing.base, gap: spacing.md }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.base }}>
          <BandePicto icon={{ ico: "ribbon" }} label={t("betaSocial.chat.guide_places", { count: STADE_FIRST_SPOT.guide })} />
          <BandePicto icon={{ ico: "user" }} label={t("betaSocial.chat.guide_portrait")} />
          <BandePicto icon={{ ico: "doc" }} label={t("betaSocial.chat.guide_interests")} />
        </View>
        <View style={{ flexDirection: "row" }}>
          <BandeTile testID="bande-guide-tile" icon={{ ico: "ribbon" }} label={t("betaSocial.chat.become_guide")} invite
            accessibilityLabel={t("betaSocial.chat.become_guide_aria")} onPress={() => router.push("/(tabs)/profile")} />
        </View>
      </View>
    </BandePage>
  );
}
