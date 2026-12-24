import { MotionPressable, MotionView, useReducedMotion } from "../../motion";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useRouter, type Href } from "expo-router";
import { randomUUID } from "expo-crypto";
import { useTheme } from "../../theme/ThemeProvider";
import { CalendarLine } from "./Affiche";
import { peekPlace } from "../../lib/place-preview";
import { CatMark } from "../brand/CatMark";
import { canExport, openCalendarFile } from "../../lib/vacation-calendar";
import { GoutSheet } from "../GoutSheet";
import { Action, Meter, longDate } from "./Controls";
import { cost, eventWarning, isInRange, listDays, newActivity, scheduleConflict, totals, xof,
  type Activity, type EventIdea, type Vacation } from "../../lib/vacation";

type Props = { plan: Vacation; day: string; pick: (d: string) => void; edit: (a: Activity) => void;
  period: () => void; ideas: () => void; events: EventIdea[] };

export function Agenda({ plan, day, pick, edit, period, ideas, events }: Props) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, typography: { preset }, spacing, radius } = useTheme();
  const [view, setView] = useState<"day" | "all" | "outside">("day");
  const [exportId, setExportId] = useState<string | null>(null);
  const [exportFailed, setExportFailed] = useState(false);
  const days = listDays(plan.start, plan.end);
  const strip = useRef<ScrollView>(null);
  const reduced = useReducedMotion();
  const stride = 60 + spacing.xs;
  const offset = Math.max(0, stride * (days.indexOf(day) - 2));
  useEffect(() => { strip.current?.scrollTo({ x: offset, animated: !reduced }); }, [offset, reduced]);
  const counts = new Map<string, number>();
  for (const item of plan.items) counts.set(item.day, (counts.get(item.day) ?? 0) + 1);
  const { known, spent, remaining, missing } = totals(plan);
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 375 || known > 99999 || (plan.budget ?? 0) > 99999;
  const caption = { ...preset.small, color: colors.text.secondary };
  const body = { ...preset.body, color: colors.text.primary };
  const outside = plan.items.filter(i => !isInRange(plan, i.day));
  const items = view === "outside" ? outside :
    plan.items.filter(i => view === "day" ? i.day === day : isInRange(plan, i.day));
  const money = (n: number) => t("vacancesPlus.xof", { amount: xof(n) });
  const exporting = items.find(i => i.id === exportId && canExport(i, events));
  const exportDate = (remind: boolean) => {
    if (!exporting) return;
    void openCalendarFile(exporting, events, remind, t("vacancesPlus.export"))
      .then(() => setExportId(null)).catch(() => setExportFailed(true));
  };
  return <>
    <View style={{ backgroundColor: colors.brand.deep, gap: spacing.sm, padding: spacing.base, borderRadius: radius.lg }}>
      <View style={{ flexDirection: compact ? "column" : "row", alignItems: compact ? "stretch" : "center", gap: spacing.sm }}>
        <View style={{ flex: compact ? undefined : 1, gap: spacing.xs }}>
          <Text style={{ ...preset.overline, color: colors.brand.honey }}>{t("vacancesPlus.total")}</Text>
          <Text style={{ ...preset.h1, color: colors.text.inverse }}>{money(known)}</Text>
          <Text style={{ ...preset.small, color: colors.text.inverse }}>
            {t("vacancesPlus.spent", { amount: money(spent) })}</Text>
        </View>
        <Action label={plan.budget === null ? t("vacancesPlus.addBudget") : t("vacancesPlus.maximum", { amount: money(plan.budget) })}
          icon="budget" onPress={period} />
      </View>
      {plan.budget !== null ? <Meter dark value={known} limit={plan.budget} /> : null}
      {remaining !== null && (remaining < 0 || !missing) ? <Text style={{ ...preset.data, color: colors.text.inverse }}>
        {t(remaining < 0 ? "vacancesPlus.over" : "vacancesPlus.left", { amount: money(Math.abs(remaining)) })}</Text> : null}
      {missing ? <Text style={{ ...preset.small, color: colors.brand.honey }}>
        {t("vacancesPlus.missing", { count: missing })}</Text> : null}
    </View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center" }}>
      <Text style={{ ...preset.h2, color: colors.text.primary }}>
        {view === "day" ? longDate(day) : t(view === "outside" ? "vacancesPlus.history" : "vacancesPlus.all")}</Text>
      <Action plain icon="calendar" label={t(view === "day" ? "vacancesPlus.all" : "vacancesPlus.byDay")}
        onPress={() => setView(view === "day" ? "all" : "day")} />
    </View>
    {view === "day" ? <ScrollView horizontal ref={strip} showsHorizontalScrollIndicator={false}
      onContentSizeChange={() => strip.current?.scrollTo({ x: offset, animated: false })}
      contentContainerStyle={{ gap: spacing.xs }}>
      {days.map(d => {
        const selected = d === day;
        const n = counts.get(d) ?? 0;
        const ink = selected ? colors.text.inverse : colors.brand.deep;
        return <Pressable key={d} accessibilityRole="button" accessibilityState={{ selected }}
          accessibilityLabel={t("holidays.day_label", { day: longDate(d), count: n })}
          onPress={() => pick(d)} style={({ pressed }) => ({
            width: 60, minHeight: 76, alignItems: "center", justifyContent: "center", borderRadius: radius.base,
            backgroundColor: selected ? colors.brand.deep : colors.surface.paper, opacity: pressed ? .75 : 1,
          })}>
          <Text style={{ ...preset.caption, color: ink }}>{new Date(d).toLocaleDateString("fr-CI",
            { weekday: "short", timeZone: "Africa/Abidjan" })}</Text>
          <Text style={{ ...preset.h2, color: ink }}>{Number(d.slice(-2))}</Text>
          <View style={{ flexDirection: "row", minHeight: 6, gap: 3, marginTop: spacing.xs }}>
            {Array.from({ length: Math.min(n, 3) }, (_, i) => <View key={i}
              style={{ width: 5, height: 5, borderRadius: 5, backgroundColor: selected ? colors.brand.honey : ink }} />)}
          </View>
        </Pressable>;
      })}
    </ScrollView> : null}
    <MotionView preset="fade" replayKey={view + day} style={{ gap: 12 }}>
      {!items.length ? <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}>
        <CatMark pose={view === "outside" ? "dodo" : "vadrouille"} size={76} />
        <Text style={{ ...body, flex: 1 }}>{t(view === "outside" ? "vacancesPlus.emptyHistory" : "vacancesPlus.empty")}</Text>
      </View> : null}
      {items.map(item => {
        const amount = cost(item);
        const warning = item.source === "article" ? "unverified" : eventWarning(item, events);
        const near = scheduleConflict(item, plan.items);
        const program = item.source === "personal" && !!item.sourceId;
        const event = events.find(e => e.id === item.sourceId && (program ? e.program : e.source === item.source));
        const source: Href | null = item.source === "holiday" || (program && event) ?
          { pathname: "/fetes/[id]", params: { id: item.sourceId, day: item.day } } as Href :
          item.source === "article" ? ("/actualites/" + item.sourceId) as Href :
          item.placeId ? ("/place/" + item.placeId) as Href : null;
        const cover = event?.image_url ?? (item.placeId ? peekPlace(item.placeId)?.cover_photo_url : null);
        const label = amount === null ? t("holidays.price_pending") : item.spent !== null ?
          t("vacancesPlus.spent", { amount: money(amount) }) : money(amount);
        return <View key={item.id} style={{ overflow: "hidden", borderRadius: radius.lg, borderColor: colors.border.subtle,
          borderWidth: 1, backgroundColor: colors.surface.raised }}>
          <MotionPressable onPress={() => edit(item)} accessibilityRole="button" testID={"trip-row-" + item.id}
            accessibilityLabel={[item.title, longDate(item.day), item.time ?? t("vacancesPlus.unknownTime"), item.place,
              label, t("vacancesPlus.update")].filter(Boolean).join(" · ")}
            style={({ pressed }) => ({ opacity: pressed ? .78 : 1 })}>
            <CalendarLine day={item.day} time={item.time} title={item.title} place={item.place}
              image={cover} price={label} muted={warning === "cancelled" || warning === "sold_out"}
              status={item.alternative ? t("vacancesPlus.alternative") : null} />
          </MotionPressable>
          <View style={{ gap: spacing.xs, padding: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border.subtle }}>
            {item.booking !== "none" ? <Text style={caption}>{t("vacancesPlus.reservation." + item.booking)}</Text> : null}
            {item.note ? <Text style={caption} numberOfLines={3}>{item.note}</Text> : null}
            {warning ? <Text style={{ ...caption, color: colors.state.closed }}>{t("vacancesPlus.warn." + warning)}</Text> : null}
            {near ? <Text style={{ ...caption, color: colors.state.closed }}>
              {t(!item.time || !near.time ? "vacancesPlus.noTime" : "vacancesPlus.conflict", { title: near.title, time: near.time })}</Text> : null}
            <View style={{ flexDirection: "row", gap: spacing.xs }}>
              <Action icon="edit" label={t("vacancesPlus.update")} onPress={() => edit(item)} />
              {source ? <Action plain label={t("vacancesPlus.details")} onPress={() => router.push(source)} /> : null}
            </View>
            {canExport(item, events) ? <Action icon="calendar" label={t("vacancesPlus.export")}
              onPress={() => { setExportFailed(false); setExportId(item.id); }} /> : null}
          </View>
        </View>;
      })}
    </MotionView>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
      <Action primary icon="plus" testID="trip-add" label={t("vacancesPlus.add")}
        onPress={() => edit(newActivity(randomUUID(), day))} />
      <Action icon="ideas" label={t("vacancesPlus.find")} onPress={ideas} />
    </View>
    {outside.length && view !== "outside" ? <Action plain label={t("vacancesPlus.showOutside", { count: outside.length })}
      onPress={() => setView("outside")} /> : null}
    {exporting ? <GoutSheet visible onClose={() => setExportId(null)}>
      <Text style={{ ...preset.h2, color: colors.text.primary, marginRight: 40 }}>{exporting.title}</Text>
      <Text style={body}>{longDate(exporting.day)} · {exporting.time}</Text>
      <Text style={caption}>{t("vacancesPlus.exportHint")}</Text>
      {exportFailed ? <Text style={caption}>{t("vacancesPlus.exportFailed")}</Text> : null}
      {Date.parse(exporting.day + "T" + exporting.time + ":00Z") - Date.now() > 3_600_000 ?
        <Action primary icon="clock" label={t("vacancesPlus.reminder")} onPress={() => exportDate(true)} /> : null}
      <Action label={t("vacancesPlus.noReminder")} onPress={() => exportDate(false)} />
    </GoutSheet> : null}
  </>;
}
