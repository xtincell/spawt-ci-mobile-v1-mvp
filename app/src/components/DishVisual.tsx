import { useState, type ReactNode } from "react";
import { Image, Text, View, type ViewStyle } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import type { DishVisual } from "../lib/dish-visual";
export function IllustrationMark({small=false}:{small?:boolean}) {
  const {colors,typography:{preset}}=useTheme(); const {t}=useTranslation();
  return <Text pointerEvents="none" numberOfLines={1} adjustsFontSizeToFit style={{...preset.caption, color:colors.text.inverse, fontSize:small?9:11,lineHeight:small?14:17,
    fontFamily:"Gotham-Medium",textTransform:"none",letterSpacing:0,
    textAlign:"center",position:"absolute",bottom:small?0:6,right:small?0:6, ...(small?{left:0}:{}),paddingHorizontal:small?0:6,
    borderRadius:small?0:5,backgroundColor:"rgba(10,10,10,0.74)"}}>{t("dico.illustration")}</Text>;
}
export function DishVisualImage({image,style,small=false,onFailure,children}:{image:DishVisual|undefined;style: ViewStyle;small?:boolean;onFailure?:()=>void;children?:ReactNode}) {
  const [broken,setBroken]=useState<string>();
  const key=JSON.stringify(image?.source);
  const fallback=broken===key;
  const source=fallback?image?.fallback:image?.source;
  if(!image||!source)return children?<View style={style}>{children}</View>:null;
  return <View style={{overflow:"hidden",...style}}>
    <Image accessible={false} resizeMode="cover" source={source}
      onError={()=>{setBroken(key); if(fallback || !image.fallback)onFailure?.();}}
      style={{position:"absolute",top:0,left:0,width:"100%",height:"100%"}}/>
    {children}
    {(image.illustration || fallback) && <IllustrationMark small={small}/>}
  </View>;
}
