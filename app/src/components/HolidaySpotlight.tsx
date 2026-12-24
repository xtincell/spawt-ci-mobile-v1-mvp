import { useEffect, useMemo, useState } from "react";
import { AppState, FlatList, Image, Linking, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { useFlag } from "../store/feature-flags";
import { dataSourceMode } from "../lib/data-source";
import { withReadTimeout } from "../lib/data-read-error";
import { loadProgram } from "../lib/load-program";
import {
  HOLIDAY_YEAR, holidayCalendar, holidayDate, holidayDay, holidayListings, holidayLocation,
  holidayPhone, holidayPrice, holidaySession, inHolidaySeason,
  officialLink, type HolidayListing,
} from "../lib/holiday-spotlight";
import { CarouselNav } from "./CarouselNav";
import { CatMark } from "./brand/CatMark";
import { useReducedMotion } from "./GoutSheet";
import { FullScreenModal } from "./primitives/FullScreenModal";
import { Ico } from "./primitives/Ico";

type Props = {
  owner: string | undefined;
  availableHeight: number;
  revision: number;
  refreshKey: number;
  onVenue: (placeId: string) => void;
};

async function loadAgenda(): Promise<unknown[]> {
  const { supabase } = await import("../lib/supabase");
  const { data, error } = await withReadTimeout("holiday_agenda", signal =>
    supabase.rpc("holiday_agenda", { p_year: HOLIDAY_YEAR }).abortSignal(signal));
  if (error || !Array.isArray(data)) throw new Error("AGENDA_UNAVAILABLE");
  return data;
}

export function HolidaySpotlight(props: Props) {
  const enabled = useFlag("vacances-abidjan");
  if (!enabled || !props.owner || dataSourceMode !== "supabase") return null;
  // Le changement de compte démonte aussi une éventuelle fiche ouverte.
  return <Season key={props.owner} {...props} />;
}

function Season({ revision, refreshKey, availableHeight, onVenue }: Props) {
  const [now, setNow] = useState(Date.now);
  const [agenda, setAgenda] = useState<unknown[]>([]);
  const [program, setProgram] = useState<unknown[]>([]);
  const [failed, setFailed] = useState<string[]>([]);
  const [choice, setChoice] = useState<string>();
  const [calendar, setCalendar] = useState(false);
  const [detail, setDetail] = useState<string>();
  const active = inHolidaySeason(now);
  const { t } = useTranslation();
  const { colors, typography: { preset }, elevation, radius } = useTheme();
  const { width } = useWindowDimensions();
  const [heading, setHeading] = useState(54);
  const [copy, setCopy] = useState(140);
  useEffect(() => {
    const resume = AppState.addEventListener("change", state => { if (state === "active") setNow(Date.now()); });
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => { clearInterval(timer); resume.remove(); };
  }, []);
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    async function refresh(load: () => Promise<unknown[]>, update: (rows: unknown[]) => void) {
      try {
        const rows = await load();
        if (cancelled) return;
        setNow(Date.now());
        update(rows);
      } catch {
        // Conserver la dernière réponse de cette source pour ce compte.
        // Les dates périmées sont retirées indépendamment de la requête.
      }
    }
    setFailed([]);
    void refresh(loadAgenda, setAgenda);
    void refresh(loadProgram, setProgram);
    return () => { cancelled = true; };
  }, [active, revision, refreshKey]);
  const listings = useMemo(() => holidayListings([...agenda, ...program], now), [agenda, program, now]);
  const events = listings.filter(e => !failed.includes(e.image_url));
  const selected = listings.find(e => e.id === detail);
  const index = Math.max(0, events.findIndex(e => e.id === choice));
  const event = events[index];
  useEffect(() => {
    if (detail && !selected) setDetail(undefined);
    if (!listings.length) setCalendar(false);
  }, [detail, selected, listings.length]);
  if (!listings.length) return null;
  const price = event && holidayPrice(event);
  // Sur un petit écran, une affiche en colonne garde davantage de place que
  // la bande très basse qui resterait entre le titre et les deux commandes.
  const compact = availableHeight > 0 && availableHeight < 480 && width >= 310;
  const posterHeight = compact ? undefined : Math.min(440, Math.max(84, availableHeight - heading - copy - 44 - 24));
  const select = (next: number) => setChoice(events[next]?.id);
  const imageFailed = (url: string) => setFailed(old => old.includes(url) ? old : [...old, url]);
  const back = () => selected ? setDetail(undefined) : setCalendar(false);
  return <View testID="holiday-spotlight" style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
    <View onLayout={e => setHeading(Math.ceil(e.nativeEvent.layout.height))}
      style={{ minHeight: 54, paddingVertical: 7, flexDirection: "row", alignItems: "center", gap: 6 }}>
      {events.length === 1 || width >= 410 ? <CatMark pose="celebration" size={39} /> : null}
      <Text accessibilityRole="header" style={{ ...preset.h2, flex: 1, fontSize: width < 365 ? 18 : 21, lineHeight: width < 365 ? 21 : 25, color: colors.brand.deep }}>
        {t("holiday_spotlight.title")}
      </Text>
      <CarouselNav index={index} count={events.length} onPrevious={() => select(index - 1)} onNext={() => select(index + 1)}
        previousLabel={t("holiday_spotlight.previous")} nextLabel={t("holiday_spotlight.next")} />
    </View>
    {event ? <View style={{ ...elevation.md, borderRadius: radius.card, backgroundColor: colors.surface.raised }}>
      <Pressable accessibilityRole="button" testID="holiday-open" onPress={() => setDetail(event.id)}
        style={({ pressed }) => ({ borderRadius: radius.card, overflow: "hidden", flexDirection: compact ? "row" : "column", opacity: pressed ? .85 : 1 })}>
        <Poster key={event.image_url} event={event} height={posterHeight} onError={() => imageFailed(event.image_url)} />
        <View onLayout={e => { if (!compact) setCopy(Math.ceil(e.nativeEvent.layout.height)); }}
          style={{ paddingHorizontal: compact ? 10 : 14, paddingTop: 10, paddingBottom: 6, gap: compact ? 6 : 3,
            ...(compact ? { flex: 1, minHeight: 175, justifyContent: "space-between" as const } : {}) }}>
          <View style={{ flexDirection: compact ? "column" : "row", alignItems: compact ? "flex-start" : "center", gap: 5 }}>
            <Session event={event} />
            {price ? <Text numberOfLines={1} style={{ ...preset.data, flex: compact ? undefined : 1, textAlign: compact ? "left" : "right", color: colors.brand.deep }}>{price}</Text> : null}
          </View>
          {event.status === "tentative" ? <Tentative /> : null}
          <Text accessibilityLiveRegion="polite" numberOfLines={compact ? 3 : 2} style={{ ...preset.h2,
            fontSize: compact ? 17 : 20, lineHeight: compact ? 20 : 25, color: colors.brand.deep }}>{event.title}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <Ico name="pin" size={15} color={colors.brand.accent} />
            <Text numberOfLines={compact ? 2 : 1} style={{ ...(compact ? preset.small : preset.body), flex: 1, color: colors.text.secondary }}>{holidayLocation(event)}</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 39 }}>
            <Text style={{ ...preset.body, flexShrink: 1, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>
              {compact ? t("holiday_spotlight.short") : t("holiday_spotlight.details")}
            </Text>
            <View style={{ padding: 6, borderRadius: radius.full, backgroundColor: colors.brand.honey }}>
              <Ico name="arrow-right" size={18} color={colors.text.onBrand} />
            </View>
          </View>
        </View>
      </Pressable>
    </View> : null}
    <Pressable testID="holiday-directory" accessibilityRole="button" onPress={() => setCalendar(true)}
      style={({ pressed }) => ({ minHeight: 44, marginTop: 8, paddingHorizontal: 15, paddingVertical: 6,
        backgroundColor: colors.brand.deep, borderRadius: radius.full, flexDirection: "row",
        alignItems: "center", gap: 8, opacity: pressed ? .8 : 1 })}>
      <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", flex: 1, color: colors.text.inverse }}>{t("holiday_spotlight.directory")}</Text>
      <Text style={{ ...preset.data, color: colors.brand.honey }}>{t("holiday_spotlight.count", { count: listings.length })}</Text>
      <Ico name="arrow-right" size={17} color={colors.text.inverse} />
    </Pressable>
    {calendar || selected ? <HolidayModal back={back} isDetail={!!selected}>
      {calendar ? <View style={{ flex: 1, display: selected ? "none" : "flex" }}
        accessibilityElementsHidden={!!selected} importantForAccessibility={selected ? "no-hide-descendants" : "auto"}>
        <Calendar listings={listings} now={now} open={setDetail} />
      </View> : null}
      {selected ? <Details key={selected.id} event={selected} onVenue={id => {
        setDetail(undefined);
        setCalendar(false);
        onVenue(id);
      }} /> : null}
    </HolidayModal> : null}
  </View>;
}

function Tentative() {
  const { t } = useTranslation();
  const { colors, typography: { preset } } = useTheme();
  return <Text style={{ ...preset.caption, color: colors.state.closed }}>{t("holiday_spotlight.tentative")}</Text>;
}

function HolidayModal({ back, isDetail, children }: {
  back: () => void; isDetail: boolean; children: React.ReactNode;
}) {
  const { t } = useTranslation();
  const { colors, typography: { preset } } = useTheme();
  const reduced = useReducedMotion();
  return <FullScreenModal testID={isDetail ? "holiday-details" : "holiday-calendar"}
    animationType={reduced ? "none" : "slide"} onRequestClose={back}>
    <SafeAreaView edges={["bottom"]} style={{ flex: 1 }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 8, minHeight: 54 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("common.back")} testID="holiday-back"
          onPress={back} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
          <Ico name="arrow-left" color={colors.brand.deep} />
        </Pressable>
        <Text accessibilityRole="header" style={{ ...preset.h2, color: colors.brand.deep, flex: 1 }}>
          {isDetail ? t("holiday_spotlight.title") : t("holiday_spotlight.directory")}
        </Text>
      </View>
      {children}
    </SafeAreaView>
  </FullScreenModal>;
}

function Calendar({ listings, now, open }: { listings: HolidayListing[]; now: number; open: (id: string) => void }) {
  const { t } = useTranslation();
  const { colors, typography: { preset }, radius } = useTheme();
  const [day, setDay] = useState("");
  const { all, days, byDay } = useMemo(() => holidayCalendar(listings, now), [listings, now]);
  const current = byDay.has(day) ? day : "";
  const visible = byDay.get(current) ?? all;
  return <>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }}
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12, gap: 7 }}>
      {["", ...days].map(key => {
        const selected = key === current;
        const label = key ? holidayDate(key) : t("holiday_spotlight.all");
        return <Pressable key={key} testID={`holiday-day-${key || "all"}`} accessibilityRole="tab"
          accessibilityState={{ selected }} onPress={() => setDay(key)}
          style={({ pressed }) => ({ minHeight: 48, justifyContent: "center", alignItems: "center",
            borderRadius: radius.base, backgroundColor: selected ? colors.brand.deep : colors.surface.paper,
            paddingVertical: 7, paddingHorizontal: 13, opacity: pressed ? .75 : 1 })}>
          <Text style={{ ...preset.data, color: selected ? colors.text.inverse : colors.brand.deep, fontFamily: "Gotham-Bold" }}>{label}</Text>
          {key === holidayDay(now) ? <Text style={{ ...preset.small, color: selected ? colors.brand.honey : colors.text.score }}>
            {t("holiday_spotlight.today")}
          </Text> : null}
        </Pressable>;
      })}
    </ScrollView>
    <View style={{ paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border.subtle }}>
      <Text accessibilityLiveRegion="polite" style={{ ...preset.overline, color: colors.brand.deep }}>
        {t("holiday_spotlight.count", { count: visible.length })}
      </Text>
    </View>
    <FlatList key={current} testID="holiday-list" data={visible} keyExtractor={item => item.id}
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
      renderItem={({ item }) => <CalendarRow event={item} open={open} />} />
  </>;
}

function CalendarRow({ event, open }: { event: HolidayListing; open: (id: string) => void }) {
  const { colors, typography: { preset }, radius } = useTheme();
  const price = holidayPrice(event);
  return <Pressable accessibilityRole="button" testID={`holiday-row-${event.id}`} onPress={() => open(event.id)}
    style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 11, paddingVertical: 10,
      borderBottomWidth: 1, borderBottomColor: colors.border.subtle, opacity: pressed ? .7 : 1 })}>
    <View style={{ width: 88, borderRadius: radius.md, overflow: "hidden" }}>
      <Poster key={event.image_url} event={event} height={118} thumbnail />
    </View>
    <View style={{ flex: 1, gap: 3 }}>
      <Session event={event} />
      {event.status === "tentative" ? <Tentative /> : null}
      <Text numberOfLines={2} style={{ ...preset.h2, fontSize: 18, lineHeight: 21, color: colors.brand.deep }}>{event.title}</Text>
      <Text numberOfLines={2} style={{ ...preset.small, color: colors.text.secondary }}>{holidayLocation(event)}</Text>
      {price ? <Text style={{ ...preset.data, color: colors.text.primary }}>{price}</Text> : null}
    </View>
    <Ico name="chevron-right" size={16} color={colors.brand.accent} />
  </Pressable>;
}

function Session({ event }: { event: HolidayListing }) {
  const { t } = useTranslation();
  const { colors, typography: { preset } } = useTheme();
  const dates = event.multiple_days && event.ends_at
    ? t("holiday_spotlight.range", { start: holidayDate(event.starts_at), end: holidayDate(event.ends_at) })
    : holidaySession(event.starts_at, event.time_known);
  return <Text style={{ ...preset.data, flexShrink: 1, color: colors.text.score, fontFamily: "Gotham-Bold" }}>{dates}</Text>;
}

function Poster({ event, height, onError, thumbnail }: {
  event: HolidayListing; height: number | undefined; onError?: () => void; thumbnail?: boolean;
}) {
  const { t } = useTranslation();
  const { colors, typography: { preset } } = useTheme();
  const [failed, setFailed] = useState(false);
  const illustration = /\/illustrations\//i.test(event.image_url);
  return <View style={{ height, width: height === undefined ? "44%" : "100%", backgroundColor: colors.brand.deep,
    padding: thumbnail ? 2 : 6, justifyContent: "center" }}>
    {failed ? <Text style={{ ...preset.small, color: colors.text.inverse, textAlign: "center" }}>
      {t("holiday_spotlight.unavailable")}
    </Text> : <Image testID={thumbnail ? "holiday-thumbnail" : "holiday-poster"} source={{ uri: event.image_url }}
      resizeMode="contain" onError={() => { setFailed(true); onError?.(); }}
      style={{ width: "100%", flex: 1 }} accessibilityLabel={t("holiday_spotlight.poster", { title: event.title })} />}
    {!failed && illustration ? <Text style={{ ...preset.small, fontSize: thumbnail ? 10 : 12, padding: 2, color: colors.text.inverse, textAlign: "center" }}>
      {t("holiday_spotlight.illustration")}
    </Text> : null}
  </View>;
}

function Details({ event, onVenue }: { event: HolidayListing; onVenue: Props["onVenue"] }) {
  const { t } = useTranslation();
  const { colors, typography: { preset } } = useTheme();
  const { height } = useWindowDimensions();
  const body = { ...preset.body, color: colors.text.primary };
  return <>
      <ScrollView style={{ flex: 1 }}>
        <Poster key={event.image_url} event={event} height={Math.round(height * .45)} />
        <View style={{ padding: 18, gap: 9 }}>
          {event.status === "tentative" ? <Tentative /> : null}
          <Text style={{ ...preset.h1, color: colors.brand.deep }}>{event.title}</Text>
          <Text style={{ ...body, fontFamily: "Gotham-Bold" }}>{holidayLocation(event)}</Text>
          <Text style={body}>{holidaySession(event.starts_at, event.time_known)}</Text>
          {event.ends_at && (event.multiple_days || !event.program) ? <Text style={body}>
            {t("holiday_spotlight.end", { date: holidaySession(event.ends_at, event.time_known && !event.program) })}
          </Text> : null}
          {event.price_label ? <Text style={body}>{event.price_label}</Text> : null}
          {event.adult_xof != null ? <Text style={body}>{t("holiday_spotlight.adult", { price: event.adult_xof.toLocaleString("fr-CI") })}</Text> : null}
          {event.child_xof != null ? <Text style={body}>{t("holiday_spotlight.child", { price: event.child_xof.toLocaleString("fr-CI") })}</Text> : null}
          {event.description ? <Text style={body}>{event.description}</Text> : null}
          {event.includes?.some(Boolean) ? <>
            <Text style={{ ...preset.h2, color: colors.brand.deep }}>{t("holiday_spotlight.includes")}</Text>
            <Text style={body}>{event.includes.filter(Boolean).join(" · ")}</Text>
          </> : null}
          {height < 550 ? <Source event={event} /> : null}
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: 16, paddingBottom: 8, gap: 8 }}>
        {height >= 550 ? <Source event={event} /> : null}
        <Actions event={event} onVenue={onVenue} />
      </View>
  </>;
}

function Actions({ event, onVenue }: { event: HolidayListing; onVenue: Props["onVenue"] }) {
  const { t } = useTranslation();
  const { colors, typography: { preset }, radius } = useTheme();
  const [failed, setFailed] = useState(false);
  const { place_id } = event;
  const booking = event.status === "confirmed" && officialLink(event.booking_url);
  const phone = event.status === "confirmed" && holidayPhone(event.phone);
  function open(url: string) {
    setFailed(false);
    void Linking.openURL(url).catch(() => setFailed(true));
  }
  const actions = [
    ...(booking ? [{ id: "holiday-book", label: t("holiday_spotlight.book"), run: () => open(booking.href) }] : []),
    ...(phone ? [{ id: "holiday-call", label: t("holiday_spotlight.call"), run: () => open(phone) }] : []),
    ...(place_id ? [{ id: "holiday-venue", label: t("holiday_spotlight.venue"), run: () => onVenue(place_id) }] : []),
  ];
  if (!actions.length) return null;
  return <>
    {failed ? <Text style={{ ...preset.small, color: colors.state.closed }}>{t("holiday_spotlight.action_error")}</Text> : null}
    <View style={{ flexDirection: "row", gap: 6 }}>
      {actions.map(({ id, label, run }, index) =>
        <Pressable key={id} accessibilityRole="button" testID={id} onPress={run}
          style={({ pressed }) => ({ flex: 1, padding: 6, minHeight: 46, justifyContent: "center", alignItems: "center",
            borderRadius: radius.full, backgroundColor: index ? colors.surface.paper : colors.brand.deep, opacity: pressed ? .8 : 1 })}>
          <Text style={{ ...preset.small, textAlign: "center", fontFamily: "Gotham-Bold",
            color: index ? colors.brand.deep : colors.text.inverse }}>{label}</Text>
        </Pressable>)}
    </View>
  </>;
}

function Source({ event }: { event: HolidayListing }) {
  const { t } = useTranslation();
  const { colors, typography: { preset }, radius } = useTheme();
  const link = officialLink(event.source_url) ?? officialLink(event.source);
  const [failed, setFailed] = useState(false);
  const small = { ...preset.small, color: colors.text.secondary };
  const verified = new Date(event.verified_at).toLocaleDateString("fr-CI", { timeZone: "Africa/Abidjan" });
  return <View testID="holiday-source" style={{ paddingHorizontal: 12, paddingVertical: 6,
    backgroundColor: colors.surface.editorial, borderRadius: radius.base }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
      <Text style={{ ...preset.overline, color: colors.brand.deep }}>{t("holiday_spotlight.source")}</Text>
      {link ? <Pressable testID="holiday-source-link" accessibilityRole="link"
        style={{ minHeight: 44, flex: 1, flexDirection: "row", gap: 8, alignItems: "center" }}
        onPress={() => { setFailed(false); void Linking.openURL(link.href).catch(() => setFailed(true)); }}>
        <Text numberOfLines={2} style={{ ...small, flex: 1, color: colors.brand.accent, textDecorationLine: "underline" }}>
          {event.source_label || link.href}
        </Text>
        <Ico name="arrow-right" color={colors.brand.accent} size={15} />
      </Pressable> : <Text style={{ ...small, flex: 1 }}>{event.source_label || (!/^\w+:/.test(event.source) ? event.source : "")}</Text>}
    </View>
    {failed ? <Text style={small}>{t("holiday_spotlight.link_error")}</Text> : null}
    <Text numberOfLines={2} style={small}>
      {event.organizer_name ? t("holiday_spotlight.organizer", { name: event.organizer_name }) + " · " : ""}
      {event.status === "tentative" ? t("holiday_spotlight.checked", { date: verified }) : t("holiday_spotlight.verified", { date: verified })}
    </Text>
  </View>;
}
