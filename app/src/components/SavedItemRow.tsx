import { MotionPressable } from "../motion";
import { editorialColors } from "../theme/tokens";
import { useState, type ReactNode } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { Ico } from "./primitives/Ico";
import { DishVisualImage } from "./DishVisual";
import type { DishVisual } from "../lib/dish-visual";
import { cardShadow } from "../theme/cardShadow";

interface SavedItemRowProps {
  testID: string;
  kind: "dish" | "place" | "event";
  bookmark?: ReactNode;
  title: string;
  context?: string | null;
  photo?: string | null;
  visual?: DishVisual | undefined;
  price?: string;
  note?: string;
  open: () => void;
  children: ReactNode;
}


export function SavedItemRow({ testID, kind, title, context, photo, visual, price, note, open, children, bookmark }: SavedItemRowProps) {
  const [broken,setBroken]=useState<string>();
  const key=JSON.stringify(visual?.source??photo);
  const illustrated=!!(visual || photo) && broken!==key;
  const dish=kind==="dish";
  const icon=dish?"serving":kind==="event"?"holiday":"pin";
  return <View testID={testID} style={s.paper}>
    <MotionPressable scaleTo={0.988} accessibilityRole="button" accessibilityLabel={[title,context,price,note].filter(Boolean).join(". ")}
      onPress={open} style={({pressed})=>({opacity:pressed?.78:1})}>
      {illustrated ? <View style={s.cover}>
        {visual ? <DishVisualImage image={visual} style={StyleSheet.absoluteFillObject} onFailure={()=>setBroken(key)}/> :
          photo && <Image resizeMode="cover" accessible={false} source={{uri:photo}} onError={()=>setBroken(key)} style={s.image}/>}
      </View> : null}
      <View style={[s.line,!illustrated&&!!bookmark&&{paddingRight:66}]}>
        {!illustrated && <View style={s.mark}><Ico name={icon} size={24} color={editorialColors.sun}/></View>}
        <View style={{flex:1,minWidth:0,gap:6}}>
          <View style={s.nameLine}>
            <Text style={[s.name,dish&&{fontFamily:"KlinsmanTypefaceBold"}]}>{title}</Text>
            {price && <View style={{maxWidth:"100%"}}>
              <View style={s.highlight}/><Text style={s.money}>{price}</Text>
            </View>}
          </View>
          {context ? <View style={s.detail}>
            <Ico name={kind==="event"?"clock":"pin"} size={14} color={editorialColors.forest}/>
            <Text style={[s.context,dish&&{fontFamily:"Fraunces-BoldItalic",fontSize:17,lineHeight:20}]}>{context}</Text>
          </View> : null}
          {note ? <Text style={s.note}>{note}</Text> : null}
        </View>
        {(illustrated||!bookmark)&&<View style={s.go}><Ico name="arrow-right" size={16} color={editorialColors.forest}/></View>}
      </View>
    </MotionPressable>
    {bookmark?<View style={{position:"absolute",top:10,right:10}}>{bookmark}</View>:null}
    <View style={s.actions}>{children}</View>
  </View>;
}
const s=StyleSheet.create({
  paper:{backgroundColor:editorialColors.white,borderRadius:20,...cardShadow},
  cover:{height:163,borderTopLeftRadius:20,borderTopRightRadius:20,overflow:"hidden",backgroundColor:editorialColors.savedLine},
  image:{height:"100%",width:"100%"},
  mark:{width:44,height:44,borderRadius:22,backgroundColor:editorialColors.forest,alignItems:"center",justifyContent:"center"},
  line:{padding:15,flexDirection:"row",gap:10,alignItems:"center",minHeight:71},
  nameLine:{flexDirection:"row",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",gap:8},
  name:{fontFamily:"Fraunces-BoldItalic",fontSize:22,lineHeight:25,letterSpacing:-.4,flexGrow:1,flexBasis:116,color:editorialColors.forest},
  money:{fontFamily:"Gotham-Bold",fontSize:16,lineHeight:21,color:editorialColors.forest},
  highlight:{position:"absolute",bottom:0,height:7,right:0,left:0,backgroundColor:editorialColors.sun,transform:[{rotate:"-2deg"}]},
  detail:{flexDirection:"row",alignItems:"center",gap:5},
  context:{fontFamily:"Gotham-Book",fontSize:13,lineHeight:18,flexShrink:1,color:editorialColors.forest},
  note:{fontFamily:"Gotham-Book",fontSize:12,lineHeight:16,color:editorialColors.savedQuiet},
  go:{width:31,height:31,alignItems:"center",justifyContent:"center",borderRadius:16,backgroundColor:editorialColors.savedHighlight},
  actions:{borderTopWidth:1,borderColor:editorialColors.savedDivider,marginHorizontal:10,paddingVertical:6},
});
