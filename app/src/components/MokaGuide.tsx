import { useEffect, useRef, useState } from "react";
import { Animated, Platform, Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { CatMark, type MokaPose } from "./brand/CatMark";
import { Ico, type IconName } from "./primitives/Ico";
import { useReducedMotion } from "./GoutSheet";
import { useTheme } from "../theme/ThemeProvider";

export function MokaPoseView({pose,size=60}:{pose:MokaPose;size?:number}) {
  const reduced=useReducedMotion();
  const spring=useRef(new Animated.Value(1)).current;
  useEffect(()=>{
    if(reduced){spring.setValue(1);return;}
    spring.setValue(0);
    const move=Animated.spring(spring,{toValue:1,tension:125,friction:6,useNativeDriver:Platform.OS!=="web"});
    move.start();
    return ()=>move.stop();
  },[pose,spring,reduced]);
  return <Animated.View style={{transform:[
    {translateY:spring.interpolate({inputRange:[0,1],outputRange:[8,0]})},
    {rotate:spring.interpolate({inputRange:[0,1],outputRange:["-13deg","0deg"]})},
    {scale:spring.interpolate({inputRange:[0,1],outputRange:[0.89,1]})},
  ]}}><CatMark pose={pose} size={size}/></Animated.View>;
}

export function MokaGuide({profile=false}:{profile?:boolean}) {
  const {colors,typography:{preset},spacing,radius}=useTheme();
  const router=useRouter();const {t}=useTranslation(); const [open,setOpen]=useState(false);
  const links:[string,IconName,string][]=[["/saveurs","cookbook","dico.book"],["/(tabs)/carte","map","dico.map"],["/vacances","holiday","dico.vacation"]];
  return <View style={{marginHorizontal:profile?0:spacing.base,marginVertical:spacing.sm,borderRadius:radius.lg,backgroundColor:colors.surface.paper,paddingHorizontal:spacing.sm}}>
    <View style={{flexDirection:"row",alignItems:"center"}}>
      <Pressable testID="moka-advice" accessibilityRole="button" accessibilityLabel={t("dico.tips")} accessibilityState={{expanded:open}} onPress={()=>setOpen(v=>!v)}>
        <MokaPoseView pose={open?"recommande":profile?"vadrouille":"curieux"} size={55}/>
      </Pressable>
      {links.map(([path,icon,key])=><Pressable testID={"moka-"+icon} key={key} accessibilityRole="button" accessibilityLabel={t(icon==="cookbook"?"dico.title":key)}
        onPress={()=>router.push(path as never)} style={({pressed})=>({flex:icon==="holiday"?1.5:1,alignItems:"center",paddingVertical:10,gap:4,minHeight:54,transform:[{scale:pressed?.96:1}]})}>
        <Ico name={icon} size={23} color={colors.brand.deep}/>
        <Text style={{...preset.small,fontFamily:"Gotham-Medium",color:colors.brand.deep,textAlign:"center"}}>{t(key)}</Text>
      </Pressable>)}
    </View>
    {open?<Text accessibilityLiveRegion="polite" style={{...preset.body,color:colors.brand.deep,padding:spacing.sm}}>{t("dico.advice")}</Text>:null}
  </View>;
}
