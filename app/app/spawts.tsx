import { MotionPressable, MotionView } from "../src/motion";
import { editorialColors } from "../src/theme/tokens";
// Mes spawts affiche les dégustations privées du compte actif, y compris hors ligne.
import { useCallback, useMemo, useState } from "react";
import { FlatList, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";

import type { SpawtCheckin } from "../src/types/spawt";
import { isSupabaseConfigured } from "../src/lib/data-source";
import { hasPendingMutation } from "../src/lib/offline-queue";
import { journalEntry } from "../src/lib/tasting";
import { BETA_SOCIAL_FLAG } from "../src/lib/bande-social";
import { useFlag } from "../src/store/feature-flags";
import { usePlaces } from "../src/lib/use-places";
import { DataLoadNotice } from "../src/components/DataLoadNotice";

import { useSpawterStore } from "../src/store/spawter-store";
import { useMenuItems } from "../src/lib/use-menu-items";
import type { MenuItem } from "../src/lib/outings";
import type { Place } from "../src/types/place";
import { placeDisplayName } from "../src/lib/place-name";
import { JournalProducts } from "../src/components/JournalProducts";
import { VisitScores } from "../src/components/review/VisitProducts";
import { MokaPoseView } from "../src/components/MokaGuide";
import { PlaceMacaron } from "../src/components/place/PlaceMacaron";
import { cardShadow, miniShadow } from "../src/theme/cardShadow";
import { Ico } from "../src/components/primitives/Ico";

/** Date lisible en français, sans dépendance : `28 août 2026`. */
function dateLisible(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

export default function SpawtsScreen() {

  const router = useRouter();
  const { t } = useTranslation();

  const owner = useSpawterStore((s) => s.spawter?.id);
  const spawts = useSpawterStore((s) => s.spawts);
  const ordonnes = useMemo(() => spawts
    .filter(row => journalEntry(row, owner))
    .sort((a, b) => (b.checked_in_at ?? b.arrived_at).localeCompare(a.checked_in_at ?? a.arrived_at)),
    [spawts, owner],
  );
  const { places, loading, failed, reload } = usePlaces(ordonnes.length > 0);
  const placesById = useMemo(() => new Map(places.map(place => [place.id,place])),[places]);
  const add = () => router.push("/(tabs)/spawter");
  return <SafeAreaView edges={["top","bottom"]} style={s.page}>
    <View style={s.header}>
      <MotionPressable testID="journal-back" onPress={() => router.canGoBack() ? router.back() : router.replace("/(tabs)")}
        accessibilityRole="button" accessibilityLabel={t("common.back")} style={s.headerAction}>
        <Ico name="arrow-left" color={ink} size={23}/>
      </MotionPressable>
      <Text accessibilityRole="header" style={s.headerTitle}>{t("mes_spawts.title")}</Text>
      {ordonnes.length ? <MotionPressable testID="journal-add" accessibilityRole="button"
        accessibilityLabel={t("mes_spawts.add")} onPress={add}
        style={({pressed})=>[s.headerAction,{backgroundColor:gold,opacity:pressed?.75:1}]}>
        <Ico name="plus" color={ink} size={23}/>
      </MotionPressable> : <View style={s.headerAction}><Ico name="cookbook" color={ink} size={22}/></View>}
    </View>
    <DataLoadNotice loading={loading} failed={failed} onRetry={() => void reload()}/>
    {ordonnes.length ? <Visits key={owner} rows={ordonnes} places={placesById}/> : <FirstVisit add={add}/>}
  </SafeAreaView>;
}

const ink=editorialColors.forest, gold=editorialColors.sun;

function FirstVisit({add}:{add:()=>void}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { height, width } = useWindowDimensions();
  const size = Math.round(Math.max(116, Math.min(width*.46,height*.22,190)));
  return <ScrollView contentContainerStyle={s.list} testID="journal-empty">
    <View style={[cardShadow,s.paper]}>
      <View style={s.art}>
        <View style={s.privacy}>
          <Ico name="lock" size={15} color={ink}/>
          <Text style={s.privacyText}>{t("mes_spawts.privacy")}</Text>
        </View>
        <View style={{alignSelf:"center",justifyContent:"center",alignItems:"center"}}>
          <View style={{position:"absolute",width:size*.82,height:size*.82,borderRadius:size,backgroundColor:editorialColors.savedGold}}/>
          <MokaPoseView pose="carte" size={size}/>
        </View>
        <Text accessibilityRole="header" style={s.headline}>{t("mes_spawts.empty_title")}</Text>
      </View>
      <MotionView preset="rise" delay={35} style={{padding:18,gap:16}}>
        <Text style={s.body}>{t("mes_spawts.empty_body")}</Text>
        <MotionPressable testID="journal-add" accessibilityRole="button" onPress={add}
          style={({pressed})=>[s.button,{opacity:pressed?.87:1}]}>
          <Ico name="paw" size={20} color={gold}/>
          <Text style={s.buttonLabel}>{t("mes_spawts.add")}</Text>
          <Ico name="arrow-right" size={20} color={editorialColors.white}/>
        </MotionPressable>
      </MotionView>
    </View>
    <MotionPressable testID="journal-map" accessibilityRole="button" onPress={()=>router.push("/(tabs)/carte")}
      style={({pressed})=>[miniShadow,s.discover,{opacity:pressed?.82:1}]}>
      <View style={s.map}><Ico name="map" size={24} color={ink}/></View>
      <View style={{flex:1,gap:4}}>
        <Text style={s.explore}>{t("mes_spawts.explore")}</Text>
        <Text style={s.subtitle}>{t("mes_spawts.explore_action")}</Text>
      </View>
      <Ico name="arrow-right" size={20} color={ink}/>
    </MotionPressable>
  </ScrollView>;
}

function Visits({rows,places}:{ rows: SpawtCheckin[]; places: ReadonlyMap<string,Place> }) {
  const menu = useMenuItems();
  return <FlatList data={rows} keyExtractor={row=>row.id} contentContainerStyle={s.list}
    renderItem={({item})=><JournalRow item={item} place={places.get(item.place_id)} menu={menu.items}/>}/>;
}

// Relire la file au retour de la notation. Seules les lignes montées dont
// l'envoi attend encore sont vérifiées de nouveau pendant la consultation.
function usePending(item: SpawtCheckin) {
  const [status, setStatus] = useState<{ row: SpawtCheckin; pending: boolean }>();
  useFocusEffect(useCallback(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const check = async () => {
      const pending = await hasPendingMutation({ kind: "spawt_insert", row: item }).catch(() => true);
      if (!active) return;
      setStatus({ row: item, pending });
      if (pending) retry = setTimeout(() => void check(), 5000);
    };
    void check();
    return () => { active = false; clearTimeout(retry); };
  }, [item]));
  return status?.row === item ? status.pending : undefined;
}

function JournalRow({item,place,menu}:{item:SpawtCheckin;place:Place|undefined;menu:MenuItem[]}) {
  const { t } = useTranslation();
  const router = useRouter();
  const social = useFlag(BETA_SOCIAL_FLAG);
  const pending = usePending(item);
  const name = place ? placeDisplayName(place) : t("mes_spawts.place_unknown");
  const area = place?.location?.neighborhood || place?.location?.city;
  const date = dateLisible(item.checked_in_at);
  const rated = item.note_etoiles !== null;
  const published = rated && isSupabaseConfigured && pending === false;
  const status = [
    !rated && t("tasting.noReview"),
    !isSupabaseConfigured && t("tasting.local"),
    pending && t(rated ? "review.queued_title" : "tasting.pending"),
    published && t("tasting.rated"),
  ].filter(Boolean).join(" · ");
  const action = (id:string,label:string,onPress:()=>void,secondary=false) => (
    <MotionPressable testID={id+"-"+item.id} accessibilityRole="button" onPress={onPress}
      style={({pressed})=>[s.button,{flexGrow:1,backgroundColor:secondary?editorialColors.savedSoft:ink,opacity:pressed?.8:1,paddingHorizontal:14}]}>
      <Text style={[s.buttonLabel,{color:secondary?ink:editorialColors.white,fontSize:13}]}>{label}</Text>
      <Ico name={secondary?"pencil":"arrow-right"} size={16} color={secondary?ink:gold}/>
    </MotionPressable>
  );

  return <View style={[cardShadow,s.paper]}>
    <JournalProducts item={item} menu={menu} canOpen={!!place}/>
    <View style={s.details}>
      <View style={{flexDirection:"row",gap:8,alignItems:"center",flexWrap:"wrap"}}>
        <Text style={[s.subtitle,{flexGrow:1,color:ink,fontFamily:"Gotham-Bold"}]}>{date}</Text>
        {!!status && <View style={{flexDirection:"row",alignItems:"center",gap:4,flexShrink:1}}>
          <Ico name={pending?"clock":published?"check":rated?"cookbook":"lock"} size={14} color={ink}/>
          <Text testID={"journal-status-"+item.id} accessibilityLiveRegion="polite" style={s.subtitle}>{status}</Text>
        </View>}
      </View>
      <MotionPressable testID={"spawt-row-"+item.id} accessibilityRole="button" disabled={!place}
        onPress={() => router.push({ pathname:"/place/[id]",params:{id:item.place_id,ref:"direct"} })}
        style={({pressed})=>({minHeight:46,flexDirection:"row",gap:10,alignItems:"center",opacity:pressed?.82:1})}>
        {place?<PlaceMacaron key={place.id} place={place} size={42}/>:<Ico name="pin" color={ink} size={23}/>}
        <View style={{flex:1,gap:2}}>
          <Text style={s.place}>{name}</Text>
          {(area || item.is_verified) && <Text style={s.subtitle}>{[area,item.is_verified && t("mes_spawts.verified")].filter(Boolean).join(" · ")}</Text>}
        </View>
        {place && <View style={s.arrow}><Ico name="arrow-right" color={ink} size={18}/></View>}
      </MotionPressable>
      <VisitScores visit={item} literal/>
      {!rated && <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
        {action("resume-review",t("mes_spawts.write"),()=>router.push({
          pathname:"/review/[spawt_id]",params:{ spawt_id:item.id,place_name:name },
        }))}
        {action("edit-tasting",t("mes_spawts.edit"),()=>router.push({
          pathname:"/degustation",params:{ placeId:item.place_id,placeName:name,resumeId:item.id },
        }),true)}
      </View>}
      {published && social && !!place && action("read-review",t("mes_spawts.reread"),()=>
        router.push({pathname:"/bande/avis/[id]",params:{id:item.id}}))}
    </View>
  </View>;
}

const s = StyleSheet.create({
  page:{flex:1,backgroundColor:editorialColors.journalPaper},
  header:{flexDirection:"row",alignItems:"center",paddingHorizontal:14,paddingVertical:10,gap:8},
  headerAction:{width:44,height:44,borderRadius:22,alignItems:"center",justifyContent:"center"},
  headerTitle:{flex:1,textAlign:"center",fontFamily:"KlinsmanTypefaceBold",fontSize:23,lineHeight:28,color:ink},
  list:{paddingHorizontal:16,paddingTop:7,paddingBottom:40,gap:18},
  paper:{backgroundColor:editorialColors.white,borderRadius:21},
  art:{backgroundColor:editorialColors.journalCover,padding:18,borderTopLeftRadius:21,borderTopRightRadius:21,gap:9},
  privacy:{flexDirection:"row",gap:6,alignItems:"center"},
  privacyText:{flexShrink:1,fontFamily:"Gotham-Medium",fontSize:12,color:ink,lineHeight:17},
  headline:{fontFamily:"Fraunces-BoldItalic",color:ink,fontSize:29,lineHeight:34,letterSpacing:-.6},
  body:{fontFamily:"Gotham-Book",color:editorialColors.journalText,fontSize:15,lineHeight:22},
  button:{minHeight:48,paddingHorizontal:17,paddingVertical:10,flexDirection:"row",alignItems:"center",gap:9,borderRadius:28,backgroundColor:ink},
  buttonLabel:{flexGrow:1,flexShrink:1,fontFamily:"Gotham-Bold",fontSize:14,lineHeight:19,color:editorialColors.white},
  discover:{flexDirection:"row",alignItems:"center",gap:12,padding:15,borderRadius:17,backgroundColor:editorialColors.cream},
  map:{alignItems:"center",justifyContent:"center",width:46,height:46,borderRadius:23,backgroundColor:editorialColors.journalGold},
  explore:{fontFamily:"Gotham-Bold",color:ink,fontSize:14,lineHeight:19},
  subtitle:{fontFamily:"Gotham-Medium",fontSize:12,lineHeight:17,flexShrink:1,color:editorialColors.journalBody},
  details:{padding:15,paddingTop:10,gap:13,borderLeftWidth:4,borderColor:ink,borderBottomLeftRadius:21,borderBottomRightRadius:21,backgroundColor:editorialColors.cream},
  place:{fontFamily:"Fraunces-BoldItalic",fontSize:23,lineHeight:27,color:ink,letterSpacing:-.4},
  arrow:{width:36,height:36,borderRadius:18,justifyContent:"center",alignItems:"center",backgroundColor:editorialColors.journalChip},
});
