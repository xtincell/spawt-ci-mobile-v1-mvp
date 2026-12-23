import { MotionPressable } from "../motion";
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { getAdnTrace, type AdnKind, type AdnTrace, type AdnTrait } from "../lib/adn-trace";
import { Ico } from "./primitives/Ico";
import type { CatalogDish } from "../lib/place-menu-catalog";
import { parseAdnTrace } from "../lib/adn-trace";
import { useContentRevision } from "../lib/content-sync";

interface TraceProps {kind:AdnKind;id:string;dish?:CatalogDish;address?:string|undefined}
function menuTrace(dish:CatalogDish, address:string|undefined) {
  const value=dish.published?.place_name
    ? [dish.published.place_name,dish.published.neighborhood?.trim()].filter(Boolean).join(" · ")
    : address;
  const date=dish.observed?.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  const fact=(v:string|number)=>({value:v,source:"menu",sourceLabel:dish.source||null,observedAt:date});
  // No public id is issued for a local row. Use the parser only on server items.
  const traits:AdnTrait[]=(["origin","price_xof","presentation","notoriety","anchoring"] as const).map(axis=>{
    const v=axis==="price_xof"?dish.price:axis==="anchoring"?value:null;
    return {axis,value:v??null,source:v!=null?"menu":null,sourceLabel:dish.source||null,observedAt:date??null,count:null};
  });
  const key=dish.published?.id;
  const local={kind:"dish" as const,id:dish.key,confidence:null,traits};
  if(!key)return local;
  return parseAdnTrace("dish",key,{id:key,kind:"dish",traits:{
    ...(dish.price!=null?{price_xof:fact(dish.price)}:{}),...(value?{anchoring:fact(value)}:{})
  }})??local;
}

export function TraceAdn(props:TraceProps) {
  // A changed identity unmounts the old result synchronously (including a private Palais).
  return <TracePanel key={props.kind+props.id} {...props}/>;
}

function TracePanel({kind,id,dish,address}:TraceProps) {
  const {colors,typography:{preset},spacing,radius}=useTheme();const {t}=useTranslation();
  const [open,show]=useState(false);const [loaded,set]=useState<AdnTrace|null|undefined>();
  const trace=loaded ?? (kind==="dish"&&dish?menuTrace(dish,address):loaded);
  const [retry,bump]=useState(0);
  const revision=useContentRevision();
  useEffect(()=>{
    if(!open|| (dish && !dish.published))return;
    let active=true;
    set(undefined);
    void getAdnTrace(kind,id).then(value=>{if(active)set(value);},()=>{if(active)set(null);});
    return ()=>{active=false;};
  },[kind,id,open,retry,revision,dish?.published?.id]);
  const label={...preset.small,color:colors.text.secondary};
  const ink={...preset.body,color:colors.brand.deep,fontFamily:"Gotham-Medium"};
  function describe(f:AdnTrait){
    if(f.value==null)return null;
    if(typeof f.value==="number")return f.axis.endsWith("_xof")
      ? t("outings.price",{price:f.value.toLocaleString("fr-FR")})
      : t("dico.poles."+f.axis+"."+(f.value>0?1:0));
    if(f.axis==="starts_at")return new Date(f.value).toLocaleString("fr-FR",{timeZone:"Africa/Abidjan",year:"numeric",month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"});
    if(f.axis==="kind"||f.axis==="status")return t("dico.eventValues."+f.value,{defaultValue:""});
    return f.value;
  }
  const facts=trace?.traits.filter(f=>describe(f))??[];
  const missing=trace?.traits.filter(f=>!describe(f))??[];
  return <View style={{backgroundColor:colors.surface.paper,borderRadius:radius.md,paddingHorizontal:spacing.md}}>
    <MotionPressable testID={"trace-"+kind} accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>show(v=>!v)}
      style={{flexDirection:"row",gap:10,alignItems:"center",minHeight:52,paddingVertical:10}}>
      <Ico name="trace" size={22} color={colors.brand.deep}/><Text style={{...ink,flex:1}}>{t("dico."+kind)}</Text>
      <Ico name={open?"arrow-up":"arrow-down"} color={colors.brand.deep} size={18}/>
    </MotionPressable>
    {open?<View style={{paddingBottom:spacing.md,gap:10}}>{trace===undefined?<ActivityIndicator color={colors.brand.accent}/>:trace===null?
      <MotionPressable onPress={()=>bump(n=>n+1)} accessibilityRole="button" style={{minHeight:44,justifyContent:"center"}}><Text style={label}>{t("dico.notYet")} {t("dico.refresh")}</Text></MotionPressable>:<>
      {facts.map(f=><View key={f.axis} style={{gap:3}}>
        <Text style={{...preset.body,color:colors.text.primary}}>{kind==="dish"||kind==="event"?t("dico."+f.axis)+" · ":""}{describe(f)}</Text>
        <Text style={label}>{[f.sourceLabel||t("dico.from."+f.source,{count:f.count??0}),f.observedAt?.slice(0,10).split("-").reverse().join("/")].filter(Boolean).join(" · ")}</Text>
      </View>)}
      {missing.length>0 && (kind==="dish"||kind==="event")?<Text style={label}>{t("dico.unknown")} · {missing.map(f=>t("dico."+f.axis)).join(", ")}</Text>:null}
      {!facts.length && (kind==="place"||kind==="spawter")?<Text style={label}>{t("dico.notYet")}</Text>:null}
    </>}</View>:null}
  </View>;
}
