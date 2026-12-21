import { editorialColors } from "../theme/tokens";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useTranslation } from "react-i18next";
import { miniShadow } from "../theme/cardShadow";
import type { Place } from "../types/place";
import type { PlaceActivityFlags } from "../lib/place-activity";
import { placeDisplayName } from "../lib/place-name";
import { placeInitial } from "./place/PlaceMacaron";
import { formatRating } from "./place/PlaceRatingBadge";
import { PlaceActivityPill } from "./PlaceActivityPill";
import { Ico } from "./primitives/Ico";
import { portalSelection } from "../data/portal-selection";

interface Props {
  testID: string;
  place: Place;
  rank?: string | undefined;
  score: number | null;
  count: number;
  detail?: string | undefined;
  activity?: PlaceActivityFlags | undefined;
  onPress: () => void;
  onUnsave?: (()=>void) | undefined;
  scoreTestID?: string;
}

/** Une seule zone ouvre la fiche. Un éventuel retrait reste une action voisine indépendante. */
export function PlaceListRow({testID,place,rank,score,count,detail,activity,onPress,onUnsave,scoreTestID}:Props) {
  const {t} = useTranslation();
  const {width,fontScale} = useWindowDimensions();
  const narrow = width < 360 || fontScale > 1.2;
  const [failed, setFailed] = useState<string[]>([]);
  const photo = [place.cover_photo_url,...(place.gallery_urls ?? []),place.signage_url,place.logo_url].find(uri => !!uri?.trim() && !failed.includes(uri));
  const local = failed.includes(place.id)?undefined:portalSelection.find(p=>p.id===place.id);
  const source = photo ? {uri:photo} : local?.photo;
  const isLogo = photo ? photo===place.logo_url : local?.name==="DipnDip";
  const name = placeDisplayName(place);
  const area = place.location.neighborhood?.trim() || place.location.city?.trim();
  const value = count>0 && score!=null && Number.isFinite(score) && score>=1 && score<=5 ? formatRating(score) : undefined;
  const caption = count>0 ? t("planches.count",{count}) : t("home.row_unrated");
  const tag = activity?.has_event || activity?.has_promo;
  const label = [rank && t("home.row_rank",{rank}),name,area,detail,value && value+"/5",caption,
    activity?.has_event && t("place_activity.pill_event"),activity?.has_promo && t("place_activity.pill_promo")].filter(Boolean).join(". ");
  return <View style={s.paper}>
    <Pressable accessibilityRole="button" testID={testID} accessibilityLabel={label} onPress={onPress}
      style={({pressed})=>[s.open,pressed && s.pressed]}>
      <View style={[s.photo,{width:narrow?"30%":"31%"}]}>
        {source ? <Image key={photo??place.id} source={source} resizeMode={isLogo?"contain":"cover"} accessible={false}
          onError={()=>setFailed(previous=>[...previous,photo??place.id])} style={[s.fill,isLogo&&{backgroundColor:editorialColors.mokaPaper}]}/> :
          <Monogram name={name} ranked={!!rank}/>}
        {rank ? <View style={s.rank}><Text style={s.rankNumber}>{rank}</Text></View> : null}
      </View>
      <View style={[s.words,{paddingLeft:narrow?10:13}]}>
        <Text style={[s.title,narrow && {fontSize:18,lineHeight:21}]} numberOfLines={2}>{name}</Text>
        {area ? <View style={s.line}>
          <Ico name="pin" size={14} color={editorialColors.pin}/>
          <Text style={s.text} numberOfLines={1}>{area}</Text>
        </View> : null}
        {detail ? <Text style={s.text} numberOfLines={2}>{detail}</Text> : null}
        <View testID={scoreTestID??"home-best-rated-score"} style={s.line}>
          <Ico name="star" size={14} filled={!!value} color={value?editorialColors.star:editorialColors.starEmpty}/>
          {value ? <Text style={s.rating}>{value}</Text> : null}
          <Text style={s.caption}>{caption}</Text>
        </View>
        {tag ? <PlaceActivityPill activity={activity}/> : null}
      </View>
      {!onUnsave && <View style={[s.go,narrow && {width:29,height:29,marginRight:9}]}>
        <Ico name="arrow-right" size={17} color={editorialColors.white}/>
      </View>}
    </Pressable>
    {onUnsave && <Pressable onPress={onUnsave} accessibilityRole="button" accessibilityLabel={t("list.remove_from_saved_aria")} style={s.unsave}>
      <Ico name="bookmark" size={22} filled color={editorialColors.forest}/>
    </Pressable>}
  </View>;
}

// En l’absence de visuel de ce lieu, son initiale suffit à le reconnaître.
const palette=[editorialColors.forest,editorialColors.terracotta,editorialColors.coffee,editorialColors.teal,editorialColors.olive];
function Monogram({name,ranked}:{name:string;ranked:boolean}) {
  const initial=placeInitial(name);
  const tone=palette[(initial.charCodeAt(0)||0)%palette.length]??palette[0];
  return <View style={[s.fill,s.monogram,{backgroundColor:tone}]}>
    <View style={s.disc}/>
    <View style={s.ring}/>
    <Text testID="home-row-initial" allowFontScaling={false} style={[s.initial,ranked&&{marginTop:13}]}>{initial}</Text>
  </View>;
}
const s=StyleSheet.create({
  paper:{flexDirection:"row",alignItems:"center",backgroundColor:editorialColors.white,borderRadius:17,...miniShadow},
  open:{flex:1,flexDirection:"row",alignItems:"center",minHeight:94},
  pressed:{opacity:.75,transform:[{scale:.99}]},
  photo:{alignSelf:"stretch",maxWidth:135,alignItems:"center",justifyContent:"center",overflow:"hidden",borderTopLeftRadius:17,borderBottomLeftRadius:17,backgroundColor:editorialColors.listPhoto},
  fill:{position:"absolute",top:0,left:0,width:"100%",height:"100%"},
  monogram:{alignItems:"center",justifyContent:"center"},
  disc:{position:"absolute",bottom:-22,right:-24,width:98,height:98,borderRadius:49,backgroundColor:editorialColors.initialLight},
  ring:{position:"absolute",top:-30,left:-31,width:112,height:112,borderRadius:56,borderColor:editorialColors.initialRing,borderWidth:1},
  initial:{fontFamily:"Fraunces-BoldItalic",fontSize:40,lineHeight:50,color:editorialColors.initialText},
  rank:{position:"absolute",left:7,top:7,minWidth:28,minHeight:26,paddingHorizontal:5,alignItems:"center",justifyContent:"center",borderRadius:8,backgroundColor:editorialColors.sun},
  rankNumber:{fontFamily:"Gotham-Bold",fontSize:13,color:editorialColors.forest},
  words:{flex:1,minWidth:0,paddingVertical:12,paddingRight:6,gap:5},
  title:{fontFamily:"Fraunces-BoldItalic",color:editorialColors.forest,fontSize:21,lineHeight:24,letterSpacing:-.3},
  line:{flexDirection:"row",alignItems:"center",gap:5},
  text:{fontFamily:"Gotham-Book",fontSize:12,lineHeight:16,flexShrink:1,color:editorialColors.address},
  caption:{fontFamily:"Gotham-Book",fontSize:11,lineHeight:15,flexShrink:1,color:editorialColors.caption},
  rating:{fontFamily:"Gotham-Bold",fontSize:14,lineHeight:16,color:editorialColors.black},
  go:{width:33,height:33,borderRadius:18,backgroundColor:editorialColors.forest,alignItems:"center",justifyContent:"center",marginRight:12},
  unsave:{minWidth:44,minHeight:44,alignItems:"center",justifyContent:"center"},
});
