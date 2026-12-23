import { editorialColors } from "../src/theme/tokens";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, ScrollView, Text, TextInput, View } from "react-native";
import { MotionView, MotionPressable } from "../src/motion";
import { LinearGradient } from "expo-linear-gradient";
import { InkPrice, print } from "../src/components/place/EditorialPlace";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../src/theme/ThemeProvider";
import { Ico } from "../src/components/primitives/Ico";
import { MokaPoseView } from "../src/components/MokaGuide";
import { DishVisualImage, IllustrationMark } from "../src/components/DishVisual";
import { familyImage, dishVisual } from "../src/lib/dish-visual";
import { usePlaces } from "../src/lib/use-places";
import { useContentRevision } from "../src/lib/content-sync";
import { useMenuItems } from "../src/lib/use-menu-items";
import { buildGuide, filterGuide, readGuide, type GuideRow, type Family } from "../src/lib/saveurs";
import { placeDisplayName } from "../src/lib/place-name";

export default function Saveurs() {
  const {colors,spacing,radius,typography:{preset}}=useTheme();
  const {t}=useTranslation();const router=useRouter();
  const {slug,q}=useLocalSearchParams<{slug?:string;q?:string}>();
  const [text,search]=useState(q||"");const [group,choose]=useState("");const [index,setIndex]=useState(0);
  const [remote,setRemote]=useState<GuideRow[]|null>(null);const [offline,setOffline]=useState(false);
  const [attempt,retry]=useState(0);
  const addresses=usePlaces(); const menu=useMenuItems(); const revision=useContentRevision();
  useEffect(()=>{let active=true;
    void readGuide().then(data=>{if(active){setRemote(data);setOffline(data===null);}})
      .catch(()=>{if(active)setOffline(true);});
    return ()=>{active=false;};
  },[attempt,revision]);
  const guide=useMemo(()=>buildGuide(addresses.places,menu.items,remote),[addresses.places,menu.items,remote]);
  const list=filterGuide(guide,text,group);
  const current=slug?guide.find(f=>f.slug===slug):undefined;
  const featured=current ?? list[index%list.length];
  const photo=featured && familyImage(featured.art);
  const loading=addresses.loading||menu.loading;
  const failure=addresses.failed||menu.failed;
  const ink=colors.brand.deep;
  const body={...preset.body,color:colors.text.primary};
  const small={...preset.small,color:colors.text.secondary};
  const title={...preset.h2,color:ink};
  const border={borderBottomColor:colors.border.subtle,borderBottomWidth:1};
  const go=(f:Family)=>router.push({pathname:"/saveurs",params:{slug:f.slug}} as never);
  const versionCount=(f:Family)=>t("dico.places",{count:new Set(f.versions.map(v=>v.place.id)).size})+"  ·  "+t("dico.versions",{count:f.versions.length});
  const back=()=>router.canGoBack()?router.back():router.replace((slug?"/saveurs":"/(tabs)") as never);
  const reload=()=>{void addresses.reload();menu.reload();retry(n=>n+1);};
  const onMap=()=>{if(current)router.push({pathname:"/(tabs)/carte",params:{specialty:current.name,
    places:[...new Set(current.versions.map(v=>v.place.id))].join(","),dishIds:current.versions.map(v=>v.dish.key).join(",")}} as never);};
  const action=(id:string,label:string,onPress:()=>void,map=false)=><MotionPressable testID={id} accessibilityRole="button" onPress={onPress}
    style={({pressed})=>({minHeight:49,borderRadius:radius.full,backgroundColor:ink,alignItems:"center",justifyContent:"center",gap:10,flexDirection:"row",paddingHorizontal:16,opacity:pressed?.78:1})}>
    <Ico name={map?"map":"serving"} color={colors.text.inverse} size={21}/><Text style={{...body,fontFamily:"Gotham-Bold",flexShrink:1,color:colors.text.inverse}}>{label}</Text>
  </MotionPressable>;
  return <SafeAreaView testID="dico-screen" style={{flex:1,backgroundColor:colors.surface.base}}>
    <View style={{flexDirection:"row",alignItems:"center",paddingHorizontal:12,gap:6}}>
      <MotionPressable testID="dico-back" accessibilityRole="button" accessibilityLabel={t("common.back")} onPress={back} style={{width:44,minHeight:51,justifyContent:"center",alignItems:"center"}}><Ico name="arrow-left" size={23} color={ink}/></MotionPressable>
      <Text accessibilityRole="header" style={{...preset.h1,flex:1,color:ink}}>{t("dico.title")}</Text>
      <MokaPoseView pose={current?"regale":text?"cherche":"menu"} size={57}/>
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:13,padding:spacing.base,paddingBottom:44}}>
      {!slug?<><View style={{backgroundColor:colors.surface.paper,borderRadius:radius.lg,flexDirection:"row",alignItems:"center",gap:8,paddingHorizontal:14}}>
        <Ico name="search" color={ink}/>
        <TextInput testID="dico-search" placeholder={t("dico.search")} accessibilityLabel={t("dico.search")} placeholderTextColor={colors.text.secondary}
          style={{...body,flex:1,minHeight:48}} value={text} onChangeText={v=>{search(v);setIndex(0);}}/>
        {text?<MotionPressable accessibilityRole="button" onPress={()=>search("")} hitSlop={10} accessibilityLabel={t("common.close")}><Ico name="close"/></MotionPressable>:null}
      </View>
      <View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}>
        {["","salty","sweet","drink"].map(k=><MotionPressable key={k||"all"} accessibilityRole="button" accessibilityState={{selected:k===group}} onPress={()=>{choose(k);setIndex(0);}}
          style={{minHeight:44,alignItems:"center",justifyContent:"center",borderRadius:radius.full,paddingHorizontal:13,backgroundColor:k===group?ink:colors.surface.editorial}}>
          <Text style={{...preset.small,fontFamily:"Gotham-Medium",color:k===group?colors.text.inverse:ink}}>{t("dico."+(k||"all"))}</Text>
        </MotionPressable>)}
      </View></>:null}
      {featured && (!slug||current)?<MotionView preset="fade" replayKey={group + "/" + index} style={{backgroundColor:colors.surface.raised,borderRadius:22,overflow:"hidden"}}>
        {photo?<MotionPressable scaleTo={0.99} testID="dico-cover" disabled={!!current} accessibilityLabel={t("dico.see",{name:featured.name})} onPress={()=>go(featured)}
          style={({pressed})=>({overflow:"hidden",aspectRatio:1.52,minHeight:188,backgroundColor:print.forest,opacity:pressed?.9:1})}>
          <Image resizeMode="cover" source={photo} style={{width:"100%",height:"100%",position:"absolute"}}/>
          <LinearGradient colors={[editorialColors.photoDim,editorialColors.photoClear,editorialColors.photoFoot]} locations={[0,.38,1]} style={{flex:1,padding:17,justifyContent:"space-between"}}>
            <View style={{flexDirection:"row",alignItems:"center",gap:8}}><Ico name="cookbook" color={editorialColors.white} size={18}/><Text style={{...preset.overline,color:editorialColors.white}}>{t("dico.title")}</Text></View>
            <Text accessibilityRole="header" style={{fontFamily:"Fraunces-BoldItalic",color:editorialColors.white,fontSize:31,lineHeight:36,letterSpacing:-.7,paddingBottom:12}}>{featured.name}</Text>
          </LinearGradient>
          <IllustrationMark/>
        </MotionPressable>:null}
        <View style={{padding:17,gap:11}}>
          {!photo?<Text accessibilityRole="header" style={{...preset.h1,color:ink}}>{featured.name}</Text>:null}
          <Text style={{...body,fontSize:14,lineHeight:21}}>{featured.description}</Text>
          {loading?<ActivityIndicator color={ink}/>:featured.versions.length?<Text style={small}>{versionCount(featured)}</Text>:<Text style={small}>{t("dico.missing")}</Text>}
          <View style={{flexDirection:"row",alignItems:"center",gap:9}}>
            <View style={{flex:1}}>{!current ? action("dico-open",t("dico.recipes"),()=>go(featured)) : current.versions.length? action("dico-map",t("dico.view"),onMap,true):null}</View>
            {!current&&list.length>1?<MotionPressable scaleTo={0.94} testID="dico-next" accessibilityLabel={t("dico.more")} accessibilityRole="button" onPress={()=>setIndex(i=>i+1)}
              style={{width:46,height:46,borderRadius:23,backgroundColor:print.gold,alignItems:"center",justifyContent:"center"}}><Ico name="arrow-right" size={22} color={print.forest}/></MotionPressable>:null}
          </View>
        </View>
      </MotionView>:<View style={{alignItems:"center",gap:14,paddingVertical:32}}><MokaPoseView pose="cherche" size={116}/><Text style={body}>{t("dico.empty")}</Text></View>}
      {failure?<MotionPressable accessibilityRole="button" onPress={reload} style={{padding:12}}><Text style={body}>{t("dico.failed")} · {t("dico.refresh")}</Text></MotionPressable>:null}
      {current?<>{current.versions.length>1?<Text style={title}>{t("dico.compare")}</Text>:null}
        {current.versions.map(({place,dish})=><MotionPressable key={place.id+dish.key} testID={"dico-dish-"+dish.key} accessibilityRole="button"
           onPress={()=>router.push({pathname:"/place/[id]",params:{id:place.id,tab:"menu",dish:dish.key}} as never)}
           style={({pressed})=>({overflow:"hidden",borderRadius:18,flexDirection:"row",alignItems:"stretch",minHeight:145,backgroundColor:colors.surface.raised,opacity:pressed?.82:1})}>
          <View style={{width:"48%",backgroundColor:print.forest}}>
            <DishVisualImage image={dishVisual(place.id,dish)} small style={{flex:1}}>
            <LinearGradient colors={[editorialColors.gradientStart,editorialColors.gradientMid,editorialColors.gradientEnd]} style={{flex:1,justifyContent:"flex-end",paddingHorizontal:12,paddingTop:45,paddingBottom:22}}>
              <Text style={{fontFamily:"KlinsmanTypefaceBold",fontSize:18,lineHeight:21,color:editorialColors.white}}>{dish.name}</Text>
            </LinearGradient>
            </DishVisualImage>
          </View>
          <View style={{flex:1,gap:6,padding:13,justifyContent:"center"}}>
            <Text style={{fontFamily:"Fraunces-BoldItalic",fontSize:20,lineHeight:23,color:ink}}>{placeDisplayName(place)}</Text>
            {place.location.neighborhood?<Text style={small}>{place.location.neighborhood}</Text>:null}
            <View style={{flexDirection:"row",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",gap:6}}>
              <InkPrice small amount={dish.price}/><Ico name="arrow-right" color={ink} size={17}/>
            </View>
            <Text style={{...small,fontSize:11,lineHeight:15}}>{dish.observed?t("dico.date",{date:dish.observed.split("-").reverse().join("/")}):t("dico.snapshot")}</Text>
          </View>
        </MotionPressable>)}</>:!slug?list.filter(f=>f!==featured).map(f=><MotionPressable key={f.slug} accessibilityRole="button" testID={"dico-"+f.slug} onPress={()=>go(f)}
          style={({pressed})=>({...border,minHeight:72,flexDirection:"row",alignItems:"center",paddingVertical:9,gap:13,opacity:pressed?.64:1})}>
          {familyImage(f.art)?<View style={{width:68,height:68,borderRadius:radius.md,overflow:"hidden"}}>
            <Image source={familyImage(f.art)} style={{width:68,height:68}}/><IllustrationMark small/>
          </View>:<View style={{width:68,height:68,justifyContent:"center",alignItems:"center",backgroundColor:colors.surface.paper,borderRadius:radius.md}}><Ico name="serving" color={ink} size={28}/></View>}
          <View style={{flex:1,gap:4}}><Text style={title}>{f.name}</Text>{!loading?<Text style={small}>{versionCount(f)}</Text>:null}</View><Ico name="chevron-right" color={ink}/>
        </MotionPressable>):null}
      {offline?<MotionPressable onPress={reload} accessibilityRole="button" style={{paddingVertical:12}}><Text style={small}>{t("dico.offline")} {t("dico.refresh")}</Text></MotionPressable>:null}
    </ScrollView>
  </SafeAreaView>;
}
