// Horaires souhaités uniquement. La disponibilité est confirmée par le lieu.
import { useEffect, useRef, useState } from "react";
import { Image, Platform, ScrollView, Text, View } from "react-native";
import { MotionPressable, MotionModal } from "../../motion";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "../primitives/Ico";
import { CatMark } from "../brand/CatMark";
import { clampPartySize, PARTY_SIZE_MAX, PARTY_SIZE_MIN } from "../../lib/reservations";

interface Props {
  visible: boolean;
  placeName: string;
  coverUrl?: string | null | undefined;
  neighborhood?: string | null | undefined;
  onConfirm: (partySize: number, slotAt: string | null) => void | Promise<void>;
  onClose: () => void;
}

function plusDays(day: Date, n: number) {
  const next = new Date(day);
  next.setDate(next.getDate()+n);
  return next;
}

export function ReservationSheet({ visible, placeName, coverUrl, neighborhood, onConfirm, onClose }: Props) {
  const {colors, radius, typography:{preset}}=useTheme();
  const {t}=useTranslation();
  const [partySize,setPartySize]=useState(2);
  const [date,setDate]=useState(()=>new Date());
  const [slot,setSlot]=useState<Date|null>(null);
  const [picker,setPicker]=useState<"date"|"time"|null>(null);
  const [now,setNow]=useState(()=>new Date());
  const [failed,setFailed]=useState(false);
  const [busy,setBusy]=useState(false);
  const sending=useRef(false);
  useEffect(()=>{
    if(!visible)return;
    const start=new Date();
    setDate(start);setNow(start);setSlot(null);setPicker(null);setPartySize(2);setFailed(false);
    const timer=setInterval(()=>setNow(new Date()),30000);
    return ()=>clearInterval(timer);
  },[visible,placeName]);
  if(!visible)return null;
  const ink=colors.brand.deep;
  const text={...preset.small,fontFamily:"Gotham-Medium",color:ink};
  const title={...preset.h3,color:ink};
  const expired=!!slot&&slot<=now;
  const chooseDate=(day:Date)=>{
    setDate(day);
    if(slot){
      const moved=new Date(day);
      moved.setHours(slot.getHours(),slot.getMinutes(),0,0);
      setSlot(moved>new Date()?moved:null);
    }
  };
  const pick=(event:DateTimePickerEvent,value?:Date)=>{
    if(Platform.OS==="android")setPicker(null);
    if(!value||event.type==="dismissed")return;
    if(Platform.OS==="android"&&picker==="date"){chooseDate(value);setPicker("time");return;}
    const day=new Date(Platform.OS==="ios"?value:date);
    day.setHours(value.getHours(),value.getMinutes(),0,0);
    setDate(day);setSlot(day);
  };
  const submit=async()=>{
    if(sending.current)return;
    const current=new Date();
    if(slot&&slot<=current){setNow(current);return;}
    sending.current=true;setBusy(true);
    try { await onConfirm(partySize,slot?.toISOString()??null); }
    finally { sending.current=false;setBusy(false); }
  };
  const dates=Array.from({length:7},(_,i)=>plusDays(now,i));
  const slotText=slot?slot.toLocaleString("fr-FR",{weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}):t("resa.slot_unset");
  const action=(id:string,label:string,selected:boolean,press:()=>void,disabled=false)=>(
    <MotionPressable key={id} accessibilityRole="button" accessibilityState={{selected,disabled}} disabled={disabled}
      testID={id} onPress={press} style={{minHeight:44,flex:1,borderRadius:radius.full,alignItems:"center",justifyContent:"center",
        backgroundColor:selected?ink:colors.surface.subtle,opacity:disabled?.4:1}}>
      <Text style={{...text,color:selected?colors.text.inverse:ink}}>{label}</Text>
    </MotionPressable>
  );
  return <MotionModal visible transparent animationType="slide" onRequestClose={onClose}>
    <View style={{flex:1,justifyContent:"flex-end",backgroundColor:colors.overlay.modal}}>
      <SafeAreaView edges={["bottom"]} style={{backgroundColor:colors.surface.raised,maxHeight:"94%",overflow:"hidden",borderTopLeftRadius:radius.xl,borderTopRightRadius:radius.xl}}>
        <ScrollView contentContainerStyle={{paddingBottom:12}}>
          <View style={{backgroundColor:ink,minHeight:136,justifyContent:"space-between",padding:16}}>
            {!!coverUrl&&!failed?<Image source={{uri:coverUrl}} onError={()=>setFailed(true)} accessible={false} style={{position:"absolute",inset:0}}/>:
              <View style={{position:"absolute",right:46,top:0}}><CatMark pose="reservation" size={108}/></View>}
            <LinearGradient colors={["rgba(0,0,0,.38)","transparent","rgba(0,27,21,.95)"]} style={{position:"absolute",inset:0}}/>
            <View style={{flexDirection:"row",alignItems:"center",gap:12}}>
              <Text numberOfLines={2} style={{...text,color:colors.text.inverse,flex:1}}>{[neighborhood,t("resa.button")].filter(Boolean).join(" · ")}</Text>
              <MotionPressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t("common.cancel")} style={{width:44,height:44,alignItems:"center",justifyContent:"center",backgroundColor:colors.overlay.glass,borderRadius:22}}><Ico name="close" color={colors.text.inverse} size={20}/></MotionPressable>
            </View>
            <Text accessibilityRole="header" style={{...preset.h1,color:colors.text.inverse}}>{placeName}</Text>
          </View>
          <View style={{padding:16,gap:10}}>
            <Text style={title}>{date.toLocaleDateString("fr-FR",{month:"long",year:"numeric"})}</Text>
            <View style={{flexDirection:"row",gap:3}}>
              {dates.map((day,i)=>{
                const selected=day.toDateString()===date.toDateString();
                return <MotionPressable key={day.toDateString()} testID={"resa-date-"+i} onPress={()=>chooseDate(day)}
                  accessibilityLabel={day.toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"})}
                  accessibilityRole="button" accessibilityState={{selected}} style={{backgroundColor:selected?colors.brand.honey:colors.surface.subtle,alignItems:"center",justifyContent:"center",minHeight:54,flex:1,borderRadius:radius.sm}}>
                  <Text style={{...text,fontSize:10}}>{day.toLocaleDateString("fr-FR",{weekday:"short"}).replace(".","")}</Text>
                  <Text style={title}>{day.getDate()}</Text>
                </MotionPressable>;
              })}
            </View>
            <Text style={title}>{t("resa.slot_label")}</Text>
            <View style={{flexDirection:"row",gap:5}}>
              {[12,13.5,18,19.5,20.5].map(hour=>{
                const at=new Date(date);at.setHours(hour|0,hour%1?30:0,0,0);
                return action("resa-hour-"+hour,at.getHours()+" h"+(at.getMinutes()?" 30":""),slot?.getTime()===at.getTime(),()=>setSlot(at),at<=now);
              })}
            </View>
            {Platform.OS!=="web"&&<MotionPressable testID="resa-slot-field" accessibilityRole="button" onPress={()=>setPicker(picker?null:"date")} style={{flexDirection:"row",alignItems:"center",gap:8,minHeight:44}}>
              <Ico name="clock" size={17} color={ink}/><Text style={text}>{t("resa.slot_aria")}</Text><Ico name="chevron-right" size={16} color={ink}/>
            </MotionPressable>}
            {picker&&<DateTimePicker testID="resa-slot-picker" value={slot??date} mode={Platform.OS==="ios"?"datetime":picker} display={Platform.OS==="ios"?"spinner":"default"} minimumDate={now} onChange={pick}/>}
            <Text style={title}>{t("resa.party_label")}</Text>
            <View style={{flexDirection:"row",alignItems:"center",gap:4}}>
              {[1,2,3,4,5,6].map(n=>action("resa-count-"+n,String(n),partySize===n,()=>setPartySize(n)))}
            </View>
            <View style={{flexDirection:"row",alignItems:"center",gap:7,backgroundColor:colors.surface.subtle,borderRadius:radius.md,paddingHorizontal:6}}>
              <Text testID="resa-slot-summary" style={{...text,flex:1,padding:7,color:expired?colors.state.danger:ink}}>{slotText}</Text>
              {slot&&<MotionPressable accessibilityRole="button" accessibilityLabel={t("resa.slot_unset")} onPress={()=>setSlot(null)} style={{minHeight:44,minWidth:34,justifyContent:"center"}}><Ico name="close" size={16} color={ink}/></MotionPressable>}
              <StepperButton icon="arrow-down" onPress={()=>setPartySize(clampPartySize(partySize-1))} disabled={partySize<=PARTY_SIZE_MIN} aria={t("resa.party_minus_aria")} testID="resa-party-minus"/>
              <Text testID="resa-party-size" style={title}>{partySize}</Text>
              <StepperButton icon="arrow-up" onPress={()=>setPartySize(clampPartySize(partySize+1))} disabled={partySize>=PARTY_SIZE_MAX} aria={t("resa.party_plus_aria")} testID="resa-party-plus"/>
            </View>
            <Text style={{...preset.small,color:colors.text.secondary}}>{t("resa.slot_hint")}</Text>
            <MotionPressable testID="resa-confirm" accessibilityRole="button" disabled={expired||busy} accessibilityState={{disabled:expired||busy}} onPress={()=>void submit()} style={{flexDirection:"row",minHeight:50,borderRadius:radius.full,paddingHorizontal:20,backgroundColor:ink,opacity:expired||busy?.5:1,alignItems:"center",justifyContent:"space-between"}}>
              <Text style={{...title,color:colors.text.inverse}}>{t("resa.cta")}</Text><Ico name="arrow-right" color={colors.brand.honey} size={20}/>
            </MotionPressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  </MotionModal>;
}

function StepperButton({
  icon,
  disabled,
  aria,
  testID,
  onPress,
}: {
  icon: "arrow-up" | "arrow-down";
  disabled: boolean;
  aria: string;
  testID: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <MotionPressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={aria}
      accessibilityState={{ disabled }}
      testID={testID}
      style={({ pressed }) => ({
        width: 48,
        height: 48,
        borderRadius: theme.radius.full,
        borderWidth: 1,
        borderColor: disabled ? theme.colors.border.subtle : theme.colors.border.strong,
        alignItems: "center",
        justifyContent: "center",
        opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
      })}
    >
      <Ico
        name={icon}
        size={20}
        color={disabled ? theme.colors.text.tertiary : theme.colors.text.primary}
      />
    </MotionPressable>
  );
}
