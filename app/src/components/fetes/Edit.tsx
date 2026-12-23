import { MotionView } from "../../motion";
import { useState } from "react";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { GoutSheet } from "../GoutSheet";
import { Button } from "../primitives/Button";
import { CatMark } from "../brand/CatMark";
import { Action, Amount, confirmChange, DateField, Field, longDate } from "./Controls";
import {
  activitySchema, canPlan, dayField, daysApart, entrance, eventWarning, fromEvent, isInRange, scheduleConflict, vacationSchema, xof,
  type Activity, type EventIdea, type Vacation,
} from "../../lib/vacation";

type Common = { plan: Vacation; close: () => void };

export function PeriodSheet({ plan, close, onSave }: Common & { onSave: (v: Vacation) => void }) {
  const { colors, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  const [start, setStart] = useState(plan.start);
  const [end, setEnd] = useState(plan.end);
  const [budget, setBudget] = useState(plan.budget);
  const next = vacationSchema.safeParse({ ...plan, start, end, budget });
  const outside = plan.items.filter(a => !isInRange({ start, end }, a.day)).length;
  return <GoutSheet visible onClose={close} testID="trip-period">
    <Text style={{ ...preset.h2, color: colors.text.primary, marginRight: 40 }}>{t("vacancesPlus.period")}</Text>
    <DateField label={t("vacancesPlus.from")} value={start} update={setStart} />
    <DateField label={t("vacancesPlus.to")} value={end} update={setEnd} />
    {!next.success ? <Text accessibilityLiveRegion="polite" style={{ ...preset.body, color: colors.state.danger }}>
      {t("vacancesPlus.invalidRange")}</Text> : outside ? <Text style={{ ...preset.small, color: colors.text.secondary }}>
      {t("vacancesPlus.outside", { count: outside })}</Text> : null}
    <Amount label={t("vacancesPlus.limit")} value={budget} update={setBudget} testID="trip-limit" />
    <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("vacancesPlus.private")}</Text>
    <Button label={t("vacancesPlus.validate")} disabled={!next.success} onPress={() => {
      if (next.success) onSave(next.data);
    }} />
  </GoutSheet>;
}

function Counter({ label, value, onChange, min }: { label: string; value: number; min: number;
  onChange: (v: number) => void }) {
  const { colors, typography: { preset } } = useTheme();
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
    <Text style={{ ...preset.body, color: colors.text.primary, flex: 1 }}>{label}</Text>
    <Action label="−" accessibleLabel={label + " − 1"} onPress={() => onChange(Math.max(value - 1, min))} />
    <Text style={{ ...preset.data, minWidth: 20, textAlign: "center", color: colors.text.primary }}>{value}</Text>
    <Action label="+" accessibleLabel={label + " + 1"} onPress={() => onChange(Math.min(value + 1, 99))} />
  </View>;
}

export function ActivitySheet({ initial, plan, close, onSave, onRemove, events }: Common & {
  initial: Activity; onSave: (a: Activity, extend: boolean) => void; onRemove: (item: Activity) => void;
  events: EventIdea[];
}) {
  const { t } = useTranslation();
  const { colors, typography: { preset }, spacing, radius } = useTheme();
  const [item, setItem] = useState(initial);
  const update = (change: Partial<Activity>) => setItem(s => ({ ...s, ...change }));
  const [group, setGroup] = useState(!!initial.ticket || initial.children > 0 || initial.adults > 1);
  const [details, setDetails] = useState(!!initial.note || initial.spent !== null || initial.booking !== "none");
  const editing = plan.items.some(i => i.id === item.id);
  const valid = activitySchema.safeParse(item);
  const conflict = scheduleConflict(item, plan.items);
  const outside = dayField.safeParse(item.day).success && !isInRange(plan, item.day);
  const extend = outside && (!editing || item.day !== initial.day);
  const tooLong = extend && Math.max(daysApart(plan.start, item.day), daysApart(item.day, plan.end)) >= 366;
  const total = entrance(item);
  const warning = item.source === "article" ? "unverified" : eventWarning(item, events);
  const current = warning === "changed" ? events.find(e => e.id === item.sourceId && e.source === item.source) : undefined;
  const revision = current && canPlan(current, item.day) ? fromEvent(item.id, current, item.day) : undefined;
  const unavailable = !editing && !!item.ticket && warning !== null && warning !== "tentative";
  const body = { ...preset.body, color: colors.text.primary };
  const caption = { ...preset.small, color: colors.text.secondary };
  const row = { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs } as const;
  const money = (n: number | null) => n === null ? t("holidays.price_pending") : t("vacancesPlus.xof", { amount: xof(n) });
  const remove = () => confirmChange(t("vacancesPlus.removeTitle"), t("vacancesPlus.removeHint"),
    t("vacancesPlus.remove"), t("common.cancel"), () => onRemove(item));
  return <GoutSheet visible onClose={close} testID="trip-entry">
    <Text style={{ ...preset.h2, color: colors.text.primary, marginRight: 40 }}>
      {t(editing ? "vacancesPlus.update" : "vacancesPlus.prepare")}</Text>
    {item.source === "personal" ? <Field label={t("vacancesPlus.titleLabel")} value={item.title}
      length={180} testID="trip-name" update={title => update({ title })} /> :
      <Text style={{ ...preset.h2, color: colors.brand.deep }}>{item.title}</Text>}
    {item.source === "personal" || item.source === "article" ? <Field label={t("vacancesPlus.where")}
      value={item.place} length={180} update={place => update({ place })} /> :
      item.place !== item.title ? <Text style={body}>{item.place}</Text> : null}
    {warning ? <Text style={{ ...caption, color: colors.state.closed }}>{t("vacancesPlus.warn." + warning)}</Text> : null}
    {revision ? <View style={{ gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface.paper }}>
      <Text style={caption}>{t("vacancesPlus.newTicket", { time: revision.time ?? t("vacancesPlus.unknownTime"),
        place: revision.place, adult: money(revision.ticket!.adult), child: money(revision.ticket!.child) })}</Text>
      <Action primary label={t("vacancesPlus.replaceTicket")} onPress={() => update({
        time: revision.time, title: revision.title, ticket: revision.ticket, placeId: revision.placeId, place: revision.place,
      })} />
    </View> : null}
    {item.ticket ? <Text style={body}>{longDate(item.day)} · {item.time ?? t("vacancesPlus.unknownTime")}</Text> :
      <><DateField label={t("vacancesPlus.day")} value={item.day} update={day => update({ day })} />
      <DateField label={t("vacancesPlus.hour")} time value={item.time ?? ""} update={time => update({ time: time || null })} /></>}
    {extend ? <Text style={caption}>{t(tooLong ? "vacancesPlus.tooLong" : "vacancesPlus.extending")}</Text> : null}
    <View style={row}>{[false, true].map(option => <Action key={String(option)}
      label={t(option ? "vacancesPlus.alternative" : "vacancesPlus.planned")} selected={item.alternative === option}
      onPress={() => update({ alternative: option })} />)}</View>
    {item.alternative ? <Text style={caption}>{t("vacancesPlus.alternativeHint")}</Text> : null}
    {conflict ? <MotionView preset="fade" style={{ ...row, alignItems: "center", backgroundColor: colors.surface.paper,
      padding: spacing.sm, borderRadius: radius.md }}>
      <CatMark pose="curieux" size={48} />
      <Text style={{ ...caption, flex: 1 }}>{t(!item.time || !conflict.time ? "vacancesPlus.noTime" : "vacancesPlus.conflict",
        { title: conflict.title, time: conflict.time })}</Text>
    </MotionView> : null}
    <View style={{ gap: spacing.sm, padding: spacing.sm, backgroundColor: colors.surface.paper, borderRadius: radius.lg }}>
    <Action icon="budget" label={t("vacancesPlus.group", { adults: item.adults, kids: item.children })} onPress={() => setGroup(!group)} />
    {group ? <MotionView preset="fade" style={{ gap: spacing.sm }}>
      <Counter label={t("vacancesPlus.adults") + (item.ticket ? " · " + money(item.ticket.adult) : "")}
        value={item.adults} min={1} onChange={adults => update({ adults })} />
      <Counter label={t("vacancesPlus.kids") + (item.ticket ? " · " + money(item.ticket.child) : "")}
        value={item.children} min={0} onChange={children => update({ children })} />
    </MotionView> : null}
    {item.ticket ? <>
      <View style={{ padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.brand.deep }}>
        <Text accessibilityLiveRegion="polite" testID="trip-entry-total" style={{ ...preset.data, color: colors.text.inverse }}>
          {t("vacancesPlus.entry", { amount: money(total) })}
        </Text>
      </View>
      <Text style={caption}>{t("vacancesPlus.ticketHint")}</Text>
    </> : null}
    </View>
    <Amount label={t("vacancesPlus.estimate")} value={item.estimate} update={estimate => update({ estimate })} testID="trip-cost" />
    <Action label={t("vacancesPlus.more")} onPress={() => setDetails(!details)} selected={details} />
    {details ? <>
      <Amount label={t("vacancesPlus.paid")} value={item.spent} update={spent => update({ spent })} testID="trip-spent" />
      <View style={row}>{(["none", "requested", "booked"] as const).map(booking =>
        <Action key={booking} selected={item.booking === booking} label={t("vacancesPlus.reservation." + booking)}
          onPress={() => update({ booking })} />)}</View>
      <Text style={caption}>{t("vacancesPlus.noBooking")}</Text>
      <Field label={t("vacancesPlus.note")} value={item.note} length={500} multiline update={note => update({ note })} />
    </> : null}
    {!valid.success && item.title.trim() ? <Text style={caption}>{t("vacancesPlus.invalidDate")}</Text> : null}
    <Button label={t(extend ? "vacancesPlus.extend" : "vacancesPlus.validate")} disabled={!valid.success || tooLong || unavailable}
      onPress={() => { if (valid.success && !tooLong && !unavailable) onSave(valid.data, extend); }} />
    {editing ? <Action plain label={t("vacancesPlus.remove")} onPress={remove} /> : null}
  </GoutSheet>;
}
