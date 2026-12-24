import { useEffect, useRef, useState } from "react";
import { Alert, Image, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useTranslation } from "react-i18next";
import { randomUUID } from "expo-crypto";
import { useTheme } from "../src/theme/ThemeProvider";
import { useSpawterStore } from "../src/store/spawter-store";
import { useVacation } from "../src/store/vacation-store";
import { useVacationEvents } from "../src/lib/vacation-events";
import { listAnnouncements } from "../src/lib/announcements";
import { canPlan, directoryIdeas, newActivity, dayField, festiveBadges, fromEvent, isInRange, putActivity, type Activity, type Vacation } from "../src/lib/vacation";
import { HOLIDAY_DAYS, HOLIDAY_START, holidayDay } from "../src/lib/holiday-season";
import { mokaSays } from "../src/lib/moka-says";
import { Action, confirmChange, Pictogram, Rise, shortDate } from "../src/components/fetes/Controls";
import { ActivitySheet, PeriodSheet } from "../src/components/fetes/Edit";
import { Agenda } from "../src/components/fetes/Agenda";
import { Ideas } from "../src/components/fetes/Ideas";
import { Badges, BadgeMoment } from "../src/components/fetes/Badges";
import { CatMarkBadge } from "../src/components/brand/CatMark";

type Params = { tab?: string; day?: string; eventId?: string; articleId?: string; idea?: string };
type Tab = "calendar" | "ideas" | "badges";

// Le cadre impose le format de la couverture. Sur Android, une image locale
// garde sinon sa hauteur intrinsèque dans la zone de défilement.
function VacationCover({ guest = false }: { guest?: boolean }) {
  const { radius } = useTheme();
  return <View style={{ width: "100%", aspectRatio: guest ? 2 : 2.7, overflow: "hidden",
    borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg,
    borderBottomLeftRadius: guest ? 0 : radius.lg, borderBottomRightRadius: guest ? 0 : radius.lg }}>
    <Image testID="vacation-cover" source={require("../assets/editorial/vacances-abidjan.jpg")}
      resizeMode="cover" accessible={false} style={{ width: "100%", height: "100%" }} />
  </View>;
}

export default function VacationScreen() {
  const owner = useSpawterStore(s => s.spawter?.id ?? "");
  const params = useLocalSearchParams<Params>();
  if (!owner) return <GuestTrip params={params} />;
  return <Trip key={JSON.stringify([owner, params.eventId, params.day, params.tab, params.articleId, params.idea])} owner={owner} params={params} />;
}

function GuestTrip({ params }: { params: Params }) {
  const { t } = useTranslation();
  const { colors, typography: { preset }, spacing, radius, elevation } = useTheme();
  const router = useRouter();
  const welcome = "/(onboarding)/bienvenue" as Href;
  const challenges = params.tab === "badges";
  const planning = !!params.eventId || !!(params.articleId && params.idea);
  const title = challenges ? t("vacancesPlus.festive") : planning ? t("vacancesPlus.planTitle") : t("vacancesPlus.title");
  const reason = challenges ? t("vacancesPlus.loginChallenges") : planning ? t("vacancesPlus.loginPlan") : t("vacancesPlus.login");
  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface.editorial }}>
    <View style={{ alignItems: "flex-start", paddingHorizontal: spacing.base }}>
      <Action icon="back" plain label={t("holidays.back")} onPress={() => router.canGoBack() ? router.back() : router.replace(welcome)} />
    </View>
    <ScrollView contentContainerStyle={{ padding: spacing.base }}>
      <Rise>
        <View style={{ ...elevation.md, backgroundColor: colors.surface.raised, borderRadius: radius.lg }}>
          <VacationCover guest />
          <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.md }}>
            <CatMarkBadge pose={challenges ? "celebration" : "carte"} size={88}
              style={{ marginTop: -44, borderColor: colors.surface.raised, borderWidth: 4 }} />
            <Text accessibilityRole="header" style={{ ...preset.h1, color: colors.brand.deep }}>{title}</Text>
            <Text style={{ ...preset.body, color: colors.text.secondary }}>{reason}</Text>
            <Action primary label={t("vacancesPlus.signIn")} onPress={() => router.push(welcome)} />
          </View>
        </View>
      </Rise>
    </ScrollView>
  </SafeAreaView>;
}

function Trip({ owner, params }: { owner: string; params: Params }) {
  const { t } = useTranslation();
  const { colors, typography: { preset }, spacing, radius } = useTheme();
  const router = useRouter();
  const { plan, save, retry, status, resolve } = useVacation(owner);
  const feed = useVacationEvents();
  const rows = useSpawterStore(s => s.spawts);
  const [tab, setTab] = useState<Tab>(params.tab === "badges" || params.tab === "ideas" ? params.tab : "calendar");
  const [selected, select] = useState(() => dayField.safeParse(params.day).data ?? holidayDay(new Date()));
  const [period, setPeriod] = useState(false);
  const [draft, edit] = useState<Activity | null>(null);
  const [earned, setEarned] = useState<ReturnType<typeof festiveBadges>>([]);
  const [linked, setLinked] = useState(!!params.eventId);
  const [ideaState, setIdeaState] = useState<"idle"|"loading"|"failed"|"missing">(
    !params.eventId && params.articleId && params.idea ? "loading" : "idle"
  );
  const scroll = useRef<ScrollView>(null);
  const day = plan && !isInRange(plan, selected) ? plan.start : selected;
  const badges = plan ? festiveBadges(plan, rows, owner) : [];
  const target = feed.events.find(e => e.source === "holiday" && e.id === params.eventId);
  const valid = !!target && !!params.day && canPlan(target, params.day);
  useEffect(() => {
    if (!linked || !plan || !valid || !target || !params.day) return;
    const source = target.program ? "personal" : target.source;
    const existing = plan.items.find(i => i.source === source && i.sourceId === target.id && i.day === params.day);
    edit(existing ?? fromEvent(randomUUID(), target, params.day));
    setLinked(false);
  }, [linked, plan, target, valid, params.day]);

  // Un lien du répertoire transmet un libellé public. Le relire dans la publication
  // avant de proposer un brouillon évite d'inventer une offre ou un créneau.
  useEffect(() => {
    if (ideaState !== "loading" || !owner || !plan || !params.articleId || !params.idea) return;
    let active = true;
    void listAnnouncements(params.articleId).then(articles => {
      if (!active) return;
      const idea = directoryIdeas(articles).find(entry => entry.articleId === params.articleId && entry.title === params.idea);
      if (!idea) { setIdeaState("missing"); return; }
      const existing = plan.items.find(a => a.source === "article" && a.sourceId === idea.articleId &&
        a.title === idea.title && a.day === day);
      edit(existing ?? { ...newActivity(randomUUID(), day), source: "article", sourceId: idea.articleId, title: idea.title });
      setIdeaState("idle");
    }).catch(() => { if (active) setIdeaState("failed"); });
    return () => { active = false; };
  }, [day, ideaState, owner, params.articleId, params.idea, plan]);

  function show(next: Tab) {
    setIdeaState("idle");
    setTab(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  function commit(next: Vacation) {
    const won = festiveBadges(next, rows, owner).filter(b => b.done && !badges.some(old => old.id === b.id && old.done));
    save(next);
    edit(null);
    setPeriod(false);
    show("calendar");
    if (won.length) setEarned(won);
    else mokaSays(t("vacancesPlus.saved"), "confiance");
  }
  function saveActivity(item: Activity, extend: boolean) {
    if (!plan) return;
    try {
      const next = putActivity(extend ? { ...plan, start: item.day < plan.start ? item.day : plan.start,
        end: item.day > plan.end ? item.day : plan.end } : plan, item);
      select(item.day);
      commit(next);
    } catch { Alert.alert(t("vacancesPlus.cannotSave")); }
  }
  const back = () => router.canGoBack() ? router.back() : router.replace("/(tabs)" as Href);
  const note = { ...preset.small, color: colors.text.secondary };
  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface.base }}>
    <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.base, gap: spacing.sm }}>
      <Action icon="back" plain label={t("holidays.back")} onPress={back} />
      <Text accessibilityRole="header" style={{ ...preset.h1, flex: 1, color: colors.text.primary }}>{t("vacancesPlus.title")}</Text>
    </View>
    {!plan ? <Text style={{ ...note, padding: spacing.base }}>{t("holidays.loading")}</Text> : <>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: spacing.base, paddingTop: spacing.sm, gap: spacing.md, paddingBottom: spacing.xl }}>
        {tab === "calendar" ? <VacationCover /> : null}
        <View accessibilityRole="tablist" style={{ flexDirection: "row", backgroundColor: colors.surface.paper,
          padding: spacing.xs, borderRadius: radius.base }}>
          {(["calendar", "ideas", "badges"] as const).map(section =>
            <Action segment key={section} testID={"trip-" + section} icon={section} selected={tab === section}
              label={t("vacancesPlus.tab." + section)} onPress={() => show(section)} />)}
        </View>
        {tab === "calendar" ? <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <Pictogram name="calendar" color={colors.brand.deep} />
          <Text style={{ ...preset.data, fontSize: 13, flex: 1, color: colors.text.primary }}>
            {shortDate(plan.start)} – {shortDate(plan.end)}
          </Text>
          <Action plain testID="trip-dates" icon="edit" label={t("vacancesPlus.period")} onPress={() => setPeriod(true)} />
        </View> : null}
        {status === "conflict" ? <View style={{ gap: spacing.sm }}>
          <Text style={note}>{t("vacancesPlus.sync.conflict")}</Text>
          {[false, true].map(remote => <Action key={String(remote)} label={t(remote ? "vacancesPlus.remote" : "vacancesPlus.device")}
            onPress={() => confirmChange(t("vacancesPlus.confirm"), t("vacancesPlus.replace"),
              t("vacancesPlus.validate"), t("common.cancel"), () => resolve(remote))} />)}
        </View> : null}
        {feed.offline ? <Text style={note}>{t("holidays.offline")}</Text> : null}
        {linked && !valid ? <View>
          <Text accessibilityLiveRegion="polite" style={note}>{t(feed.loading ? "holidays.loading" : "holidays.event_unavailable")}</Text>
          {feed.failed ? <Action label={t("holidays.retry")} onPress={feed.retry} /> : null}
        </View> : null}
        {ideaState === "failed" || ideaState === "missing" ? <View>
          <Text accessibilityLiveRegion="polite" style={note}>
            {t(ideaState === "failed" ? "vacancesPlus.ideasUnavailable" : "holidays.event_unavailable")}</Text>
          {ideaState === "failed" ? <Action label={t("holidays.retry")} onPress={()=>setIdeaState("loading")}/> : null}
        </View> : null}
        {ideaState === "loading" ? <Text style={note}>{t("common.loading")}</Text> : <Rise key={tab}>
          {tab === "calendar" ? <Agenda plan={plan} day={day} pick={select} edit={edit}
            period={() => setPeriod(true)} ideas={() => show("ideas")} events={feed.events} /> :
            tab === "ideas" ? <Ideas day={day} edit={edit} plan={plan} feed={feed} /> :
            <Badges badges={badges} onPlan={() => {
              if (isInRange(plan, HOLIDAY_START)) select(HOLIDAY_START);
              else if (!HOLIDAY_DAYS.includes(day)) setPeriod(true);
              show("calendar");
            }} />}
        </Rise>}
      </ScrollView>
      <View style={{ borderTopWidth: 1, borderColor: colors.border.subtle, paddingHorizontal: spacing.base,
        paddingVertical: spacing.xs, flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 38 }}>
        <Text style={{ ...note, flex: 1 }}>{t("vacancesPlus.sync." + status)}</Text>
        {status === "local" || status === "session" || status === "cloudOnly" ?
          <Action plain label={t("holidays.retry")} onPress={retry} /> : null}
      </View>
      {period ? <PeriodSheet plan={plan} close={() => setPeriod(false)} onSave={next => {
        if (!isInRange(next, selected)) select(next.start);
        commit(next);
      }} /> : null}
      {draft ? <ActivitySheet initial={draft} plan={plan} events={feed.events} close={() => edit(null)}
        onSave={saveActivity} onRemove={item => commit({ ...plan, items: plan.items.filter(a => a.id !== item.id) })} /> : null}
      {earned.length ? <BadgeMoment earned={earned} open={() => { setEarned([]); show("badges"); }}
        close={() => setEarned([])} /> : null}
    </>}
  </SafeAreaView>;
}
