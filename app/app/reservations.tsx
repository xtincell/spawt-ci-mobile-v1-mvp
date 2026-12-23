// Réservation 1-tap (migration 0042) — « Mes résas » : liste simple des
// demandes envoyées (lieu, groupe, créneau, statut). V1 lecture seule : la
// confirmation se joue hors app (WhatsApp), le statut évolue côté lieu/staff.
// Flag `reservation-1tap` OFF par défaut → redirect feed (pattern rapide).

import { MotionPressable } from "../src/motion";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";

import { useTheme } from "../src/theme/ThemeProvider";
import { Ico } from "../src/components/primitives/Ico";
import { CatMark } from "../src/components/brand/CatMark";
import { listMyReservations } from "../src/lib/data-source";
import type { ReservationRow } from "../src/lib/reservations";
import { useSpawterStore } from "../src/store/spawter-store";
import { useFlag } from "../src/store/feature-flags";

export default function ReservationsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();

  // Hooks AVANT tout early return (leçon R22 — rules of hooks).
  const enabled = useFlag("reservation-1tap");
  const spawter = useSpawterStore((s) => s.spawter);
  const spawterId=spawter?.id;
  const [reload,refresh]=useState(0);
  const [result,setResult]=useState<{owner:string;rows:ReservationRow[]|null}>();
  const rows=result&&result.owner===spawterId?result.rows:undefined;
  useFocusEffect(useCallback(()=>{
    if(!enabled||!spawterId)return;
    let current=true;
    setResult(undefined);
    void listMyReservations(spawterId).then(list=>{
      if(current)setResult({owner:spawterId,rows:list});
    }).catch(()=>{if(current)setResult({owner:spawterId,rows:null});});
    return ()=>{current=false;};
  },[enabled,spawterId,reload]));

  if (!enabled || !spawter) {
    return <Redirect href="/(tabs)" />;
  }

  return (
    <SafeAreaView
      edges={["top"]}
      style={{ flex: 1, backgroundColor: theme.colors.surface.base }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: theme.spacing.base,
          paddingVertical: theme.spacing.sm,
          gap: theme.spacing.base,
        }}
      >
        <MotionPressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t("common.back")}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={{ minWidth: 44, minHeight: 44, justifyContent: "center" }}
        >
          <Ico name="arrow-left" size={22} />
        </MotionPressable>
        <Text
          style={{ ...theme.typography.preset.h1, color: theme.colors.text.primary }}
        >
          {t("resa.mine_title")}
        </Text>
      </View>

      {rows===undefined?<ActivityIndicator testID="resa-loading" color={theme.colors.brand.deep}/>:
      !rows?.length?(
        <View style={{padding:theme.spacing.lg,alignItems:"center",gap:14}}>
          <CatMark pose={rows?"reservation":"erreur"} size={118}/>
          <Text style={{...theme.typography.preset.h2,color:theme.colors.brand.deep,textAlign:"center"}}>
            {rows?t("resa.mine_empty_title"):t("resa.read_failure")}
          </Text>
          {rows&&<Text style={{...theme.typography.preset.body,color:theme.colors.text.secondary,textAlign:"center"}}>{t("resa.mine_empty_body")}</Text>}
          <MotionPressable accessibilityRole="button" testID="resa-retry" onPress={()=>refresh(x=>x+1)} style={{minHeight:44,justifyContent:"center"}}>
            <Text style={{...theme.typography.preset.h3,color:theme.colors.brand.deep}}>{t("common.retry")}</Text>
          </MotionPressable>
        </View>
      ) : (
        <FlatList
          data={rows}
          refreshing={false} onRefresh={()=>refresh(x=>x+1)}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{
            padding: theme.spacing.lg,
            paddingBottom: theme.spacing["2xl"],
          }}
          renderItem={({ item }) => <ReservationLine row={item} />}
        />
      )}
    </SafeAreaView>
  );
}

function ReservationLine({ row }: { row: ReservationRow }) {
  const router=useRouter();
  const theme = useTheme();
  const { t } = useTranslation();

  const statusColor =
    row.status === "confirmed"
      ? theme.colors.state.success
      : row.status === "cancelled"
        ? theme.colors.state.danger
        : theme.colors.text.tertiary;

  const slotLabel = (row.slot_at&&formatSlotFr(row.slot_at)) || t("resa.slot_unset");

  return (
    <MotionPressable accessibilityRole="button" disabled={!row.place_id||!row.place_name} onPress={()=>router.push({pathname:"/place/[id]",params:{id:row.place_id}})}
      testID={`resa-row-${row.id}`}
      style={{
        padding: theme.spacing.base, marginBottom:12,backgroundColor:theme.colors.surface.raised,
        borderRadius:theme.radius.card,borderLeftWidth:5,borderLeftColor:statusColor,
        gap: theme.spacing.xs,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          gap: theme.spacing.base,
        }}
      >
        <Text
          numberOfLines={1}
          style={{
            ...theme.typography.preset.h3,
            color: theme.colors.text.primary,
            flex: 1,
          }}
        >
          {row.place_name.length > 0 ? row.place_name : t("resa.place_unknown")}
        </Text>
        <Text style={{ ...theme.typography.preset.caption, color: statusColor }}>
          {t(`resa.status_${row.status}`)}
        </Text>
      </View>
      <Text style={{ ...theme.typography.preset.body, color: theme.colors.text.secondary }}>
        {t("resa.line_party", { count: row.party_size })} · {slotLabel}
      </Text>
      {row.status==="sent"&&row.channel==="whatsapp"&&<Text style={{...theme.typography.preset.small,color:theme.colors.text.secondary}}>{t("resa.slot_hint")}</Text>}
      {!!row.place_id&&!!row.place_name&&<View style={{flexDirection:"row",gap:6,alignItems:"center",minHeight:40}}><Text style={{...theme.typography.preset.small,color:theme.colors.brand.deep}}>{t("carte.open_place")}</Text><Ico name="arrow-right" color={theme.colors.brand.deep} size={16}/></View>}
    </MotionPressable>
  );
}

/** Créneau court fr — tolérant aux strings invalides (fixtures/DB). */
function formatSlotFr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
