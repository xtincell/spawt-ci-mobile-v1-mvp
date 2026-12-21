import { Alert, Image, Pressable, Text, View, useWindowDimensions } from "react-native";
import { HomeEditionCard } from "./HomeEditionCard";
import { useHomeProducts } from "../lib/home-products";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { useOutings } from "../store/outings-store";
import { useMenuItems } from "../lib/use-menu-items";
import type { PlaceWithScore } from "../lib/matching";
import { MenuItemCard } from "./MenuItemCard";
import { DataLoadNotice } from "./DataLoadNotice";
import { ExploreCollections } from "./ExploreCollections";
import { Ico } from "./primitives/Ico";
import { FicheButton } from "./place/FicheButton";
import { SectionHead } from "./HomeFeedSections";

export function EditorialDiscovery({ buttonOnly = false }: { buttonOnly?: boolean } = {}) {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const open = () => router.push({ pathname: "/place/[id]", params: {
    id: "ef8f3289-a9ca-56f0-899c-f95f93ee9c75", ref: "feed", vue: "apercu",
  } });
  const Surface = buttonOnly ? View : Pressable;
  return <>
    <Surface testID="home-le-cha-preview"
      {...(buttonOnly ? {} : { accessibilityRole: "button" as const, accessibilityLabel: t("home.le_cha_open"), onPress: open })}
      style={{
        margin: theme.spacing.base, borderRadius: theme.radius.card, overflow: "hidden",
        backgroundColor: theme.colors.surface.raised, borderColor: theme.colors.border.subtle,
        borderWidth: 1,
      }}>
      {/* Cadre aux proportions fixes : sans lui, Android affiche l'image à sa taille d'origine. */}
      <View style={{ width: "100%", aspectRatio: 1.7, overflow: "hidden" }}>
        <Image source={require("../../assets/editorial/le-cha.jpg")} resizeMode="cover"
          accessible={false} style={{ width: "100%", height: "100%" }} />
      </View>
      <View style={{ padding: theme.spacing.base, gap: theme.spacing.xs }}>
        <Text style={{ ...theme.typography.preset.caption, color: theme.colors.brand.accent }}>{t("home.le_cha_context")}</Text>
        <Text style={{ ...theme.typography.preset.h2, color: theme.colors.text.primary }}>{t("home.le_cha_title")}</Text>
        {buttonOnly ? <FicheButton label={t("home.le_cha_open")} onPress={open} /> : <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: theme.spacing.sm }}>
          <Text style={{ ...theme.typography.preset.body, color: theme.colors.text.secondary, flexShrink: 1 }}>{t("home.le_cha_open")}</Text>
          <Ico name="chevron-right" size={18} color={theme.colors.brand.accent} />
        </View>}
      </View>
    </Surface>
    {!buttonOnly ? <ExploreCollections preview /> : null}
  </>;
}
export function OutingDiscovery({ ranked, buttonOnly = false, onOpen, hasGps=false, refreshKey=0 }: {
  ranked: readonly PlaceWithScore[]; buttonOnly?: boolean; hasGps?:boolean; refreshKey?:number;
  onOpen?:(item:PlaceWithScore,tab?:"avis",dishId?:string)=>void;
}) {
  const theme = useTheme(); const { t } = useTranslation(); const router = useRouter();
  const {width}=useWindowDimensions();
  const outings = useOutings(); const menu = useMenuItems();
  const order = new Map(ranked.map((r, i) => [r.place.id, i]));
  const chosen = new Set(outings.snapshot.choices.map(choice => choice.place_id));
  const upcoming = ranked.filter(item => chosen.has(item.place.id)).slice(0, 2);
  const seen = new Set<string>();
  const dishes = menu.items.filter(d => d.is_published && order.has(d.place_id) && !outings.snapshot.dismissed.includes(d.place_id))
    .sort((a, b) => order.get(a.place_id)! - order.get(b.place_id)!)
    .filter(d => { if (seen.has(d.place_id)) return false; seen.add(d.place_id); return true; }).slice(0, 3);
  const ink = { ...theme.typography.preset.body, color: theme.colors.brand.accent };
  const highlights=useHomeProducts(onOpen?dishes.map(d=>d.place_id).join("|"):"",refreshKey);
  return <View style={{ paddingHorizontal: theme.spacing.base, paddingVertical: theme.spacing.lg, gap: theme.spacing.base }}>
    {dishes.length || menu.failed ? <SectionHead icon="fork" pine title={t("outings.dishes")} /> : null}
    <DataLoadNotice loading={menu.loading} failed={menu.failed} onRetry={menu.reload} />
    {dishes.map((item,index) => {
      const row=ranked[order.get(item.place_id)!];
      const products=highlights.get(item.place_id);
      return <View key={item.id} testID={"discovery-"+item.place_id}>
        {row && products?.length && onOpen ?
          <HomeEditionCard item={row} products={products} index={index} hasGps={hasGps}
            width={width-2*theme.spacing.base} placement="adresse"
            onPress={()=>onOpen(row)} onOpenProduct={dishId=>onOpen(row,undefined,dishId)}
            onOpenReviews={()=>onOpen(row,"avis")}/> :
          <MenuItemCard buttonOnly={buttonOnly} item={item} visual />}
        <Pressable accessibilityRole="button" style={{ minHeight: 44, justifyContent: "center" }}
          onPress={() => void outings.perform("dismiss", { place_id: item.place_id }).catch(() => Alert.alert(t("outings.failed")))}>
          <Text style={ink}>{t("outings.not_for_me")}</Text>
        </Pressable>
      </View>;
    })}
    <View style={{ borderTopWidth: 1, borderColor: theme.colors.border.subtle, paddingTop: theme.spacing.sm, gap: theme.spacing.xs }}>
      {upcoming.length > 0 ? (
        <>
          <Text accessibilityRole="header" style={{ ...theme.typography.preset.h2, color: theme.colors.text.primary }}>{t("outings.resume")}</Text>
          {upcoming.map(({ place }) => (
            <Pressable key={place.id} accessibilityRole="button"
              style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: theme.spacing.sm }}
              onPress={() => router.push({ pathname: "/place/[id]", params: { id: place.id, ref: "feed" } })}>
              <Ico name="pin" size={18} color={theme.colors.brand.accent} />
              <Text style={{ flex: 1, ...theme.typography.preset.body, color: theme.colors.text.primary }}>{place.name}</Text>
              <Ico name="chevron-right" size={16} color={theme.colors.text.secondary} />
            </Pressable>
          ))}
        </>
      ) : null}
      <Pressable accessibilityRole="button" style={{ minHeight: 44, flexDirection: "row", gap: theme.spacing.sm, alignItems: "center" }} onPress={() => router.push("/saved")}>
        <Ico name="bookmark" size={18} color={theme.colors.brand.accent} /><Text style={ink}>{t("outings.browse")}</Text>
      </Pressable>
    </View>
  </View>;
}
