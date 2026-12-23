import { MotionPressable } from "../motion";
import { editorialColors } from "../theme/tokens";
import { useState } from "react";
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { cardShadow, miniShadow } from "../theme/cardShadow";
import { Ico, type IconName } from "./primitives/Ico";
import { MokaPoseView } from "./MokaGuide";
import { FullScreenModal } from "./primitives/FullScreenModal";
import type { Occasion, PersonalList } from "../lib/outings";
import { DishVisualImage } from "./DishVisual";
import type { DishVisual } from "../lib/dish-visual";

const forest=editorialColors.forest, gold=editorialColors.sun, ink=editorialColors.savedTitle, paper=editorialColors.savedBackground, white=editorialColors.white;
const bold="Gotham-Bold", book="Gotham-Book", serif="Fraunces-BoldItalic";
const occasions:Record<Occasion,IconName>={date:"heart",anniversaire:"spark",vendredi:"users",brunch:"serving",autre:"bookmark"};

export function SavedHeader({onBack,onNew,adding,busy}:{onBack:()=>void;onNew:()=>void;adding:boolean;busy:boolean}) {
  const {t}=useTranslation();
  return <View style={{gap:14}}>
    <View style={s.between}>
      <MotionPressable style={s.back} onPress={onBack} accessibilityRole="button" accessibilityLabel={t("common.back")}>
        <Ico name="arrow-left" size={20} color={forest}/>
      </MotionPressable>
      <MotionPressable testID="saved-open-editor" accessibilityRole="button" accessibilityLabel={t("outings.new_list")} disabled={busy}
        onPress={onNew} style={({pressed})=>[s.newList,pressed && s.pressed]}>
        <Ico name="plus" color={gold} size={18}/><Text style={s.newText}>{t("outings.new_list")}</Text>
      </MotionPressable>
    </View>
    <Text accessibilityRole="header" style={s.heroTitle}>{t(adding?"outings.pick_list":"outings.title")}</Text>
  </View>;
}

export function SavedTabs({lists,selected,busy,adding,onSelect}:{
  lists:PersonalList[];selected:string|null;busy:boolean;adding:boolean;onSelect:(id:string|null)=>void;
}) {
  const {t}=useTranslation();
  if (!lists.length) return null;
  if (adding) return <View style={{gap:10}}>
    {lists.map(l=><MotionPressable testID={"saved-list-"+l.id} key={l.id} disabled={busy} onPress={()=>onSelect(l.id)}
      accessibilityRole="button" style={({pressed})=>[s.form,s.between,pressed&&s.pressed]}>
      <Ico name={l.occasion?occasions[l.occasion]:"bookmark"} color={forest}/>
      <Text style={[s.field,{flex:1}]}>{l.title}</Text>
      <Ico name="arrow-right" size={18} color={forest}/>
    </MotionPressable>)}
  </View>;
  const tabs=[{id:null,title:t("outings.all"),occasion:null},...lists];
  return <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}
      style={{flexGrow:0,marginHorizontal:-16}} contentContainerStyle={{gap:8,paddingHorizontal:16,paddingVertical:4}}>
    {tabs.map(l=>{
      const active=selected===l.id;
      return <MotionPressable key={l.id??"all"} testID={"saved-list-"+(l.id??"all")} accessibilityRole="button"
        accessibilityState={{selected:active,disabled:busy}} disabled={busy} onPress={()=>onSelect(l.id)}
        style={({pressed})=>[s.tab,active && s.active,pressed && s.pressed]}>
        <Ico name={l.occasion?occasions[l.occasion]:"bookmark"} size={16} color={active?gold:forest} filled={active}/>
        <Text numberOfLines={1} style={[s.label,active && {color:white}]}>{l.title}</Text>
      </MotionPressable>;
    })}
  </ScrollView>;
}

export function SavedTarget({title,detail,visual,photo}:{
  title:string;detail?:string|undefined;visual?:DishVisual|undefined;photo?:string|null|undefined;
}){
  const [broken,setBroken]=useState(false);
  return <View style={[s.between,s.form]}>
    <View style={s.target}>
      {broken || (!visual&&!photo) ? <Ico name="bookmark" filled color={gold}/> : visual ?
        <DishVisualImage image={visual} small onFailure={()=>setBroken(true)} style={StyleSheet.absoluteFillObject}/> :
        photo && <Image resizeMode="cover" source={{uri:photo}} onError={()=>setBroken(true)} style={StyleSheet.absoluteFillObject}/>}
    </View>
    <View style={{flex:1,gap:5}}><Text style={[s.emptyTitle,{textAlign:"left",fontSize:22,lineHeight:25}]}>{title}</Text>
      {!!detail&&<Text style={s.counter}>{detail}</Text>}
    </View>
  </View>;
}

export function SavedEmpty({list}:{list:boolean}){
  const {t}=useTranslation(),router=useRouter();
  const {width}=useWindowDimensions();
  const small=width<360;
  return <View testID="saved-empty" style={{gap:16}}>
    <View style={s.empty}>
      <View accessible={false} importantForAccessibility="no-hide-descendants" style={[s.table,{height:small?132:158}]}>
        <View style={[s.photo,{transform:[{translateX:small?-61:-80},{rotate:"-12deg"}]}]}>
          <Image source={require("../../assets/editorial/garba.jpg")} accessible={false} style={s.snap}/>
        </View>
        <View style={[s.photo,{transform:[{translateX:small?61:80},{rotate:"12deg"}]}]}>
          <Image source={require("../../assets/editorial/pancake.jpg")} accessible={false} style={s.snap}/>
          <View style={s.mark}><Ico name="bookmark" filled color={gold} size={15}/></View>
        </View>
        <View style={s.sun}><MokaPoseView pose="coupdecoeur" size={small?112:131}/></View>
      </View>
      <Text accessibilityRole="header" style={s.emptyTitle}>{t(list?"outings.empty_list":"outings.empty")}</Text>
      <Text style={s.explain}>{t(list?"outings.empty_list_hint":"outings.saved_tip")}</Text>
      <MotionPressable accessibilityRole="button" onPress={()=>router.push("/search")} testID="saved-search"
        style={({pressed})=>[s.cta,pressed && s.pressed]}>
        <Ico name="search" color={gold} size={19}/><Text style={s.ctaText}>{t("outings.discover")}</Text>
      </MotionPressable>
    </View>
    <View style={{flexDirection:"row",gap:12}}>
      {(["dishes","map"] as const).map((key,index)=>
        <MotionPressable key={key} testID={"saved-explore-"+key} accessibilityRole="button" onPress={()=>router.push(index?"/(tabs)/carte":"/saveurs")}
          style={({pressed})=>[s.tile,pressed && s.pressed]}>
          <View style={s.between}>
            <View style={[s.badge,{backgroundColor:index?editorialColors.savedCard:editorialColors.savedArt}]}><Ico name={index?"map":"cookbook"} size={21} color={forest}/></View>
            <Ico name="arrow-right" size={17} color={forest}/>
          </View>
          <Text style={s.tileTitle}>{t("outings.explore_"+key)}</Text>
        </MotionPressable>)}
    </View>
  </View>;
}

export function SavedControl({icon,label,onPress,busy=false,testID,accent=false}:{icon:IconName;label:string;onPress:()=>void;busy?:boolean;testID?:string;accent?:boolean}) {
  return <MotionPressable testID={testID} disabled={busy} accessibilityRole="button" onPress={onPress}
    accessibilityLabel={label} style={({pressed})=>[s.control,accent && {backgroundColor:gold},pressed && s.pressed]}>
    <Ico name={icon} size={16} color={forest}/><Text style={s.label}>{label}</Text>
  </MotionPressable>;
}

export function SavedEditor({editing,initial,kind,busy,onSubmit,onClose,onDelete}:{
  editing:boolean;initial:string;kind:Occasion;busy:boolean;onSubmit:(title:string,occasion:Occasion)=>void;
  onClose:()=>void;onDelete:()=>void;
}) {
  const {t}=useTranslation();
  const [title,setTitle]=useState(initial),[occasion,setOccasion]=useState(kind);
  const [focused,setFocused]=useState(false);
  const [autoTitle,setAutoTitle]=useState(!initial);
  const disabled=busy||!title.trim();
  const submit=()=>{if(!disabled)onSubmit(title.trim(),occasion);};
  return <FullScreenModal visible animationType="slide" onRequestClose={()=>{if(!busy)onClose()}}>
    <SafeAreaView style={s.screen} testID="saved-editor" edges={["bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS==="ios"?"padding":undefined} style={{flex:1}}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,paddingBottom:36,gap:18}}>
          <MotionPressable onPress={onClose} testID="saved-cancel" accessibilityRole="button" accessibilityLabel={t("common.cancel")} disabled={busy} style={s.back}>
            <Ico name="close" size={20} color={forest}/>
          </MotionPressable>
          <View style={s.between}>
            <Text accessibilityRole="header" style={[s.heroTitle,{flex:1,fontSize:32,lineHeight:36}]}>{t(editing?"outings.edit_list":"outings.new_list")}</Text>
            <View style={s.portrait}><MokaPoseView pose="menu" size={92}/></View>
          </View>
          <View style={s.form}>
            <View style={s.between}><Text style={s.field}>{t("outings.list_name")}</Text><Text style={s.counter}>{title.length}/80</Text></View>
            <TextInput accessibilityLabel={t("outings.list_name")} testID="saved-title" editable={!busy}
              placeholder={t("outings.example")} placeholderTextColor={editorialColors.savedHint} value={title} maxLength={80}
              onChangeText={v=>{setTitle(v);setAutoTitle(!v.trim());}} returnKeyType="done" onSubmitEditing={submit}
              onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)}
              style={[s.input,focused&&{borderColor:forest}]}/>
            <Text style={[s.field,{marginTop:10}]}>{t("outings.occasion")}</Text>
            <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
              {(Object.keys(occasions) as Occasion[]).map(o=>{
                const active=occasion===o;
                const label=t("outings.occasions."+o);
                return <MotionPressable key={o} testID={"saved-occasion-"+o} accessibilityState={{selected:active}} accessibilityRole="button"
                  disabled={busy} onPress={()=>{setOccasion(o);if(autoTitle)setTitle(label);}}
                  style={({pressed})=>[s.tab,active&&s.active,pressed&&s.pressed]}>
                  <Ico name={active?"check":occasions[o]} size={17} color={active?gold:forest}/>
                  <Text style={[s.label,active&&{color:white}]}>{label}</Text>
                </MotionPressable>;
              })}
            </View>
          </View>
          <MotionPressable testID="saved-confirm" accessibilityRole="button" onPress={submit} disabled={disabled}
            accessibilityState={{disabled,busy}} style={({pressed})=>[s.cta,disabled&&{backgroundColor:editorialColors.inputBorder},pressed&&s.pressed]}>
            <Ico name="check" size={20} color={disabled?editorialColors.muted:gold}/>
            <Text style={[s.ctaText,disabled&&{color:editorialColors.muted}]}>{t("outings.confirm")}</Text>
          </MotionPressable>
          {editing && <MotionPressable accessibilityRole="button" onPress={onDelete} disabled={busy} style={s.delete}>
            <Ico name="trash" size={16} color={editorialColors.error}/><Text style={[s.label,{color:editorialColors.error}]}>{t("outings.delete_list")}</Text>
          </MotionPressable>}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </FullScreenModal>;
}

export const s=StyleSheet.create({
  screen:{flex:1,backgroundColor:paper},
  between:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8},
  back:{width:44,height:44,backgroundColor:white,borderRadius:22,alignItems:"center",justifyContent:"center",...miniShadow},
  newList:{backgroundColor:forest,borderRadius:24,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:6,minHeight:44,flexShrink:1,paddingHorizontal:15,paddingVertical:8},
  newText:{fontFamily:bold,color:white,fontSize:13,lineHeight:17,flexShrink:1},
  heroTitle:{fontFamily:serif,fontSize:36,lineHeight:42,color:forest,letterSpacing:-.9},
  pressed:{opacity:.78},
  tab:{backgroundColor:white,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:7,borderRadius:24,minHeight:44,maxWidth:235,paddingHorizontal:12,paddingVertical:7,borderWidth:1,borderColor:editorialColors.fieldRule},
  active:{backgroundColor:forest,borderColor:forest},
  label:{fontFamily:bold,fontSize:12,lineHeight:17,color:forest,flexShrink:1},
  empty:{backgroundColor:white,borderRadius:24,padding:18,paddingTop:15,gap:12,...cardShadow},
  table:{alignItems:"center",justifyContent:"center"},
  photo:{position:"absolute",width:"34%",height:"71%",padding:4,backgroundColor:white,borderRadius:14,...miniShadow},
  snap:{width:"100%",height:"100%",borderRadius:10},
  mark:{backgroundColor:forest,width:26,height:26,borderRadius:14,alignItems:"center",justifyContent:"center",position:"absolute",top:9,right:9},
  sun:{backgroundColor:gold,borderRadius:78,alignItems:"center",justifyContent:"center"},
  emptyTitle:{fontFamily:serif,fontSize:26,lineHeight:30,letterSpacing:-.7,color:forest,textAlign:"center"},
  explain:{fontFamily:book,color:editorialColors.savedBody,fontSize:14,lineHeight:21,textAlign:"center"},
  cta:{minHeight:53,backgroundColor:forest,paddingVertical:12,paddingHorizontal:14,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:9,borderRadius:30,marginTop:5},
  ctaText:{color:white,fontFamily:bold,fontSize:14,lineHeight:19,textAlign:"center",flexShrink:1},
  target:{width:80,height:70,borderRadius:11,backgroundColor:forest,alignItems:"center",justifyContent:"center",overflow:"hidden"},
  tile:{flex:1,backgroundColor:white,borderRadius:19,gap:10,padding:14,...miniShadow},
  tileTitle:{fontFamily:bold,fontSize:14,lineHeight:18,color:ink,letterSpacing:-.2},
  badge:{width:37,height:37,borderRadius:20,alignItems:"center",justifyContent:"center"},
  portrait:{width:84,height:84,borderRadius:45,backgroundColor:gold,alignItems:"center",justifyContent:"center"},
  form:{backgroundColor:white,padding:16,borderRadius:20,gap:12,...miniShadow},
  field:{fontFamily:bold,fontSize:15,lineHeight:20,color:ink,flexShrink:1},
  counter:{fontFamily:book,fontSize:12,lineHeight:15,color:editorialColors.count},
  input:{minHeight:53,paddingHorizontal:12,backgroundColor:editorialColors.field,borderWidth:1.5,borderColor:editorialColors.outline,borderRadius:12,fontFamily:book,fontSize:15,color:ink},
  control:{flexDirection:"row",alignItems:"center",justifyContent:"center",borderRadius:24,backgroundColor:editorialColors.softGreen,minHeight:44,maxWidth:"100%",paddingHorizontal:12,gap:6},
  section:{fontFamily:"KlinsmanTypefaceBold",fontSize:22,lineHeight:26,color:forest,marginTop:5},
  feedback:{paddingHorizontal:6,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:7,minHeight:48},
  delete:{flexDirection:"row",alignItems:"center",justifyContent:"center",minHeight:48,gap:7},
});
