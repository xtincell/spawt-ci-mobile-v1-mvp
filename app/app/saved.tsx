import { MotionPressable, MotionView } from "../src/motion";
import { editorialColors } from "../src/theme/tokens";
import { useEffect, useRef, useState } from "react";
import { Alert, ScrollView, Share, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import * as Crypto from "expo-crypto";
import { usePlaces } from "../src/lib/use-places";
import { useTheme } from "../src/theme/ThemeProvider";
import { useSpawterStore } from "../src/store/spawter-store";
import { useOutings, useOutingsStore } from "../src/store/outings-store";
import { useCrewStore } from "../src/store/crew-store";
import { useFlag } from "../src/store/feature-flags";
import { useMenuItems } from "../src/lib/use-menu-items";
import { listShareUrl, discardRejectedOutings, type MenuItem, type PersonalListItem } from "../src/lib/outings";
import { DataLoadNotice } from "../src/components/DataLoadNotice";
import { SavedHeader, SavedEmpty, SavedTabs, SavedTarget, SavedControl, SavedEditor, s as layout } from "../src/components/SavedPanels";
import { DishRatingButton } from "../src/components/DishRatingButton";
import { dishVisual, visualDish } from "../src/lib/dish-visual";
import { OutingActions } from "../src/components/OutingActions";
import { holidayDateLabel, holidayTimeLabel } from "../src/components/HolidayCalendar";
import { useHolidayEvents } from "../src/store/holiday-events-store";
import { holidayDay, holidaySelectionChanged } from "../src/lib/holiday-season";
import { SavedItemRow } from "../src/components/SavedItemRow";
import { placeDisplayName } from "../src/lib/place-name";
import { Ico } from "../src/components/primitives/Ico";


// Lire les éléments de la liste avant de les croiser avec le catalogue :
// une adresse absente du cache ne doit jamais disparaître du vote en silence.
function votePlaces(items: PersonalListItem[], dishes: MenuItem[], holidays: ReturnType<typeof useHolidayEvents>) {
  const ids = new Set<string>();
  for (const item of items) {
    if (item.event_id) {
      if (holidays.status !== "ready") return null;
      const event = holidays.events.find(e => e.id === item.event_id);
      const day = item.event_selected_on ?? (item.event_starts_at ? holidayDay(item.event_starts_at) : null);
      // Les événements annulés, complets ou replanifiés restent lisibles dans la liste.
      if (event?.status !== "confirmed" || event.program || !event.place_id || !day || day < holidayDay(new Date())
        || Date.parse(event.ends_at ?? event.starts_at) <= Date.now()
        || holidaySelectionChanged(event, day, item.event_starts_at)
        || (item.event_place_id && item.event_place_id !== event.place_id)) continue;
      ids.add(event.place_id);
    } else if (item.place_id) ids.add(item.place_id);
    else {
      const dish = dishes.find(d => d.id === item.menu_item_id);
      if (!dish) return null;
      if (dish.is_published) ids.add(dish.place_id);
    }
  }
  return [...ids];
}

export default function SavedScreen() {
  const theme = useTheme(); const { t } = useTranslation(); const router = useRouter();
  const params = useLocalSearchParams<{ addPlace?: string; addDish?: string; list?: string }>();
  const owner = useSpawterStore(s => s.spawter);
  const savedUnavailable = useSpawterStore(s => s.savedUnavailable);
  const refreshSaved = useSpawterStore(s => s.refreshSaved);
  const savedIds = useSpawterStore(s => s.savedPlaceIds);
  const { places, loading, failed, reload } = usePlaces();
  const menu = useMenuItems(); const outings = useOutings();
  const holidays = useHolidayEvents();
  const crewEnabled = useFlag("mode-crew");
  const socialEnabled = useFlag("beta-social");
  const [selected, setSelected] = useState<string | null>(params.list ?? null);
  useEffect(() => { if (params.list) setSelected(params.list); }, [params.list]);
  const [editor, setEditor] = useState(false); const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const activeList = outings.snapshot.lists.find(l => l.id === selected);
  const listItems = outings.snapshot.items.filter(i => i.list_id === selected);
  const savedEvents = (selected ? listItems : outings.snapshot.items).filter(item => item.event_id);
  const saved = places.filter(p => selected ? listItems.some(i => i.place_id === p.id) : (outings.pendingPlaces[p.id] ?? (savedIds.has(p.id) || outings.snapshot.items.some(i => i.place_id === p.id))));
  const dishes = outings.snapshot.dishes.filter(d => !selected || listItems.some(i => i.menu_item_id === d.id))
    .map(d=>d.is_published ? menu.items.find(row=>row.id===d.id && row.place_id===d.place_id && row.is_published) ?? d : d);
  const canVote = !!(crewEnabled && socialEnabled && owner && activeList);
  const voteIds = canVote ? votePlaces(listItems, dishes, holidays) : [];
  const missingPlace = !voteIds || voteIds.some(id => !places.some(p => p.id === id));
  const voteKey = canVote && !missingPlace && !loading && !outings.loading && !outings.failed && voteIds?.length
    ? JSON.stringify([owner?.id, selected, ...voteIds]) : null;
  const currentVote = useRef<string | null>(null);
  useEffect(() => {
    currentVote.current = voteKey;
    return () => { currentVote.current = null; };
  }, [voteKey]);
  const adding = Boolean(params.addPlace || params.addDish);
  const addDish = params.addDish ? menu.items.find(d => d.id === params.addDish) ?? outings.snapshot.dishes.find(d => d.id === params.addDish) : undefined;
  const addPlace = params.addPlace ? places.find(p => p.id === params.addPlace) : undefined;
  const button = { minHeight: 44, justifyContent: "center" as const, paddingHorizontal: theme.spacing.sm, paddingVertical: theme.spacing.xs };
  const ink = { ...theme.typography.preset.body, color: theme.colors.brand.accent };
  async function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try { await fn(); } catch { Alert.alert(t("outings.failed")); } finally { lock.current = false; setBusy(false); }
  }
  async function selectList(id: string | null) {
    setSelected(id); if (!adding || !id) return;
    if (params.addDish && !addDish) throw new Error("dish_unavailable");
    await outings.perform("list_add", { list_id: id, ...(params.addDish ? { menu_item_id: params.addDish } : { place_id: params.addPlace }) }, addDish);
    router.setParams({ addPlace: undefined, addDish: undefined, list:id });
  }
  async function shareList() {
    if (!activeList) return;
    if (!activeList.share_token) await outings.perform("list_share", { list_id: activeList.id, enabled: true });
    if (useOutingsStore.getState().owner !== owner?.id || useSpawterStore.getState().spawter?.id !== owner?.id) return;
    const token = useOutingsStore.getState().snapshot.lists.find(l => l.id === activeList.id)?.share_token;
    if (!token) { Alert.alert(t("outings.pending")); return; }
    await Share.share({ message: `${activeList.title}\n${listShareUrl(token)}` });
  }
  async function sendToCrew() {
    if (!owner || !voteKey || !voteIds?.length) return;
    const current = () => currentVote.current === voteKey && useSpawterStore.getState().spawter?.id === owner.id;
    if (!current()) return;
    const self = { id: owner.id, display_name: owner.display_name ?? "", avatar_url: owner.avatar_url ?? null };
    const activeSession = () => {
      const { session, self: member } = useCrewStore.getState();
      return session && member?.id === owner.id && ["open", "voting"].includes(session.status)
        && Date.parse(session.expires_at) > Date.now() ? session.id : null;
    };
    let sessionId = activeSession();
    if (sessionId) await useCrewStore.getState().refresh();
    else sessionId = (await useCrewStore.getState().start(self))?.session_id ?? null;
    const ready = () => current() && sessionId && activeSession() === sessionId && !useCrewStore.getState().offline;
    const has = (id: string) => useCrewStore.getState().proposals.some(p => p.session_id === sessionId && p.place_id === id);
    for (const id of voteIds) {
      if (!ready()) { if (current()) Alert.alert(t("crew.launch_failed")); return; }
      if (has(id)) continue;
      const p = places.find(p => p.id === id)!;
      const result = await useCrewStore.getState().propose({ id, name: p.name, neighborhood: p.location.neighborhood }).catch(() => "error");
      if (result !== "ok" && result !== "duplicate") {
        if (current()) Alert.alert(t("betaSocial.decider.missing", { place: p.name }));
        return;
      }
    }
    if (!current()) return;
    await useCrewStore.getState().refresh();
    if (!current()) return;
    if (!ready() || !voteIds.every(has)) { Alert.alert(t("betaSocial.decider.incomplete")); return; }
    router.push(`/crew/${sessionId}` as never);
  }
  const sectionTitle = layout.section;
  const hasItems = saved.length > 0 || dishes.length > 0 || savedEvents.length > 0;
  const empty = !hasItems && !loading && !outings.loading && !failed && !outings.failed && !savedUnavailable;
  const newList = () => {setEditing(null);setEditor(true);};
  return <SafeAreaView testID="saved-screen" edges={["top","bottom"]} style={layout.screen}>
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: theme.spacing["2xl"] }}>
      <SavedHeader busy={busy} adding={adding} onNew={newList} onBack={()=>router.canGoBack()?router.back():router.replace("/")}/>
      {!hasItems && <DataLoadNotice loading={loading || outings.loading} failed={failed || outings.failed} onRetry={() => { void reload(); void outings.refresh(); }} />}
      {addDish ? <SavedTarget title={addDish.name} detail={addDish.place_name} visual={dishVisual(addDish.place_id,visualDish(addDish))}/> :
        addPlace ? <SavedTarget title={placeDisplayName(addPlace)} detail={addPlace.location.neighborhood} photo={addPlace.cover_photo_url}/> : null}
      <SavedTabs lists={outings.snapshot.lists} selected={selected} busy={busy} adding={adding}
        onSelect={id=>void run(()=>selectList(id))}/>
      {activeList && !adding ? <MotionView preset="fade" replayKey={activeList.id} style={layout.form}>
        <Text style={{fontFamily:"Fraunces-BoldItalic",fontSize:24,lineHeight:28,color:editorialColors.forest}}>{activeList.title}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap:8 }}>
          <SavedControl icon="share" accent label={t("outings.share")} busy={busy} onPress={()=>void run(shareList)}/>
          <SavedControl icon="pencil" label={t("outings.edit_list")} busy={busy} onPress={()=>{setEditing(activeList.id);setEditor(true);}}/>
          {canVote && !missingPlace && !!voteIds?.length &&
            <SavedControl icon="users" testID="saved-vote" busy={busy||!voteKey} onPress={()=>void run(sendToCrew)}
              label={t(activeList.holiday_season?"holidays.choose_places":"outings.crew")}/>}
          {activeList.share_token ? <SavedControl icon="lock" label={t("outings.revoke")} busy={busy}
            onPress={()=>void run(()=>outings.perform("list_share",{list_id:activeList.id,enabled:false}))}/> : null}
        </View>
        {canVote && missingPlace && !loading && !outings.loading && holidays.status !== "loading" ?
          <Text accessibilityRole="alert" style={{ ...theme.typography.preset.small, color: theme.colors.text.secondary }}>{t("betaSocial.decider.incomplete")}</Text> : null}
      </MotionView> : null}
      {!adding && empty ? <SavedEmpty list={!!activeList}/> : null}
      {!adding && hasItems && <MotionView preset="fade" replayKey={selected ?? "all"} style={{ gap: 16 }}>
        {savedEvents.length > 0 ? <Text accessibilityRole="header" style={sectionTitle}>{t("holidays.saved_events")}</Text> : null}
        {savedEvents.map(event => {
          const current = holidays.events.find(row => !row.program && row.id === event.event_id);
          const day = event.event_selected_on ?? (event.event_starts_at ? holidayDay(event.event_starts_at) : null);
          const date = !day ? null : event.event_starts_at && holidayDay(event.event_starts_at) === day
            ? holidayTimeLabel(event.event_starts_at) : holidayDateLabel(day);
          let availability: string | null = null;
          if (holidays.status === "ready") {
            if (!current && (!day || day >= holidayDay(new Date()))) availability = t("holidays.event_unavailable");
            else if (current?.status === "cancelled" || current?.status === "sold_out") {
              availability = t("holidays.status." + current.status);
            } else if (current && day && holidaySelectionChanged(current, day, event.event_starts_at)) {
              availability = t("holidays.date_changed");
            } else if (current?.status === "tentative") availability = t("holidays.status.tentative");
          }
          return (
            <SavedItemRow key={event.id} testID={"saved-event-" + event.event_id} kind="event" title={event.event_title ?? t("holidays.event_unavailable")}
              context={[date, availability].filter(Boolean).join(" · ") || null}
              photo={event.event_image_url ?? null}
              open={() => router.push({ pathname: "/fetes/[id]", params: { id: event.event_id, ...(day ? { day } : {}) } } as never)}>
              <MotionPressable accessibilityRole="button" style={button} onPress={() => void run(async () => {
                const list = outings.snapshot.lists.find(item => item.id === event.list_id);
                if (list?.holiday_season == null) return;
                await outings.perform("holiday_remove", { list_id: list.id, holiday_season: list.holiday_season, event_id: event.event_id });
              })}><Text style={ink}>{t("outings.remove_from_list")}</Text></MotionPressable>
            </SavedItemRow>
          );
        })}
        {saved.length > 0 ? <Text accessibilityRole="header" style={sectionTitle}>{t("outings.saved_addresses")}</Text> : null}
        {saved.map(place => <SavedItemRow key={place.id} testID={`saved-place-${place.id}`} kind="place"
          title={placeDisplayName(place)} context={place.location.neighborhood} photo={place.cover_photo_url || place.gallery_urls?.[0] || null}
          bookmark={<OutingActions placeId={place.id} name={placeDisplayName(place)} onHomeCard/>}
          open={() => router.push(`/place/${place.id}` as never)}>
          <OutingActions placeId={place.id} full hideBookmark />
          {selected ? <MotionPressable accessibilityRole="button" style={button} onPress={() => void run(() => outings.perform("list_remove", {list_id: selected, place_id: place.id}))}><Text style={ink}>{t("outings.remove_from_list")}</Text></MotionPressable> : null}
        </SavedItemRow>)}
        {dishes.length > 0 ? <Text accessibilityRole="header" style={sectionTitle}>{t("outings.saved_dishes")}</Text> : null}
        {dishes.map(dish => <SavedItemRow key={dish.id} testID={`dish-${dish.id}`} kind="dish"
          bookmark={dish.is_published?<OutingActions placeId={dish.place_id} name={dish.name} dish={dish} onHomeCard/>:null}
          title={dish.name} context={dish.place_name} visual={dishVisual(dish.place_id,visualDish(dish))}
          price={dish.price_xof === null ? t("outings.price_unknown") : t("outings.price", {price: dish.price_xof.toLocaleString("fr-FR")})}
          note={dish.is_published ? t("outings.observed", {date: dish.observed_on.split("-").reverse().join("/")}) : t("outings.retired")}
          open={() => router.push({pathname: "/place/[id]", params: {id: dish.place_id, tab: "menu", dish: dish.id}} as never)}>
          {dish.is_published ? <OutingActions placeId={dish.place_id} dish={dish} hideBookmark /> :
            <MotionPressable accessibilityRole="button" style={button} onPress={() => void run(() => outings.perform("unsave", {menu_item_id: dish.id}))}><Text style={ink}>{t("outings.remove_dish")}</Text></MotionPressable>}
          {!dish.is_published && <DishRatingButton key={(owner?.id ?? "") + dish.id} owner={owner?.id} dishId={dish.id} placeId={dish.place_id} placeName={dish.place_name} name={dish.name} published={false} />}
          {selected ? <MotionPressable accessibilityRole="button" style={button} onPress={() => void run(() => outings.perform("list_remove", {list_id: selected, menu_item_id: dish.id}))}><Text style={ink}>{t("outings.remove_from_list")}</Text></MotionPressable> : null}
        </SavedItemRow>)}
      </MotionView>}
      {savedUnavailable ? <View><Text accessibilityRole="alert" style={{ ...theme.typography.preset.small, color: theme.colors.text.secondary }}>{t("saved.unavailable")}</Text><MotionPressable accessibilityRole="button" accessibilityLabel={t("saved.retry")} style={button} onPress={() => void refreshSaved().catch(() => undefined)}><Text style={ink}>{t("saved.retry")}</Text></MotionPressable></View> : null}
      {outings.pending > 0 ? <View testID="saved-sync-status" style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.xs }}>
        <Ico name="clock" size={16} color={theme.colors.text.secondary} />
        <Text accessibilityLiveRegion="polite" style={{...theme.typography.preset.small, flex: 1, color: theme.colors.text.secondary}}>{t("outings.pending")}</Text>
      </View> : null}
      {outings.rejected > 0 ? <View><Text style={ink}>{t("outings.rejected")}</Text><MotionPressable accessibilityRole="button" style={button} onPress={() => void run(async () => { if (owner) await discardRejectedOutings(owner.id); await outings.refresh(); })}><Text style={ink}>{t("outings.dismiss_rejected")}</Text></MotionPressable></View> : null}
      {hasItems && (failed || outings.failed) && <DataLoadNotice loading={false} failed onRetry={() => { void reload(); void outings.refresh(); }} />}
      <MotionPressable style={layout.feedback} accessibilityRole="button"
        onPress={() => router.push({ pathname: "/support", params: { context: activeList ? "liste:"+activeList.id : "envies" } } as never)}>
        <Ico name="bell" size={15} color={editorialColors.quiet}/>
        <Text style={[layout.counter,{flexShrink:1,color:editorialColors.quiet}]}>{t("outings.feedback")}</Text>
      </MotionPressable>
    </ScrollView>
    {editor && <SavedEditor editing={!!editing} initial={editing?activeList?.title??"":""}
      kind={editing?activeList?.occasion??"autre":"autre"} busy={busy} onClose={()=>setEditor(false)}
      onSubmit={(title,occasion)=>void run(async()=>{
        const id=editing??Crypto.randomUUID();
        await outings.perform(editing?"list_rename":"list_create",{list_id:id,title,occasion});
        setEditor(false);
        await selectList(id);
      })}
      onDelete={()=>{if(editing)Alert.alert(t("outings.delete_list"),t("outings.delete_keeps_saves"),[
        {text:t("common.cancel"),style:"cancel"},
        {text:t("outings.delete_list"),style:"destructive",onPress:()=>void run(async()=>{
          await outings.perform("list_delete",{list_id:editing});setSelected(null);setEditor(false);
        })},
      ]);}}/>}
  </SafeAreaView>;
}
