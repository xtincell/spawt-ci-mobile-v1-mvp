import { MotionPressable } from "../../src/motion";
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../src/theme/ThemeProvider";
import { useContentRevision } from "../../src/lib/content-sync";
import { supabase } from "../../src/lib/supabase";
import { withReadTimeout } from "../../src/lib/data-read-error";
import { OutingActions } from "../../src/components/OutingActions";
import { MenuItemCard } from "../../src/components/MenuItemCard";
import { PlaceCover } from "../../src/components/PlaceCover";
import { useOutings } from "../../src/store/outings-store";
import { holidayDateLabel, holidayTimeLabel } from "../../src/components/HolidayCalendar";
import { holidayDay } from "../../src/lib/holiday-season";
import { DataLoadNotice } from "../../src/components/DataLoadNotice";
import { useMenuItems } from "../../src/lib/use-menu-items";
interface Item { place_id: string; place_name: string; neighborhood: string; photo_url: string | null; menu_item_id: string | null; dish_name: string | null; price_xof: number | null; observed_on: string | null; event_id?: string | null; event_title?: string | null; event_starts_at?: string | null; event_selected_on?: string | null; event_adult_xof?: number | null;
  event_status?: "confirmed" | "tentative" | "cancelled" | "sold_out" | null; event_date_changed?: boolean | null; }
interface List { title: string; items: Item[]; }
export default function SharedListScreen() {
  const catalog=useMenuItems();
  const { token } = useLocalSearchParams<{ token: string }>(); const router = useRouter();
  const theme = useTheme(); const { t } = useTranslation(); useOutings();
  const revision = useContentRevision(); const [attempt, setAttempt] = useState(0);
  const [list, setList] = useState<List | null>(null); const [loading, setLoading] = useState(true); const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true; setLoading(true); setFailed(false); setList(null);
    void (async () => { try {
      if (!/^[a-f0-9-]{36}$/i.test(token ?? "")) return;
      const { data, error } = await withReadTimeout("shared_list", signal => supabase.rpc("public_outing_list", { p_token: token }).abortSignal(signal));
      if (error) throw error; if (active) setList(data);
    } catch { if (active) setFailed(true); } finally { if (active) setLoading(false); } })();
    return () => { active = false; };
  }, [token, revision, attempt]);
  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.base }}><ScrollView contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.base }}>
    <MotionPressable accessibilityRole="button" style={{ minHeight: 44 }} onPress={() => router.canGoBack() ? router.back() : router.replace("/")}><Text style={{ ...theme.typography.preset.body, color: theme.colors.brand.accent }}>{t("common.back")}</Text></MotionPressable>
    <Text style={{ ...theme.typography.preset.h1, color: theme.colors.text.primary }}>{list?.title ?? t("outings.shared")}</Text>
    <DataLoadNotice loading={loading} failed={failed} onRetry={() => setAttempt(n => n + 1)} />
    {!loading && !failed && !list ? <View style={{gap:theme.spacing.md}}>
      <Text style={{ ...theme.typography.preset.body, color: theme.colors.text.secondary }}>{t("outings.link_unavailable")}</Text>
      <MotionPressable accessibilityRole="button" testID="shared-open-saved" onPress={()=>router.replace("/saved")}
        style={{minHeight:46,alignItems:"center",justifyContent:"center",borderRadius:theme.radius.full,backgroundColor:theme.colors.brand.deep}}>
        <Text style={{...theme.typography.preset.body,color:theme.colors.text.inverse}}>{t("saved.title")}</Text>
      </MotionPressable>
      <MotionPressable accessibilityRole="button" testID="shared-open-home" onPress={()=>router.replace("/(tabs)")}
        style={{minHeight:46,alignItems:"center",justifyContent:"center"}}>
        <Text style={{...theme.typography.preset.body,color:theme.colors.brand.deep}}>{t("nav.feed")}</Text>
      </MotionPressable>
    </View> : null}
    {list?.items.map((item, index) => item.event_id ? (
      <MotionPressable key={item.event_id} accessibilityRole="button" onPress={() => router.push({ pathname: "/fetes/[id]", params: { id: item.event_id, ...(item.event_selected_on ? { day: item.event_selected_on } : {}) } } as never)}>
        <PlaceCover uri={item.photo_url} style={{ height: 180, borderRadius: theme.radius.lg }} />
        <Text style={{ ...theme.typography.preset.h2, color: theme.colors.text.primary }}>{item.event_title}</Text>
        <Text style={{ ...theme.typography.preset.small, color: theme.colors.text.secondary }}>
          {[
            item.event_selected_on && (item.event_date_changed || !item.event_starts_at || holidayDay(item.event_starts_at) !== item.event_selected_on)
              ? holidayDateLabel(item.event_selected_on)
              : item.event_starts_at ? holidayTimeLabel(item.event_starts_at) : null,
            item.place_name,
            item.event_status ? t("holidays.status." + item.event_status) : null,
          ].filter(Boolean).join(" · ")}
        </Text>
        {item.event_date_changed ? <Text style={{ ...theme.typography.preset.small, color: theme.colors.text.secondary }}>{t("holidays.date_changed")}</Text> : null}
        <Text style={{ ...theme.typography.preset.small, color: theme.colors.text.primary }}>
          {item.event_adult_xof == null ? t("holidays.price_pending") : item.event_adult_xof === 0 ? t("holidays.free")
            : t("outings.price", { price: item.event_adult_xof.toLocaleString("fr-CI") })}
        </Text>
      </MotionPressable>
    ) : item.menu_item_id ? <MenuItemCard key={`${item.place_id}-${index}`} item={catalog.items.find(row=>row.id===item.menu_item_id && row.place_id===item.place_id && row.is_published) ?? { id: item.menu_item_id, name: item.dish_name ?? "", place_id: item.place_id, place_name: item.place_name, photo_url: item.photo_url, price_xof: item.price_xof, observed_on: item.observed_on ?? "", is_published: true }} visual /> : <View key={`${item.place_id}-${index}`} style={{ gap: theme.spacing.sm }}>
      <MotionPressable accessibilityRole="button" onPress={() => router.push(`/place/${item.place_id}` as never)}><PlaceCover uri={item.photo_url} style={{ height: 180, borderRadius: theme.radius.lg }} /><Text style={{ ...theme.typography.preset.h2, color: theme.colors.text.primary }}>{item.place_name}</Text><Text style={{ ...theme.typography.preset.small, color: theme.colors.text.secondary }}>{item.neighborhood}</Text></MotionPressable>
      <OutingActions placeId={item.place_id} />
    </View>)}
  </ScrollView></SafeAreaView>;
}
