// L'avis complet (bêta 2, drapeau `beta-social`), maquette `bande-avis`.
//
// Le lieu en tête (→ sa fiche), puis l'avis : l'auteur (→ sa page), sa note, la date et le statut
// du passage en pictos, la triple note, les mots entiers, les photos, les étiquettes, une seule
// réaction (« Utile ») et « Signaler » (la feuille de la 63). Seuls les avis réels sont lus
// (`is_seed = false`). Le statut du passage et « Utile » attendent la migration 0106 : sans elle, ils
// se cachent, le reste de l'avis s'affiche.

import { useEffect, useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../../src/theme/ThemeProvider";
import { Ico } from "../../../src/components/primitives/Ico";
import { SpawterAvatar } from "../../../src/components/SpawterAvatar";
import { ReportReviewSheet } from "../../../src/components/ReportReviewSheet";
import { BandeGate, BandeLoading, BandePage } from "../../../src/components/bande/BandeGate";
import { BandeIco } from "../../../src/components/bande/BandeIco";
import { BandeNote, BandePicto, BandeTop, PlaceThumb, PressVeil, useDateWords } from "../../../src/components/bande/BandeParts";
import { stadeLabel } from "../../../src/components/bande/BandeFilCard";
import { useUseful } from "../../../src/components/bande/useBandeGestures";
import { getBandeReview, getReviewPassages, type BandeReview } from "../../../src/lib/bande-social-data";
import { formatBandeDate, formatNote, tripleNote } from "../../../src/lib/bande-social";
import { useSpawterStore } from "../../../src/store/spawter-store";

export default function BandeAvisScreen() {
  return <BandeGate><BandeAvis /></BandeGate>;
}

function BandeAvis() {
  const { id: raw } = useLocalSearchParams<{ id?: string | string[] }>();
  const id = (Array.isArray(raw) ? raw[0] : raw) ?? "";
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const words = useDateWords();
  const me = useSpawterStore((s) => s.spawter?.id ?? null);
  const [review, setReview] = useState<BandeReview | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [verified, setVerified] = useState<boolean | null>(null);
  const [reporting, setReporting] = useState(false);
  const useful = useUseful(id ? [id] : []);

  useEffect(() => {
    let alive = true;
    setReview(undefined);
    setFailed(false);
    getBandeReview(id)
      .then((read) => { if (alive) setReview(read); })
      .catch(() => { if (alive) { setFailed(true); setReview(null); } });
    void getReviewPassages([id]).then((map) => { if (alive) setVerified(map?.has(id) ? map.get(id)! : null); });
    return () => { alive = false; };
  }, [id]);

  if (review === undefined) return <BandePage><BandeTop title={t("betaSocial.avis.title_generic")} /><BandeLoading /></BandePage>;
  if (!review) {
    return (
      <BandePage testID="bande-avis-missing">
        <BandeTop title={t("betaSocial.avis.title_generic")} />
        <Text style={{ ...preset.body, color: colors.text.secondary, margin: spacing.base }}>
          {t(failed ? "betaSocial.read_failed" : "betaSocial.avis.missing")}
        </Text>
      </BandePage>
    );
  }

  const own = Boolean(me && review.spawter_id === me);
  const note = formatNote(review.note);
  const triple = tripleNote(review);
  const stade = stadeLabel(t, review.stade);
  const cuisine = review.place.cuisine.filter((c) => c !== "autre").map((c) => t(`cuisine.${c}`, { defaultValue: c.replace(/_/g, " ") }));
  const placeLine = [...cuisine, review.place.neighborhood].filter(Boolean).join(" · ");
  const pill = (label: string, value: number) => (
    <View key={label} style={{ minWidth: 64, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.paper }}>
      <Text style={{ ...preset.small, color: colors.text.secondary }}>{label}</Text>
      <Text style={{ fontFamily: "Gotham-Bold", fontSize: 16, lineHeight: 20, color: colors.text.primary }}>{t("betaSocial.avis.out_of_5", { n: value })}</Text>
    </View>
  );

  return (
    <BandePage testID="bande-avis">
      <BandeTop title={t("betaSocial.avis.title", { name: review.display_name })} />
      <Pressable
        testID="bande-avis-place"
        accessibilityRole="button"
        accessibilityLabel={t("betaSocial.fil.fiche_aria", { place: review.place.name })}
        onPress={() => router.push(`/place/${review.place_id}`)}
        style={{ marginHorizontal: spacing.base, marginTop: spacing.base, flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.sm, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.paper }}
      >
        {({ pressed }) => <>
          <PlaceThumb uri={review.place.cover_photo_url} size={48} />
          <View style={{ flex: 1 }}>
            <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{review.place.name}</Text>
            {placeLine ? <Text style={{ ...preset.small, color: colors.text.secondary }}>{placeLine}</Text> : null}
          </View>
          <Ico name="chevron-right" size={20} color={colors.brand.deep} />
          <PressVeil pressed={pressed} radius={radius.lg} />
        </>}
      </Pressable>

      <View style={{ marginHorizontal: spacing.base, marginTop: spacing.md, paddingHorizontal: spacing.md, paddingTop: spacing.xs, gap: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.hairline }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <Pressable
            testID="bande-avis-who"
            accessibilityRole="button"
            accessibilityLabel={t("betaSocial.fil.who_aria", { name: review.display_name, stade: stade || t("betaSocial.fil.spawter") })}
            onPress={() => router.push({ pathname: "/bande/spawter/[id]", params: { id: review.spawter_id } })}
            style={{ flex: 1, minHeight: 48, flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.md }}
          >
            {({ pressed }) => <>
              <SpawterAvatar url={review.avatar_url} size={44} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: "Gotham-Bold", fontSize: 16, lineHeight: 20, color: colors.text.score }}>{review.display_name}</Text>
                {stade ? <Text style={{ ...preset.small, color: colors.text.secondary }}>{stade}</Text> : null}
              </View>
              <PressVeil pressed={pressed} radius={radius.md} />
            </>}
          </Pressable>
          {note ? <BandeNote big value={note} label={t("betaSocial.fil.note_aria", { note })} /> : null}
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.base }}>
          <BandePicto icon={{ bande: "agenda" }} label={formatBandeDate(review.created_at, words, true)} />
          {verified === null ? null : (
            <BandePicto testID="bande-avis-passage" icon={verified ? { ico: "check" } : { ico: "paw" }}
              label={t(verified ? "betaSocial.avis.visit_verified" : "betaSocial.avis.visit_declared")} />
          )}
        </View>

        {triple ? (
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            {pill(t("betaSocial.cuisine"), triple[0])}
            {pill(t("betaSocial.cadre"), triple[1])}
            {pill(t("betaSocial.service"), triple[2])}
          </View>
        ) : null}

        {review.texte ? <Text style={{ ...preset.body, color: colors.text.primary }}>{t("betaSocial.quote", { text: review.texte.trim() })}</Text> : null}

        {review.photos.length ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            {review.photos.slice(0, 3).map((uri) => (
              <Image key={uri} accessibilityLabel={t("betaSocial.avis.photo_aria", { name: review.display_name, place: review.place.name })}
                source={{ uri }} resizeMode="cover" style={{ width: 96, height: 96, borderRadius: radius.md, backgroundColor: colors.surface.subtle }} />
            ))}
          </View>
        ) : null}

        {review.tags.length ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            {review.tags.map((tag) => (
              <View key={tag} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.full, backgroundColor: colors.surface.subtle }}>
                <Text style={{ ...preset.small, fontFamily: "Gotham-Medium", color: colors.text.primary }}>{t(`review.tags.${tag}`, { defaultValue: tag })}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {!own ? (
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border.hairline }}>
            {useful.available ? (
              <Pressable
                testID="bande-avis-useful"
                accessibilityRole="button"
                accessibilityLabel={t("betaSocial.useful_aria", { name: review.display_name })}
                accessibilityState={{ selected: useful.isOn(review.id) }}
                onPress={() => useful.toggle(review.id, review.display_name)}
                style={({ pressed }) => ({
                  minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.base,
                  borderRadius: radius.full, borderWidth: 1,
                  borderColor: useful.isOn(review.id) ? colors.brand.accent : colors.border.hairline,
                  backgroundColor: useful.isOn(review.id) ? colors.surface.subtle : colors.surface.raised,
                  transform: [{ scale: pressed ? 0.98 : 1 }],
                })}
              >
                <BandeIco name="ampoule" size={20} color={useful.isOn(review.id) ? colors.brand.accent : colors.brand.deep} filled={useful.isOn(review.id)} />
                <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{t("betaSocial.useful")}</Text>
              </Pressable>
            ) : <View />}
            {me ? (
              <Pressable testID="bande-avis-report" accessibilityRole="button" onPress={() => setReporting(true)}
                style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.sm }}>
                <Text style={{ ...preset.body, fontFamily: "Gotham-Medium", color: colors.text.secondary }}>{t("betaSocial.avis.report")}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : <View style={{ height: spacing.sm }} />}
      </View>
      <ReportReviewSheet visible={reporting} review_id={review.id} onClose={() => setReporting(false)} />
    </BandePage>
  );
}
