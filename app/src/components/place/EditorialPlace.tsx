import { editorialColors } from "../../theme/tokens";
import { useState, type ReactNode } from "react";
import { Image, Text, View, StyleSheet, useWindowDimensions, type ImageSourcePropType } from "react-native";
import { MotionPressable } from "../../motion";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import type { Place } from "../../types/place";
import { placeDisplayName } from "../../lib/place-name";
import { type CatalogDish } from "../../lib/place-menu-catalog";
import { formatXofAmount, getPlaceBudgetTier, budgetLevelName } from "../../lib/format-price";
import { travelEstimate } from "../../lib/travel-estimate";
import { dishVisual } from "../../lib/dish-visual";
import { PlaceMacaron, MacaronHeart } from "./PlaceMacaron";
import { useMinuteClock } from "./place-facts";
import { bandHours, distanceLabel } from "../PracticalBand";
import { BudgetBills } from "../BudgetBills";
import { Ico } from "../primitives/Ico";
import { DishVisualImage } from "../DishVisual";
import { menuDishPhoto } from "./place-menu-photos";

export const print = { forest:editorialColors.forest, ink:editorialColors.black, gold:editorialColors.sun, line:editorialColors.ticketLine, cream:editorialColors.ivory, muted:editorialColors.ticketCaption };
const font="Gotham-Bold";
export function InkPrice({ amount, small = false }: { amount: number | null | undefined; small?: boolean }) {
  const { t }=useTranslation();
  const value=formatXofAmount(amount);
  const label=value?t("planches.currency",{price:value}):t("planches.missingPrice");
  return <View style={{alignSelf:"center",flexShrink:1,maxWidth:"100%"}}>
    {value && !small?<View style={{position:"absolute",left:-2,right:-2,bottom:1,height:9,backgroundColor:print.gold,transform:[{rotate:"-2deg"}]}}/>:null}
    <Text style={{fontFamily:font,fontSize:!value?12:small?16:20,lineHeight:small?22:25,letterSpacing:-.5,color:print.forest,textAlign:"right"}}>{label}</Text>
  </View>;
}

export function PlaceSignature({place,onOpen,compact=false,testID,dense=false}:{place:Place;testID?:string;onOpen?: (()=>void)|undefined;compact?:boolean;dense?:boolean}) {
  const {t}=useTranslation();
  const address=place.location.descriptive_address?.trim()||[place.location.neighborhood,place.location.city].filter(Boolean).join(" · ");
  const cuisine=place.cuisine.filter(k=>k!=="autre").slice(0,2).map(k=>t("cuisine."+k,{defaultValue:k.replace(/_/g," ")})).join(" · ");
  const name=placeDisplayName(place);
  const signal=place.signals?.find(k=>k==="pepite_verifiee"||k==="institution");
  const kind=<View style={{flexDirection:"row",flexWrap:"wrap",columnGap:6,rowGap:3,justifyContent:compact?"center":"flex-start",alignItems:"center"}}>
    {cuisine?<Text style={s.kind}>{cuisine}</Text>:null}
    {signal?<View style={s.badge}><Ico name={signal==="institution"?"crown":"gold-circle"} size={13} color={print.ink}/><Text style={s.award}>{t("place.signal_"+signal)}</Text></View>:null}
  </View>;
  return <View style={{gap:dense?1:8}}>
    <MotionPressable testID={testID||"signature-"+place.id} disabled={!onOpen} accessibilityLabel={name} accessibilityRole={onOpen?"button":"header"} onPress={onOpen}
      style={({pressed})=>({flexDirection:compact?"column":"row",alignItems:"center",minHeight:44,gap:dense?7:compact?4:11,opacity:pressed?.8:1})}>
      <PlaceMacaron key={place.id+"/"+place.logo_url+"/"+place.signage_url} place={place} size={dense?40:compact?54:47}/>
      <View style={{...(!compact?{flex:1}:{}),gap:dense?1:4,alignItems:compact?"center":"flex-start"}}>
        <Text testID="home-card-name" style={[s.name,{fontSize:dense?20:compact?28:22,lineHeight:dense?22:compact?33:25,textAlign:compact?"center":"left"}]}>{name}</Text>
        {kind}
      </View>
      {!compact&&onOpen?<View style={s.forward}><Ico name="arrow-right" color={print.forest} size={19}/></View>:null}
    </MotionPressable>
    {address?<View style={{flexDirection:"row",justifyContent:compact?"center":"flex-start",alignItems:"flex-start",gap:5}}>
      <Ico name="pin" size={15} color={print.forest}/><Text style={s.address}>{address}</Text>
    </View>:null}
  </View>
}

export type FactsProps={place:Place;score:number|null;count:number;distanceKm:number|null;dense?:boolean;
  onReviews:()=>void;onDetails:()=>void;onTrip?:(()=>void)|undefined;onContribute?:(()=>void)|undefined};
export function PlaceFacts({place,score,count,distanceKm,onReviews,onDetails,onTrip,onContribute,dense=false}:FactsProps){
  const {t}=useTranslation(),instant=useMinuteClock();
  const slim = useWindowDimensions().width < 350 && dense;
  const tier=getPlaceBudgetTier(place.price);
  const hours=bandHours(place,instant,t);
  const {lat,lng}=place.location;
  const km=lat!=null&&lng!=null&&(lat!==0||lng!==0)&&distanceKm!=null&&Number.isFinite(distanceKm)&&distanceKm>=0?distanceKm:null;
  const route=km==null?null:travelEstimate(km);
  const rated=score!=null&&Number.isFinite(score)&&score>=1&&score<=5&&Number.isInteger(count)&&count>0;
  const star=rated?String(Math.round(score*10)/10).replace(".",","):"—";
  const cell=(key:string,icon:ReactNode,title:string,label:string,action:()=>void,alt?:string)=>
    <MotionPressable accessibilityRole="button" accessibilityLabel={alt||[title,label].join(" ")} onPress={action} testID={"repere-"+key} style={({pressed})=>[s.stat,dense&&{paddingVertical:0,gap:1},{backgroundColor:pressed?editorialColors.softPaper:"transparent"}]}>
      <View style={{height:dense?19:21,justifyContent:"center"}}>{icon}</View>
      <Text style={[s.value,slim&&{fontSize:12},{color:key==="hours"&&hours?.open?editorialColors.ticketAction:print.ink}]}>{title}</Text>
      <Text style={s.sub}>{label}</Text>
    </MotionPressable>;
  const travel=route?(route.mode==="direct"?distanceLabel(route.km):t("place.band_trip_minutes",{minutes:route.minutes})):"—";
  return <View testID="place-essentials"><View style={[s.facts,dense&&{paddingVertical:2}]}>
    {cell("reviews",<Ico name="star" size={18} color={rated?editorialColors.ticketGold:print.forest} filled={rated}/>,star,rated?t("planches.count",{count}):t("planches.note"),onReviews)}
    <View style={s.rule}/>
    {cell("budget",<BudgetBills level={tier} height={15}/>,tier?t("planches.tier_"+tier):"—",t("planches.budget"),
      !tier&&onContribute?onContribute:onDetails,tier?budgetLevelName(tier,t):t("planches.budget")+" · "+t("place.band_invite"))}
    <View style={s.rule}/>
    {cell("hours",<Ico name="clock" size={18} color={print.forest}/>,hours?.main||"—",hours?.sub?.replace(/^jusqu’à\s*/,"→ ")||t("planches.hours"),onDetails)}
    <View style={s.rule}/>
    {cell("trip",<Ico name={route?.mode==="drive"?"car":route?.mode==="walk"?"walk":"compass"} size={18} color={print.forest}/>,travel,km===null?t("planches.location"):route?.mode==="direct"?t("place.fact_trip_direct"):distanceLabel(km),onTrip||onDetails)}
    </View>
    {!tier&&onContribute?<MotionPressable accessibilityRole="button" onPress={onContribute} testID="place-contribute-budget"
      style={{minHeight:44,justifyContent:"center",alignItems:"center"}}>
      <Text style={s.kind}>{t("place.budget_soon_note")}</Text>
    </MotionPressable>:null}
  </View>
}

function TicketPhoto({placeId,dish,source}:{placeId:string;dish:CatalogDish;source:ImageSourcePropType|undefined}){
  const image=dishVisual(placeId,dish);
  const [failed,setFailed]=useState(false);
  return <View style={{alignSelf:"stretch",width:"48%",minHeight:77,borderRadius:10,overflow:"hidden",backgroundColor:editorialColors.ticketPaper,alignItems:"center",justifyContent:"center"}}>
    {failed||(!image&&!source)?<Ico name="serving" size={32} color={print.forest}/>:
      image?<DishVisualImage small image={image} style={StyleSheet.absoluteFillObject} onFailure={()=>setFailed(true)}/>:
      <Image source={source} resizeMode="cover" onError={()=>setFailed(true)} style={{width:"100%",height:"100%",position:"absolute"}}/>}
  </View>
}
function Tear({down=false}:{down?:boolean}){
  const {width}=useWindowDimensions();
  return <View pointerEvents="none" style={{height:7,overflow:"hidden",flexDirection:"row",alignItems:down?"flex-start":"flex-end"}}>
    {Array.from({length:Math.ceil(width/12)+1},(_,i)=><View key={i} style={{width:10,height:10,marginHorizontal:2,backgroundColor:print.cream,transform:[{rotate:"45deg"},{translateX:down?-3:3},{translateY:down?-3:3}]}}/>)}
  </View>
}

export function MenuTicket({placeId,place,name,location,dishes,open,info,children,full,facts}:{
  placeId:string;place?:Place|undefined;name?:string|undefined;location?:string|undefined;dishes:CatalogDish[];
  open:(key:string)=>void;info:()=>void;full:()=>void;children:ReactNode;facts?:FactsProps|undefined;
}){
  const {t}=useTranslation();
  const {colors}=useTheme();
  const dates=[...new Set(dishes.map(d=>d.observed))];
  const date=dates.length===1&&dates[0]?dates[0].split("-").reverse().join("/"):"";
  return <View testID="place-menu-card">
    <Tear/>
    <View style={{paddingHorizontal:16,paddingTop:12,paddingBottom:3,backgroundColor:print.cream,gap:8}}>
      {place?<><PlaceSignature compact place={place}/><View style={{position:"absolute",left:13,top:12}}><MacaronHeart placeId={place.id} name={placeDisplayName(place)}/></View></>:<View style={{alignItems:"center"}}><Text style={s.name}>{name||t("menu_detail.preview")}</Text>{location?<Text style={s.address}>{location}</Text>:null}</View>}
      <MotionPressable accessibilityRole="button" accessibilityLabel={t("menu_detail.info")} testID="menu-information" onPress={info} style={s.info}><Ico name="doc" color={print.forest} size={19}/></MotionPressable>
      {date?<Text style={[s.address,{textAlign:"center"}]}>{t("planches.source",{date})}</Text>:null}
      {children}
      {dishes.length>0?<><View style={{flexDirection:"row",alignItems:"center",gap:9,paddingVertical:6}}>
        <View style={[s.notch,{backgroundColor:colors.surface.base,left:-27}]}/><View style={s.dash}/>
        <Text accessibilityRole="header" style={{fontFamily:font,color:print.forest,fontSize:12,letterSpacing:1.4,textTransform:"uppercase"}}>{dishes.length} {t("planches.ticket")}</Text>
        <View style={s.dash}/><View style={[s.notch,{backgroundColor:colors.surface.base,right:-27}]}/>
      </View>
      {dishes.map(d=><MotionPressable key={d.key} testID={"menu-dish-"+d.key} accessibilityRole="button" onPress={()=>open(d.key)}
        style={({pressed})=>({flexDirection:"row",alignItems:"center",gap:11,opacity:pressed?.75:1})}>
        <TicketPhoto dish={d} source={menuDishPhoto(placeId,d)} placeId={placeId}/>
        <View style={{flex:1,gap:5,alignItems:"flex-end",paddingVertical:8}}>
          <View style={{flexDirection:"row",alignItems:"center",gap:3}}>
            <Text style={{fontFamily:font,textAlign:"right",fontSize:14,lineHeight:18,letterSpacing:-.5,color:print.ink,flexShrink:1}}>{d.name}</Text>
            <Ico name="chevron-right" size={12} color={print.forest}/>
          </View>
          <View style={{maxWidth:"100%"}}>{d.variants.length&&d.price==null?d.variants.map(v=><Text key={v.label} style={[s.kind,{textAlign:"right"}]}>{v.label} · {t("planches.currency",{price:formatXofAmount(v.price_xof)})}</Text>):<InkPrice small amount={d.price}/>}</View>
        </View>
      </MotionPressable>)}
      <MotionPressable testID="open-full-menu" accessibilityRole="button" onPress={full} style={({pressed})=>[s.full,{opacity:pressed?.82:1}]}>
        <Ico name="cookbook" size={19} color={print.gold}/><Text style={{fontFamily:font,color:editorialColors.white,fontSize:14,flexShrink:1}}>{t("planches.see")}</Text><Ico name="arrow-right" size={18} color={print.gold}/>
      </MotionPressable></>:null}
      {facts?<PlaceFacts {...facts}/>:null}
    </View>
    <Tear down/>
  </View>
}
const s=StyleSheet.create({
  facts:{flexDirection:"row",alignItems:"stretch",paddingVertical:10,borderTopWidth:1,borderColor:print.line},
  stat:{minWidth:0,flex:1,alignItems:"center",gap:3,paddingHorizontal:2,paddingVertical:3,borderRadius:8},
  rule:{width:1,marginTop:13,marginBottom:6,backgroundColor:print.line},
  value:{fontFamily:font,fontSize:13,lineHeight:16,letterSpacing:-.55,textAlign:"center"},
  sub:{fontFamily:"Gotham-Book",fontSize:11,lineHeight:14,color:print.muted,textAlign:"center",letterSpacing:-.32},
  forward:{width:38,height:38,borderRadius:19,backgroundColor:editorialColors.ticketQuiet,alignItems:"center",justifyContent:"center"},
  name:{fontFamily:"Fraunces-BoldItalic",fontSize:25,lineHeight:29,color:print.forest,letterSpacing:-.65},
  kind:{fontFamily:"Gotham-Medium",fontSize:12,lineHeight:16,color:print.ink},
  award:{fontFamily:font,fontSize:10,lineHeight:14,color:print.ink},
  badge:{gap:4,alignItems:"center",flexDirection:"row",backgroundColor:editorialColors.ticketFlag,paddingHorizontal:6,paddingVertical:3},
  address:{fontFamily:"Gotham-Book",fontSize:12,lineHeight:17,color:print.muted,flexShrink:1},
  info:{position:"absolute",top:7,right:8,borderRadius:24,width:44,height:44,alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:print.line},
  notch:{position:"absolute",width:22,height:22,borderRadius:11},
  dash:{borderWidth:0.6,borderStyle:"dashed",borderColor:editorialColors.ticketDivider,flex:1},
  full:{minHeight:48,marginVertical:4,flexDirection:"row",gap:10,alignItems:"center",justifyContent:"center",borderRadius:28,backgroundColor:print.ink},
});
