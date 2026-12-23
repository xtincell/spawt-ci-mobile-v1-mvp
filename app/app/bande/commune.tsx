// Les voix de ta commune (bêta 2, drapeau `beta-social`), maquette `bande-commune`.
//
// Les Spawters dont les avis, sur un passage vérifié, ont été jugés utiles ce mois-ci dans la commune
// choisie : des visages, ni rang ni nombre (ordre alphabétique). Seule une réponse vide confirmée
// déclenche l'invitation. Une lecture indisponible permet de réessayer dans la même commune.

import { MotionModal, MotionPressable, MotionView } from "../../src/motion";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../src/theme/ThemeProvider";
import { Ico } from "../../src/components/primitives/Ico";
import { CatMark } from "../../src/components/brand/CatMark";
import { SpawterAvatar } from "../../src/components/SpawterAvatar";
import { DataLoadNotice } from "../../src/components/DataLoadNotice";
import { BandeGate, BandeLoading, BandePage } from "../../src/components/bande/BandeGate";
import { AnyIco, BandeTop, type AnyIcon } from "../../src/components/bande/BandeParts";
import { listCommuneVoices } from "../../src/lib/bande-social-data";
import { withReadTimeout } from "../../src/lib/data-read-error";
import { communeNeighborhoods, communeOf, monthWindow, orderVoices, type Voice } from "../../src/lib/bande-social";
import { getActiveCity } from "../../src/lib/city";
import { useSpawterStore } from "../../src/store/spawter-store";

export default function CommuneScreen() {
  return <BandeGate><Commune /></BandeGate>;
}

function Commune() {
  const { colors, spacing, radius, elevation, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const neighborhood = useSpawterStore((s) => s.spawter?.neighborhood ?? null);
  const communes = useMemo(() => getActiveCity().communes.filter((c) => c.code !== "autre"), []);
  const [code, setCode] = useState(() => communeOf(neighborhood, communes) ?? "cocody");
  const [choosing, setChoosing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ code: string; voices: Voice[] | null }>();
  const voices = result?.code === code ? result.voices : undefined;
  const commune = communes.find((c) => c.code === code) ?? communes[0];
  const name = commune ? t(`onboarding.commune.${commune.code}`, { defaultValue: commune.name }) : "";
  const win = useMemo(() => monthWindow(new Date()), []);
  const monthName = t(`betaSocial.month_long.${win.month}`);

  useEffect(() => {
    if (!commune) return undefined;
    let alive = true;
    setResult(undefined);
    void withReadTimeout("commune_voices", () =>
      listCommuneVoices(communeNeighborhoods(commune.code, commune.name), win.from, win.to))
      .then((read) => { if (alive) setResult({ code, voices: read ? orderVoices(read) : null }); })
      .catch(() => { if (alive) setResult({ code, voices: null }); });
    return () => { alive = false; };
  }, [commune, code, win, attempt]);

  const rule = (icon: AnyIcon, label: string) => (
    <View key={label} style={{ flex: 1, alignItems: "center", gap: spacing.xs, paddingVertical: spacing.md, paddingHorizontal: spacing.xs, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.raised }}>
      <AnyIco icon={icon} size={24} color={colors.brand.deep} />
      <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", textAlign: "center", color: colors.brand.deep }}>{label}</Text>
    </View>
  );

  return (
    <BandePage testID="bande-commune">
      <BandeTop title={t("betaSocial.commune.title")} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, marginHorizontal: spacing.base, marginTop: spacing.md }}>
        <MotionPressable testID="bande-commune-choose" accessibilityRole="button" accessibilityLabel={t("betaSocial.commune.choose_aria", { name })}
          onPress={() => setChoosing(true)}
          style={({ pressed }) => ({ minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingHorizontal: spacing.base, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border.strong, opacity: pressed ? 0.88 : 1 })}>
          <Ico name="pin" size={16} color={colors.text.primary} />
          <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{name}</Text>
          <Ico name="chevron-down" size={16} color={colors.text.primary} />
        </MotionPressable>
        <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("betaSocial.commune.month", { month: monthName.charAt(0).toUpperCase() + monthName.slice(1), year: win.year })}</Text>
      </View>
      <Text style={{ ...preset.body, color: colors.text.secondary, marginHorizontal: spacing.base, marginTop: spacing.md }}>{t("betaSocial.commune.chapo")}</Text>

      {voices === undefined ? <BandeLoading /> : voices === null ? (
        <DataLoadNotice loading={false} failed onRetry={() => setAttempt((n) => n + 1)} />
      ) : voices.length ? (
        <MotionView preset="fade" replayKey={code} testID="bande-voices" style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.base, marginHorizontal: spacing.base, marginTop: spacing.base }}>
          {voices.map((v) => (
            <Pressable key={v.spawter_id} testID={`bande-voice-${v.spawter_id}`} accessibilityRole="button" accessibilityLabel={t("betaSocial.commune.voice_aria", { name: v.display_name })}
              onPress={() => router.push({ pathname: "/bande/spawter/[id]", params: { id: v.spawter_id } })}
              style={({ pressed }) => ({ width: 72, alignItems: "center", gap: spacing.xs, opacity: pressed ? 0.88 : 1 })}>
              <SpawterAvatar url={v.avatar_url} size={56} />
              <Text numberOfLines={1} style={{ ...preset.small, fontFamily: "Gotham-Medium", color: colors.text.primary }}>{v.display_name}</Text>
            </Pressable>
          ))}
        </MotionView>
      ) : (
        <View testID="bande-commune-invite" style={{ alignItems: "center", gap: spacing.base, marginHorizontal: spacing.base, marginTop: spacing.base, paddingTop: spacing.lg, paddingHorizontal: spacing.base, paddingBottom: spacing.base, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.paper }}>
          <CatMark pose="cherche" size={96} />
          <Text accessibilityRole="header" style={{ ...preset.h2, textAlign: "center", color: colors.brand.deep }}>{t("betaSocial.commune.first_voice", { name })}</Text>
          <View accessibilityLabel={t("betaSocial.commune.rules_aria")} style={{ flexDirection: "row", gap: spacing.sm, alignSelf: "stretch" }}>
            {rule({ ico: "check" }, t("betaSocial.commune.rule_verified"))}
            {rule({ bande: "ampoule" }, t("betaSocial.commune.rule_useful"))}
            {rule({ bande: "agenda" }, t("betaSocial.commune.rule_month", { month: monthName }))}
          </View>
          <MotionPressable testID="bande-commune-spawter" accessibilityRole="button" onPress={() => router.push("/(tabs)/spawter")}
            style={({ pressed }) => ({ alignSelf: "stretch", minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: radius.full, backgroundColor: colors.brand.honey, opacity: pressed ? 0.88 : 1 })}>
            <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", fontSize: 16, color: colors.text.onBrand }}>{t("betaSocial.commune.spawter")}</Text>
          </MotionPressable>
        </View>
      )}

      <MotionModal visible={choosing} transparent animationType="slide" onRequestClose={() => setChoosing(false)}>
        <MotionPressable accessibilityRole="button" accessibilityLabel={t("common.close")} onPress={() => setChoosing(false)} style={{ flex: 1, backgroundColor: colors.overlay.modal }} />
        <View style={{ maxHeight: "70%", borderTopLeftRadius: 20, borderTopRightRadius: 20, backgroundColor: colors.surface.raised, paddingTop: spacing.base, ...elevation.lg }}>
          <Text accessibilityRole="header" style={{ ...preset.h2, color: colors.text.primary, marginHorizontal: spacing.base, marginBottom: spacing.sm }}>{t("betaSocial.commune.choose_title")}</Text>
          <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
            {communes.map((c) => {
              const on = c.code === code;
              return (
                <MotionPressable key={c.code} testID={`bande-commune-${c.code}`} accessibilityRole="radio" accessibilityState={{ checked: on }}
                  onPress={() => { setCode(c.code); setChoosing(false); }}
                  style={{ minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.base, borderTopWidth: 1, borderTopColor: colors.border.hairline }}>
                  <Text style={{ ...preset.body, fontFamily: on ? "Gotham-Bold" : "Gotham-Book", color: colors.text.primary }}>{t(`onboarding.commune.${c.code}`, { defaultValue: c.name })}</Text>
                  {on ? <Ico name="check" size={20} color={colors.brand.deep} /> : null}
                </MotionPressable>
              );
            })}
          </ScrollView>
        </View>
      </MotionModal>
    </BandePage>
  );
}
