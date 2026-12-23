import { MotionPressable, MotionView } from "../motion";
import { editorialColors } from "../theme/tokens";
import { useEffect, useMemo, useState } from "react";
import { Image, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, type Href } from "expo-router";
import { useTranslation } from "react-i18next";
import { useContentRevision } from "../lib/content-sync";
import { listAnnouncements, type Announcement } from "../lib/announcements";
import { cardShadow } from "../theme/cardShadow";
import { DataLoadNotice } from "./DataLoadNotice";
import { Ico } from "./primitives/Ico";
import { CatMark } from "./brand/CatMark";
import { DirectoryCard, DirectoryReader } from "./AnnouncementDirectory";
import { directoryGroups, directoryPair, linkedPart } from "./announcement-directory";

const forest = editorialColors.forest;
const gold = editorialColors.sun;

function Article({ row, detail, compact }: { row: Announcement; detail: boolean; compact: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const path = "/actualites/" + row.id;
  const target = row.deep_link && row.deep_link.split(/[?#]/)[0] !== path ? row.deep_link : null;
  const editorial = row.kind === "news" && target === "/explore";
  const lead = row.body.match(/^.{28,130}?[.!?](?=\s|$)/u)?.[0] ?? row.body;
  const date = new Date(row.starts_at);
  const stamp = Number.isFinite(date.getTime()) ? date.toLocaleDateString("fr-FR",
    { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";
  const small = width < 365;
  const cover = <View style={s.cover}>
    {editorial ? <Image source={require("../../assets/home/marcory-le-soir.webp")}
      resizeMode="cover" accessible={false} style={{position:"absolute",width:"100%",height:"100%"}}/> : null}
    <LinearGradient colors={editorial ? [editorialColors.storyShade, editorialColors.storyFade, editorialColors.storyBottom, editorialColors.storyDark] :
      [editorialColors.storyTop, editorialColors.storyMid, editorialColors.storyLow, editorialColors.storyBase]} locations={[0, .29, .87, 1]}
      style={[s.panel, {minHeight:compact ? 175 : 205}]}>
      <View style={s.kickerRow}>
        <Ico name={row.kind === "promo" ? "ribbon" : "cookbook"} color={gold} size={17}/>
        <Text style={s.kicker}>{t("announcements." + row.kind)}</Text>
        {editorial ? <Text style={s.caption}>{t("dico.illustration")}</Text> :
          <CatMark pose={row.kind === "promo" ? "offre" : "notification"} size={55}/>}
      </View>
      <Text testID={"article-title-" + row.id} accessibilityRole="header"
        style={[s.coverTitle,small&&{fontSize:24,lineHeight:27}]}>{row.title}</Text>
    </LinearGradient>
  </View>;
  const summary = <View style={s.summary}>
    <Text style={s.body} numberOfLines={detail ? undefined : compact && width >= 390 ? 2 : 3}>
      {detail ? row.body : lead}
    </Text>
    {stamp || !detail || target ? <View style={s.foot}>
      <Text style={s.date}>{stamp}</Text>
      {!detail ? <View style={s.read}><Text style={s.button}>{t("announcements.read")}</Text>
        <Ico name="arrow-right" size={16} color={editorialColors.white}/></View> :
        target ? <MotionPressable testID={"article-link-" + row.id} accessibilityRole="button"
          style={({pressed})=>[s.read,pressed&&s.pressed]} onPress={()=>router.push(target as Href)}>
          <Text style={s.button}>{t(editorial?"announcements.selections":"announcements.open")}</Text>
          <Ico name="arrow-right" size={16} color={editorialColors.white}/>
        </MotionPressable> : null}
    </View> : null}
  </View>;
  return <View style={[s.paper,cardShadow]}>
    {detail ? <MotionView preset="fade" replayKey={row.id} style={s.clip}>{cover}{summary}</MotionView> :
      <MotionPressable scaleTo={0.988} testID={"article-open-" + row.id} accessibilityRole="button"
        accessibilityLabel={[t("announcements.read"),row.title,stamp].filter(Boolean).join(" · ")}
        onPress={()=>router.push(path as Href)} style={({pressed})=>[s.clip,pressed&&s.pressed]}>
        {cover}{summary}
      </MotionPressable>}
  </View>;
}

type Props = { compact?: boolean; id?: string };

export function Announcements(props: Props) {
  // Seule la navigation change de lecteur. Une révision ou un nouvel essai
  // garde la recherche, la zone et les lignes déjà affichées de cet article.
  return <AnnouncementList key={props.id} {...props}/>;
}

function AnnouncementList({ compact = false, id }: Props) {
  const { t } = useTranslation();
  const router = useRouter();
  const revision = useContentRevision();
  const [rows, setRows] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    async function load() {
      const data = await listAnnouncements(id);
      if (cancelled) return;
      if (!id) return setRows(data);
      const selected = data.find(row => row.id === id);
      if (!selected) return setRows([]);
      const link = linkedPart(selected);
      if (!link) return setRows([selected]);
      const pair = directoryPair(selected, data);
      if (pair) return setRows([selected, pair]);
      // Le nouveau lot remplace l'ancien. En attendant la réponse, seule
      // une suite toujours réciproque peut rester visible.
      setRows(previous => {
        const cached = directoryPair(selected, previous);
        return cached ? [selected, cached] : [selected];
      });
      const other = directoryPair(selected, await listAnnouncements(link));
      if (!cancelled) setRows(other ? [selected, other] : [selected]);
    }
    void load()
      .catch(() => { if (!cancelled) setFailed(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [revision, retry, id]);
  const groups = useMemo(() => {
    const all = directoryGroups(rows);
    if(id) return all.filter(g => g.article.id === id || g.partner?.id === id);
    // Une véritable publication en couverture, puis les répertoires regroupés.
    return [...all.filter(g => !g.entries.length), ...all.filter(g => g.entries.length)];
  }, [rows, id]);
  if (compact && !failed && rows.length === 0) return null;
  return <View testID="announcements" style={{paddingHorizontal:16,paddingTop:compact?18:6,paddingBottom:24,gap:16}}>
    {!id && <View style={s.head}><View style={s.dot}/>
      <Text accessibilityRole="header" style={s.heading}>{t("announcements.title")}</Text>
    </View>}
    {!loading && !failed && !groups.length ? <Text testID="announcements-empty" style={s.body}>{t("announcements.empty")}</Text> : null}
    {(compact ? groups.slice(0, 3) : groups).map(group => {
      const { article, partner, entries } = group;
      const current = partner && partner.id === id ? partner : article;
      if (!entries.length) return <Article key={current.id} row={current} detail={!!id} compact={compact}/>;
      if (id) return <DirectoryReader key={current.id} article={current} entries={entries}/>;
      return <DirectoryCard key={article.id} id={article.id} count={entries.length}/>;
    })}
    <DataLoadNotice loading={loading && !rows.length} failed={failed} onRetry={() => setRetry(n => n + 1)} />
    {compact ? <MotionPressable accessibilityRole="button" onPress={() => router.push("/actualites" as Href)}
      style={({pressed})=>[s.all,pressed&&s.pressed]}>
      <Text style={s.allText}>{t("announcements.all")}</Text><Ico name="arrow-right" color={forest} size={17}/>
    </MotionPressable> : null}
  </View>;
}

const s=StyleSheet.create({
  head:{flexDirection:"row",alignItems:"center",gap:8},
  dot:{width:8,height:8,borderRadius:4,backgroundColor:editorialColors.storyGold},
  heading:{fontFamily:"KlinsmanTypefaceBold",fontSize:23,lineHeight:27,color:forest,flex:1},
  paper:{borderRadius:18,backgroundColor:editorialColors.white},
  clip:{borderRadius:18,overflow:"hidden"},
  cover:{backgroundColor:forest},
  panel:{padding:16,justifyContent:"space-between",gap:24},
  kickerRow:{flexDirection:"row",alignItems:"center",gap:7},
  kicker:{flex:1,color:editorialColors.white,fontFamily:"Gotham-Bold",fontSize:11,lineHeight:15,letterSpacing:.9,textTransform:"uppercase"},
  caption:{color:editorialColors.white,backgroundColor:editorialColors.photoShade,fontFamily:"Gotham-Medium",fontSize:10,lineHeight:15,paddingHorizontal:5,borderRadius:4},
  coverTitle:{fontFamily:"Fraunces-BoldItalic",fontSize:29,lineHeight:32,letterSpacing:-.6,color:editorialColors.white},
  summary:{paddingHorizontal:16,paddingTop:13,paddingBottom:11,gap:12},
  body:{fontFamily:"Gotham-Book",fontSize:14,lineHeight:21,color:editorialColors.storyText},
  date:{fontFamily:"Gotham-Medium",fontSize:12,lineHeight:17,color:editorialColors.storyQuiet,flexShrink:1},
  foot:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",columnGap:8,rowGap:6,flexWrap:"wrap",
    paddingTop:10,borderTopWidth:1,borderTopColor:editorialColors.storyLine},
  read:{minHeight:44,maxWidth:"100%",flexDirection:"row",alignItems:"center",justifyContent:"center",gap:9,
    paddingVertical:8,paddingHorizontal:17,backgroundColor:forest,borderRadius:26},
  button:{color:editorialColors.white,fontFamily:"Gotham-Bold",fontSize:13,lineHeight:17,flexShrink:1},
  all:{flexDirection:"row",minHeight:44,justifyContent:"center",alignItems:"center",gap:8},
  allText:{fontFamily:"Gotham-Bold",fontSize:14,color:forest,flexShrink:1},
  pressed:{opacity:.8},
});
