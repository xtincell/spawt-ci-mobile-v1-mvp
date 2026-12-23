import { MotionPressable, MotionView } from "../motion";
import { editorialColors } from "../theme/tokens";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Keyboard, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { useTranslation } from "react-i18next";
import type { Announcement } from "../lib/announcements";
import { miniShadow } from "../theme/cardShadow";
import { Ico } from "./primitives/Ico";
import { CatMark } from "./brand/CatMark";
import { GoutSheet } from "./GoutSheet";
import { matchingEntries, partNumber, withSpawts, type DirectoryEntry } from "./announcement-directory";
import { listDirectoryLinks, type DirectoryLink, type DirectorySpawt } from "../lib/directory-links";
import { useContentRevision } from "../lib/content-sync";

const forest = editorialColors.forest;
const ink = editorialColors.directoryTitle;
const gold = editorialColors.sun;
const paper = editorialColors.ivory;
const PAGE_SIZE = 12;

export function DirectoryCard({ id, count }: { id: string; count: number }) {
  const { t } = useTranslation();
  const router = useRouter();
  return <MotionPressable testID={"article-open-"+id} accessibilityRole="button"
    onPress={()=>router.push(("/actualites/"+id) as Href)}
    style={({pressed})=>[s.intro, miniShadow, pressed && s.pressed]}>
    <View style={s.row}>
      <View style={{flex:1,gap:6}}>
        <Text style={s.badge}>{t("announcements.caution")}</Text>
        <Text style={s.title}>{t("announcements.directory")}</Text>
      </View>
      <CatMark pose="carte" size={78}/>
    </View>
    <Text style={s.summary}>{t("announcements.directoryIntro")}</Text>
    <View style={[s.row,s.foot]}>
      <Text style={[s.strong,{flex:1}]}>{t("holidays.ideas",{count})}</Text>
      <View style={s.cta}>
        <Text style={[s.strong,{color:editorialColors.white,flexShrink:1}]}>{t("announcements.browse")}</Text>
        <Ico name="arrow-right" size={16} color={editorialColors.white}/>
      </View>
    </View>
  </MotionPressable>;
}

function DirectoryLine({ item, loading, onChoose }: { item: DirectoryEntry; loading: boolean; onChoose: (item: DirectoryEntry) => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const spawts = item.spawts ?? [];
  const plan = () => {
    Keyboard.dismiss();
    router.push({pathname:"/vacances",params:{articleId:item.articleId,idea:item.title}} as Href);
  };
  const details = <View style={{flex:1,gap:4}}>
    <Text style={s.name}>{item.name}</Text>
    <View style={{flexDirection:"row",alignItems:"flex-start",gap:5}}>
      {item.area ? <Ico name="pin" size={15} color={forest}/> : null}
      <Text style={[s.sub,{flex:1}]}>{item.area || t("announcements.noZone")}</Text>
    </View>
    {spawts.length ? <View style={{flexDirection:"row",alignItems:"center",gap:4}}>
      <Text style={s.link}>{spawts.length===1 ? t("announcements.openSpawt") : t("announcements.openSpawts",{count:spawts.length})}</Text>
      <Ico name="arrow-right" size={13} color={forest}/>
    </View> : null}
  </View>;
  // Sans spawt relié, la ligne garde son seul geste : l'ajouter au plan de sortie.
  if (!loading && !spawts.length) return <MotionPressable scaleTo={0.988} testID={"directory-plan-"+item.name} accessibilityRole="button"
    accessibilityLabel={t("announcements.plan")+" · "+item.title+" · "+t("announcements.caution")}
    onPress={plan} style={({pressed})=>[s.row,s.entry,pressed&&s.pressed]}>
    {details}
    <View style={s.add}><Ico name="plus" size={19} color={forest}/></View>
  </MotionPressable>;
  return <View style={[s.row,s.entry]}>
    {loading ? details : <MotionPressable testID={"directory-spawt-"+item.name} accessibilityRole="link"
      accessibilityLabel={(spawts.length===1 ? t("announcements.openSpawt") : t("announcements.openSpawts",{count:spawts.length}))+" · "+item.title}
      onPress={()=>{
        Keyboard.dismiss();
        const [only] = spawts;
        if (spawts.length===1 && only) router.push({pathname:"/place/[id]",params:{id:only.id}} as Href);
        else onChoose(item);
      }}
      style={({pressed})=>[{flex:1,minHeight:44,justifyContent:"center"},pressed&&s.pressed]}>
      {details}
    </MotionPressable>}
    <MotionPressable testID={"directory-plan-"+item.name} accessibilityRole="button"
      accessibilityLabel={t("announcements.plan")+" · "+item.title+" · "+t("announcements.caution")}
      onPress={plan} hitSlop={6} style={({pressed})=>[s.add,pressed&&s.pressed]}>
      <Ico name="plus" size={19} color={forest}/>
    </MotionPressable>
  </View>;
}

export function DirectoryReader({ article, entries: rows }: { article: Announcement; entries: DirectoryEntry[] }) {
  const { t } = useTranslation();
  const router = useRouter();
  const revision = useContentRevision();
  const [retry, setRetry] = useState(0);
  const [snapshot,setSnapshot] = useState<{
    revision:number; retry:number; failed:boolean; links:DirectoryLink[] | null;
  } | null>(null);
  const current = snapshot?.revision === revision && snapshot.retry === retry;
  const links = snapshot?.links ?? null;
  const [selection,setChosen] = useState<DirectoryEntry|null>(null);
  useEffect(()=>{
    let cancelled = false;
    void listDirectoryLinks().then(data=>{
      if (!cancelled) setSnapshot({ revision, retry, failed:false, links:data });
    }).catch(()=>{
      if (!cancelled) setSnapshot(previous=>({ revision, retry, failed:true, links:previous?.links ?? null }));
    });
    return ()=>{ cancelled = true; };
  },[revision,retry]);
  const entries = useMemo(()=>withSpawts(rows,links ?? []),[rows,links]);
  // La feuille ouverte suit les données relues, y compris un retrait de fiche.
  const chosen = selection && entries.find(row=>row.articleId===selection.articleId &&
    row.title===selection.title && row.spawts?.length);
  useEffect(()=>{ if (selection && !chosen) setChosen(null); },[selection,chosen]);
  const open = (spawt:DirectorySpawt) => {
    setChosen(null);
    router.push({pathname:"/place/[id]",params:{id:spawt.id}} as Href);
  };
  const [search,setSearch] = useState("");
  const [zone,setZone] = useState<string|null>(null);
  const [limit,setLimit] = useState(PAGE_SIZE);
  const [picker,setPicker] = useState(false);
  const part = partNumber(article);
  const link = article.deep_link;
  const areaName = (area:string|null) => area === null ? t("announcements.allZones") : area || t("announcements.noZone");
  const areas = useMemo(()=>{
    const counts = new Map<string,number>();
    entries.forEach(({area})=>counts.set(area,(counts.get(area)??0)+1));
    return [...counts].sort(([a],[b])=>a && b ? a.localeCompare(b,"fr") : a ? -1 : 1);
  },[entries]);
  const found = useMemo(()=>{
    const matches = matchingEntries(entries,search,zone);
    // L'ouverture du deuxième lien place les idées de ce lot en tête.
    if (!search && zone===null && part?.number===2) {
      return [...matches.filter(row=>row.articleId===article.id), ...matches.filter(row=>row.articleId!==article.id)];
    }
    return matches;
  },[entries,search,zone,article.id,part?.number]);
  const update = (value:string) => {setSearch(value);setLimit(PAGE_SIZE);};
  const choose = (area:string|null) => {setZone(area); setLimit(PAGE_SIZE); setPicker(false);};
  const reset = () => {update(""); choose(null);};
  const filtered = !!search || zone!==null;
  const zoneOptions:[string|null,number][] = [[null,entries.length],...areas];
  return <View testID="directory-reader" style={{gap:12}}>
    <View style={s.row}>
      <Text accessibilityRole="header" testID={"article-title-"+article.id}
        style={[s.title,{fontSize:29,lineHeight:33,flex:1}]}>{t("announcements.directory")}</Text>
      <CatMark pose="carte" size={68}/>
    </View>
    <View style={s.notice} accessible>
      <Text style={s.caution}>{t("announcements.caution")}</Text>
      <Text style={s.summary}>{t("announcements.verify")}</Text>
    </View>
    <View style={s.field}>
      <Ico name="search" size={19} color={forest}/>
      <TextInput testID="directory-search" value={search} onChangeText={update} returnKeyType="search" maxLength={180}
        autoCorrect={false} placeholderTextColor={editorialColors.hint} accessibilityLabel={t("vacancesPlus.search")}
        placeholder={t("announcements.search_hint")} style={s.input}/>
      {search.length ? <MotionPressable accessibilityRole="button" accessibilityLabel={t("common.clear")}
        testID="directory-clear" onPress={()=>update("")} style={s.icon}>
        <Ico name="close" size={18} color={forest}/>
      </MotionPressable> : null}
    </View>
    <View style={[s.row,{justifyContent:"space-between"}]}>
      <MotionPressable testID="directory-zone" accessibilityRole="button" accessibilityState={{expanded:picker}} onPress={()=>{
        Keyboard.dismiss();setPicker(true);
      }} style={({pressed})=>[s.filter,pressed&&s.pressed]}>
        <Ico name="pin" size={17} color={forest}/>
        <Text style={[s.strong,{flexShrink:1}]}>{areaName(zone)}</Text>
        <Ico name="chevron-down" size={15} color={forest}/>
      </MotionPressable>
      {!current && <ActivityIndicator testID="directory-loading" accessibilityLabel={t("common.loading")} color={forest}/>}
      <Text style={[s.strong,{flexShrink:1,textAlign:"right"}]} testID="directory-count" accessibilityLiveRegion="polite">
        {t("holidays.ideas",{count:found.length})}
      </Text>
    </View>
    {current && snapshot.failed ? <View style={[s.notice,s.row]}>
      <Text style={[s.caution,{flex:1}]}>{t("announcements.linksUnavailable")}</Text>
      <MotionPressable testID="directory-retry" accessibilityRole="button" style={{minHeight:44,justifyContent:"center"}}
        onPress={()=>setRetry(n=>n+1)}>
        <Text style={s.strong}>{t("common.retry")}</Text>
      </MotionPressable>
    </View> : null}
    {picker ? <GoutSheet testID="directory-zones" visible onClose={()=>setPicker(false)}>
      <Text style={[s.title,{paddingRight:40}]} accessibilityRole="header">{t("announcements.allZones")}</Text>
      <View>
        {zoneOptions.map(([area,count])=><MotionPressable key={area??"*"} testID={"directory-zone-"+(area??"*")}
          accessibilityRole="button" accessibilityState={{selected:area===zone}} onPress={()=>choose(area)}
          style={({pressed})=>[s.row,s.option,pressed&&s.pressed]}>
          <Text style={[s.strong,{flex:1}]}>{areaName(area)}</Text>
          <Text style={s.sub}>{count}</Text>
          {area===zone && <Ico name="check" size={18} color={forest}/>}
        </MotionPressable>)}
      </View>
    </GoutSheet> : null}
    {chosen ? <GoutSheet testID="directory-spawts" visible onClose={()=>setChosen(null)}>
      <Text style={[s.title,{paddingRight:40}]} accessibilityRole="header">{t("announcements.chooseSpawt")}</Text>
      <Text style={s.summary}>{chosen.title}</Text>
      <View>
        {(chosen.spawts ?? []).map(spawt=><MotionPressable key={spawt.id} testID={"directory-spawt-open-"+spawt.id}
          accessibilityRole="link" onPress={()=>open(spawt)} style={({pressed})=>[s.row,s.option,pressed&&s.pressed]}>
          <Text style={[s.strong,{flex:1}]}>{spawt.name}</Text>
          <Ico name="arrow-right" size={17} color={forest}/>
        </MotionPressable>)}
      </View>
    </GoutSheet> : null}
    {found.length ? <MotionView preset="fade" replayKey={zone ?? "*"} style={[s.list,miniShadow]}>
      {found.slice(0,limit).map((item,index)=><View key={item.title}>
        {index>0?<View style={s.divider}/> : null}
        <DirectoryLine item={item} loading={!item.spawts?.length && (!current || snapshot.failed)} onChoose={setChosen}/>
      </View>)}
    </MotionView> : <View style={s.row}>
      <CatMark pose="cherche" size={60}/>
      <Text style={[s.summary,{flex:1}]}>{t("vacancesPlus.emptySearch")}</Text>
    </View>}
    {found.length>limit && <MotionPressable testID="directory-more" accessibilityRole="button"
      style={({pressed})=>[s.cta,pressed&&s.pressed]} onPress={()=>setLimit(n=>n+PAGE_SIZE)}>
      <Text style={[s.strong,{color:editorialColors.white}]}>{t("vacancesPlus.next")}</Text>
      <Ico name="chevron-down" color={gold} size={16}/>
    </MotionPressable>}
    {filtered && <MotionPressable testID="directory-reset" accessibilityRole="button" onPress={reset} style={s.action}>
      <Text style={s.strong}>{t("announcements.reset")}</Text>
    </MotionPressable>}
    {link && link.split(/[?#]/)[0]!=="/actualites/"+article.id ?
      <MotionPressable accessibilityRole="button" testID={"article-link-"+article.id}
        style={s.action} onPress={()=>router.push(link as Href)}>
        <Text style={[s.strong,{flexShrink:1}]}>{part?.total===2 && link.startsWith("/actualites/") ?
          t("announcements.sourcePart",{part:3-part.number}):t("announcements.open")}</Text>
        <Ico name="arrow-right" color={forest} size={17}/>
      </MotionPressable> : null}
  </View>;
}

const s = StyleSheet.create({
  row:{flexDirection:"row",alignItems:"center",gap:10},
  intro:{paddingHorizontal:16,paddingVertical:13,gap:9,backgroundColor:paper,borderRadius:18},
  title:{fontFamily:"Fraunces-BoldItalic",fontSize:23,lineHeight:26,letterSpacing:-.5,color:forest},
  badge:{fontFamily:"Gotham-Bold",fontSize:11,lineHeight:16,color:editorialColors.warningTitle,backgroundColor:editorialColors.warningTag,
    paddingHorizontal:7,paddingVertical:3,borderRadius:4,alignSelf:"flex-start"},
  notice:{borderLeftWidth:4,borderLeftColor:editorialColors.warningBar,backgroundColor:editorialColors.warningPaper,borderRadius:9,paddingVertical:10,paddingHorizontal:13,gap:3},
  caution:{fontFamily:"Gotham-Bold",fontSize:13,lineHeight:18,color:editorialColors.warningText},
  summary:{fontFamily:"Gotham-Book",fontSize:13,lineHeight:18,color:ink},
  strong:{fontFamily:"Gotham-Bold",fontSize:13,lineHeight:17,color:forest},
  foot:{paddingTop:9,borderTopWidth:1,borderTopColor:editorialColors.rule,flexWrap:"wrap",justifyContent:"space-between"},
  cta:{paddingHorizontal:15,paddingVertical:9,minHeight:44,flexDirection:"row",gap:8,borderRadius:24,
    justifyContent:"center",alignItems:"center",backgroundColor:forest,maxWidth:"100%"},
  field:{minHeight:48,backgroundColor:editorialColors.searchPaper,paddingLeft:13,flexDirection:"row",alignItems:"center",gap:8,borderRadius:13},
  input:{flex:1,minWidth:0,minHeight:48,color:ink,fontFamily:"Gotham-Book",fontSize:13,lineHeight:18,paddingRight:7},
  icon:{width:44,height:44,alignItems:"center",justifyContent:"center"},
  action:{minHeight:44,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:7},
  pressed:{opacity:.76},
  filter:{flexDirection:"row",gap:6,alignItems:"center",flexShrink:1,minHeight:44,borderRadius:22,
    backgroundColor:editorialColors.zone,paddingVertical:8,paddingHorizontal:12,maxWidth:"70%"},
  option:{minHeight:49,paddingVertical:10,borderBottomWidth:1,borderBottomColor:editorialColors.directoryRule},
  list:{backgroundColor:editorialColors.white,borderRadius:16,paddingHorizontal:14},
  entry:{minHeight:65,paddingVertical:12},
  add:{width:35,height:35,borderRadius:18,alignItems:"center",justifyContent:"center",backgroundColor:editorialColors.addIdea},
  divider:{height:1,backgroundColor:editorialColors.listRule},
  link:{fontFamily:"Gotham-Bold",fontSize:12,lineHeight:16,color:forest},
  name:{fontFamily:"Gotham-Bold",fontSize:15,lineHeight:20,letterSpacing:-.25,color:ink},
  sub:{fontFamily:"Gotham-Book",fontSize:12,lineHeight:17,color:editorialColors.directoryBody},
});
