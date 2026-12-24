import { MotionView } from "../../motion";
import { useEffect, useState } from "react";
import { Image, ScrollView, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useRouter, type Href } from "expo-router";
import { randomUUID } from "expo-crypto";
import { useTheme } from "../../theme/ThemeProvider";
import { usePlaces } from "../../lib/use-places";
import { listAnnouncements, type Announcement } from "../../lib/announcements";
import { useContentRevision } from "../../lib/content-sync";
import { useSpawterStore } from "../../store/spawter-store";
import { useOutings } from "../../store/outings-store";
import { HOLIDAY_DAYS, holidayDay, sessionClock } from "../../lib/holiday-season";
import { canPlan, directoryIdeas, eventDays, fromEvent, newActivity, searchable, xof, type Activity, type EventIdea, type Vacation } from "../../lib/vacation";
import type { useVacationEvents } from "../../lib/vacation-events";
import { CalendarLine } from "./Affiche";
import { CatMark } from "../brand/CatMark";
import { Action, Field, shortDate } from "./Controls";

type Source = "agenda" | "places" | "articles" | "saved";
interface Idea {
  id: string;
  title: string;
  subtitle: string;
  image?: string | null | undefined;
  link: Href;
  activity?: () => Activity;
  existing?: Activity | undefined;
  day?: string;
  session?: { event: EventIdea; price: string };
}
export function Ideas({ day, plan, feed, edit }: {
  day: string; plan: Vacation; feed: ReturnType<typeof useVacationEvents>; edit: (a: Activity) => void;
}) {
  const { t } = useTranslation();
  const { colors, typography: { preset }, radius, spacing } = useTheme();
  const router = useRouter();
  const { snapshot } = useOutings();
  const savedPlaces = useSpawterStore(s => s.savedPlaceIds);
  const [tab, setTab] = useState<Source>(feed.seasonal || feed.events.length ? "agenda" : "places");
  const places = usePlaces(tab === "places" || tab === "saved");
  const [articles, setArticles] = useState<Announcement[]>([]);
  const [status, setStatus] = useState<"loading" | "failed" | "ready">("loading");
  const [refresh, setRefresh] = useState(0);
  const revision = useContentRevision();
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(8);
  useEffect(() => {
    if (tab !== "articles") return;
    let active = true;
    setStatus("loading");
    void listAnnouncements().then(data => {
      if (active) { setArticles(data); setStatus("ready"); }
    }).catch(() => { if (active) setStatus("failed"); });
    return () => { active = false; };
  }, [tab, revision, refresh]);
  const today = holidayDay(new Date());
  function eventCard(event: EventIdea, selected: string): Idea {
    const item = fromEvent("preview", event, selected);
    const existing = plan.items.find(a => a.source === item.source && a.sourceId === event.id && a.day === selected);
    const price = event.adult_xof == null ? event.price_label || t("holidays.price_pending") : event.adult_xof === 0 ?
      t("holidays.free") : t("holidays.adult_price", { price: xof(event.adult_xof) });
    return { id: event.id, title: event.title, image: event.image_url, existing, day: selected, session: { event, price },
      subtitle: [shortDate(selected), item.time ?? t("vacancesPlus.unknownTime"), event.places.name, price,
        event.status !== "confirmed" ? t("holidays.status." + event.status) : null].filter(Boolean).join(" · "),
      link: event.source === "holiday" ? { pathname: "/fetes/[id]", params: { id: event.id, day: selected } } as Href :
        ("/place/" + event.place_id) as Href,
      ...(canPlan(event, selected) ? { activity: () => fromEvent(randomUUID(), event, selected) } : {}) };
  }
  const saved = tab === "saved";
  const permitVenues = saved || tab === "places";
  const ideas: Idea[] = [];
  if (tab === "agenda") {
    for (const event of feed.events) {
      const days = eventDays(event).filter(d => d >= today);
      const selected = days.includes(day) ? day : days[0];
      if (selected && canPlan(event, selected)) ideas.push(eventCard(event, selected));
    }
    ideas.sort((a, b) => Number(b.day === day) - Number(a.day === day));
  }
  if (saved) {
    for (const item of snapshot.items) {
      if (!item.event_id || !item.event_starts_at) continue;
      const event = feed.events.find(e => e.id === item.event_id && e.source === "holiday");
      const selected = item.event_selected_on ?? holidayDay(item.event_starts_at);
      if (event && eventDays(event).includes(selected)) ideas.push(eventCard(event, selected));
      else ideas.push({ id: item.event_id, title: item.event_title ?? t("holidays.event_unavailable"),
        subtitle: shortDate(selected) + " · " + t("vacancesPlus.warn.unverified"), image: item.event_image_url,
        link: { pathname: "/fetes/[id]", params: { id: item.event_id, day: selected } } as Href });
    }
  }
  if (permitVenues) for (const place of places.places) {
    if (saved && !savedPlaces.has(place.id)) continue;
    ideas.push({ id: place.id, title: place.name, image: place.cover_photo_url,
      subtitle: [place.location.neighborhood, place.location.city].filter(Boolean).join(" · "),
      link: ("/place/" + place.id) as Href,
      activity: () => ({ ...newActivity(randomUUID(), day), source: "place", sourceId: place.id,
        title: place.name.slice(0, 180), placeId: place.id, place: place.name.slice(0, 180) }) });
  }
  if (tab === "articles") for (const idea of directoryIdeas(articles)) {
    ideas.push({ id: idea.articleId + idea.title, title: idea.title,
      subtitle: t("vacancesPlus.unconfirmed"),
      link: ("/actualites/" + idea.articleId) as Href,
      activity: () => ({ ...newActivity(randomUUID(), day), source: "article", sourceId: idea.articleId,
        title: idea.title }) });
  }
  const query = searchable(search);
  const filtered = query ? ideas.filter(i => searchable(i.title + " " + i.subtitle).includes(query)) : ideas;
  const loading = (tab === "articles" && status === "loading") || (permitVenues && places.loading) ||
    (tab === "agenda" && feed.loading);
  const failed = (tab === "articles" && status === "failed") || (permitVenues && places.failed) ||
    (tab === "agenda" && feed.failed);
  const text = { ...preset.small, color: colors.text.secondary };
  return <>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
      {(["agenda", "articles", "saved", "places"] as const).map(source =>
        <Action key={source} label={t("vacancesPlus.sources." + source)} selected={source === tab}
          onPress={() => { setTab(source); setLimit(8); setSearch(""); }} />)}
    </ScrollView>
    {tab === "articles" && status === "ready" ? <Text style={text}>
      {t("vacancesPlus.newsHint", { count: filtered.length })}</Text> : null}
    {tab === "agenda" && feed.seasonal ? <Action icon="calendar" label={t("holidays.title")}
      onPress={() => router.push({ pathname: "/fetes", params: HOLIDAY_DAYS.includes(day) ? { day } : {} } as Href)} /> : null}
    {ideas.length || search ? <Field label={t("vacancesPlus.search")} value={search} update={value => {
      setSearch(value); setLimit(8);
    }} /> : null}
    {loading ? <Text style={text}>{t("holidays.loading")}</Text> : null}
    {failed ? <>
      <Text style={text}>{t("vacancesPlus.ideasUnavailable")}</Text>
      <Action label={t("holidays.retry")} onPress={() => { setRefresh(n => n + 1); feed.retry(); void places.reload(); }} />
    </> : null}
    {!loading && !failed && !filtered.length ? <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
      <CatMark pose="cherche" size={62} />
      <Text style={{ ...preset.body, color: colors.text.primary, flex: 1 }}>
        {t(search ? "vacancesPlus.emptySearch" : saved ? "vacancesPlus.emptySaved" : "vacancesPlus.emptyIdeas")}</Text>
    </View> : null}
    {filtered.length ? <MotionView preset="fade" replayKey={tab} style={{ gap: 12 }}>
      {filtered.slice(0, limit).map(i => <View key={i.id} style={{ gap: spacing.sm, paddingBottom: spacing.md,
        borderBottomColor: colors.border.subtle, borderBottomWidth: 1 }}>
        {i.session && i.day ? (
          <View style={{ overflow: "hidden", borderRadius: radius.lg, borderColor: colors.border.subtle, borderWidth: 1 }}>
            <CalendarLine day={i.day} time={sessionClock(i.session.event, i.day)}
              title={i.title} place={i.session.event.places.name} image={i.image} price={i.session.price}
              muted={i.session.event.status === "cancelled" || i.session.event.status === "sold_out"}
              status={i.session.event.status === "confirmed" ? null : t("holidays.status." + i.session.event.status)} />
          </View>
        ) : <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}>
          {i.image ? <Image source={{ uri: i.image }} resizeMode="cover"
            style={{ width: 84, height: 84, borderRadius: radius.md, backgroundColor: colors.surface.paper }} /> : null}
          <View style={{ flex: 1, gap: spacing.xs }}>
            <Text style={{ ...preset.h2, color: colors.text.primary }}>{i.title}</Text>
            <Text style={text} numberOfLines={3}>{i.subtitle}</Text>
          </View>
        </View>}
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <Action label={t(tab === "articles" ? "holidays.open_source" : "vacancesPlus.details")} onPress={() => router.push(i.link)} />
          {i.activity || i.existing ? <Action primary icon={i.existing ? "edit" : "plus"}
            label={t(i.existing ? "vacancesPlus.update" : "vacancesPlus.plan")}
            onPress={() => edit(i.existing ?? i.activity!())} /> : null}
        </View>
      </View>)}
    </MotionView> : null}
    {limit < filtered.length ? <Action label={t("vacancesPlus.next")} onPress={() => setLimit(limit + 8)} /> : null}
    {tab === "articles" ? <Action label={t("announcements.all")} onPress={() => router.push("/actualites" as Href)} /> : null}
  </>;
}
