import { MotionView } from "../../motion";
import { useState } from "react";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useRouter, type Href } from "expo-router";
import { useTheme } from "../../theme/ThemeProvider";
import { CatMark } from "../brand/CatMark";
import { GoutSheet } from "../GoutSheet";
import { Action, Meter, Pictogram, Rise, longDate } from "./Controls";
import { HOLIDAY_DAYS, HOLIDAY_END, HOLIDAY_START, HOLIDAY_YEAR } from "../../lib/holiday-season";
import type { festiveBadges } from "../../lib/vacation";

export function BadgeMoment({ earned, open, close }: {
  earned: ReturnType<typeof festiveBadges>; open: () => void; close: () => void;
}) {
  const { colors, typography: { preset }, spacing } = useTheme();
  const { t } = useTranslation();
  return <GoutSheet visible onClose={close} testID="trip-reward">
    <View style={{ gap: 12 }}>
      <View style={{ alignItems: "center", gap: spacing.sm }}>
        <MotionView preset="pop" delay={55}><CatMark pose="celebration" size={126} /></MotionView>
        <Text style={{ ...preset.overline, color: colors.brand.deep }}>{t("vacancesPlus.edition", { year: HOLIDAY_YEAR })}</Text>
        {earned.map(b => <Text key={b.id} accessibilityRole="header" accessibilityLiveRegion="polite"
          style={{ ...preset.h1, textAlign: "center", color: colors.text.primary }}>
          {t("vacancesPlus.congrats", { badge: t("vacancesPlus.badge." + b.id) })}
        </Text>)}
      </View>
      <Action primary icon="badges" label={t("vacancesPlus.festive")} onPress={open} />
      <Action plain label={t("vacancesPlus.returnPlan")} onPress={close} />
    </View>
  </GoutSheet>;
}

export function Badges({ badges, onPlan }: { badges: ReturnType<typeof festiveBadges>; onPlan: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, typography: { preset }, spacing, radius } = useTheme();
  const [selected, setSelected] = useState<string | null>(null);
  const done = badges.filter(b => b.done).length;
  const closed = Date.now() >= Date.parse(HOLIDAY_END);
  return <>
    <View style={{ backgroundColor: colors.brand.deep, borderRadius: radius.lg, padding: spacing.base,
      gap: spacing.sm }}>
      <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}>
        <CatMark pose={done ? "celebration" : "vadrouille"} size={82} />
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text style={{ ...preset.overline, color: colors.brand.honey }}>
            {t("vacancesPlus.edition", { year: HOLIDAY_YEAR })}</Text>
          <Text accessibilityRole="header" style={{ ...preset.h1, color: colors.text.inverse }}>
            {t("vacancesPlus.score", { done, total: badges.length })}</Text>
          <Text style={{ ...preset.small, color: colors.text.inverse }}>
            {longDate(HOLIDAY_START)} – {longDate(HOLIDAY_DAYS.at(-1)!)}</Text>
        </View>
      </View>
      <Meter dark value={done} limit={badges.length} />
    </View>
    <Text style={{ ...preset.small, color: colors.text.secondary }}>
      {t(closed ? "vacancesPlus.closed" : "vacancesPlus.challengeIntro")}</Text>
    {badges.map(badge => <View key={badge.id} style={{ gap: spacing.sm, paddingBottom: spacing.md,
      borderBottomWidth: 1, borderColor: colors.border.subtle }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        <View style={{ borderRadius: radius.full, width: 58, height: 58, alignItems: "center", justifyContent: "center",
          backgroundColor: badge.done ? colors.brand.honey : colors.surface.paper }}>
          <Pictogram name={badge.id} size={30} color={badge.done ? colors.brand.deep : colors.text.secondary} />
        </View>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text style={{ ...preset.h2, color: colors.text.primary }}>{t("vacancesPlus.badge." + badge.id)}</Text>
          <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("vacancesPlus.goal." + badge.id)}</Text>
          <Meter value={badge.count} limit={badge.goal} />
        </View>
        <Text style={{ ...preset.data, color: colors.brand.deep }}>{badge.count}/{badge.goal}</Text>
      </View>
      <Action icon={badge.done ? "check" : "ideas"}
        label={t(badge.done ? "vacancesPlus.won" : "vacancesPlus.how")}
        onPress={() => setSelected(old => old === badge.id ? null : badge.id)} />
      {selected === badge.id ? <Rise>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
          <CatMark pose={badge.pose} size={64} />
          <Text style={{ ...preset.body, color: colors.text.primary, flex: 1 }}>
            {t("vacancesPlus.tip." + badge.id)}</Text>
        </View>
        {!closed && !badge.done ? badge.id === "budget" || badge.id === "calendar" ?
          <Action primary label={t("vacancesPlus.organize")} onPress={onPlan} /> :
          <Action primary label={t("vacancesPlus.journal")} onPress={() => router.push("/spawts" as Href)} /> : null}
      </Rise> : null}
    </View>)}
  </>;
}
