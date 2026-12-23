import { useMemo, useState } from "react";
import { Image, ScrollView, Text, TextInput, View, useWindowDimensions, type ImageSourcePropType } from "react-native";
import { MotionView, MotionPressable, MotionModal } from "../../motion";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { type CatalogDish, inMenuId, leChaMenuId, localMenuPhotography, normalizedMenuText, placeDishes, previewPhotoCredit } from "../../lib/place-menu-catalog";
import { useMenuItems } from "../../lib/use-menu-items";
import { DataLoadNotice } from "../DataLoadNotice";
import { MenuTicket, type FactsProps } from "./EditorialPlace";
import { Ico } from "../primitives/Ico";
import { DishCard, DishSheet } from "./PlaceMenuDish";
import { menuCoverPhoto, menuDishPhoto, menuTicketDishes } from "./place-menu-photos";
import { dishVisual, type DishVisual } from "../../lib/dish-visual";
import { DishVisualImage } from "../DishVisual";

export interface PlaceMenuProps {
  hasPhotos?: boolean;
  facts?: FactsProps | undefined;
  featuredDishId?: string | undefined;
  menuData?: ReturnType<typeof useMenuItems>;
  placeName?: string | undefined;
  locationLabel?: string | undefined;
  onOpenMenu?: () => void;
  onBackToPlace?: (() => void) | undefined;
}

function InfoButton({ open, inverse = false }: { open: () => void; inverse?: boolean }) {
  const { t } = useTranslation();
  const { colors, typography: { preset } } = useTheme();
  return <MotionPressable testID="menu-information" accessibilityRole="button" accessibilityLabel={t("menu_detail.info")} onPress={open}
    style={{ minWidth: 44, minHeight: 44, justifyContent: "center", alignItems: "center" }}>
    <Text style={{ ...preset.h2, color: inverse ? colors.text.inverse : colors.chat.djidji }}>ⓘ</Text>
  </MotionPressable>;
}

interface CoverProps extends PlaceMenuProps { visual?: DishVisual | undefined; photo?: ImageSourcePropType | undefined; onInfo: () => void }
function MenuCover({ placeName, locationLabel, onBackToPlace, photo, visual, onInfo }: CoverProps) {
  const { t } = useTranslation();
  const { colors, spacing, typography: { preset } } = useTheme();
  const { width } = useWindowDimensions();
  const [failed, setFailed] = useState<string>();
  const photoKey = JSON.stringify(photo);
  const illustrated = !!photo && failed !== photoKey;
  return <View style={{ flexDirection: "row", backgroundColor: colors.chat.djidji, minHeight: 176, overflow: "hidden" }}>
    <View style={{ width: illustrated ? "59%" : "100%", justifyContent: "center", paddingHorizontal: spacing.base, paddingVertical: spacing.sm }}>
      {onBackToPlace && <MotionPressable accessibilityRole="button" onPress={onBackToPlace}
        style={{ minHeight: 44, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <Ico name="arrow-left" size={16} color={colors.text.inverse} />
        <Text style={{ ...preset.small, color: colors.text.inverse }}>{t("menu_detail.back_to_place")}</Text>
      </MotionPressable>}
      {!!placeName && <Text style={{ ...preset.body, fontFamily: "Gotham-Medium", color: colors.surface.recommendation }}>{placeName}</Text>}
      <Text accessibilityRole="header" style={{ ...preset.display, fontSize: width < 360 ? 36 : 46, lineHeight: width < 360 ? 41 : 51, letterSpacing: -1.7, color: colors.text.inverse }}>
        {t("menu_detail.preview")}<Text style={{ color: colors.brand.primary }}>.</Text>
      </Text>
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: 44 }}>
        {!!locationLabel && <><Ico name="pin" size={14} color={colors.surface.recommendation} />
          <Text style={{ ...preset.small, marginLeft: spacing.xs, flexShrink: 1, color: colors.surface.recommendation }}>{locationLabel}</Text></>}
        <InfoButton open={onInfo} inverse />
      </View>
    </View>
    {/* La photo remplit un cadre qui prend la hauteur du bandeau : sans cadre, une image
        embarquée s'affiche à sa taille d'origine sous Android (environ cinq écrans de haut). */}
    {illustrated && <View testID="menu-cover-photo" style={{ width: "41%", alignSelf: "stretch", overflow: "hidden", borderTopLeftRadius: 55 }}>
      {visual?<DishVisualImage image={visual} onFailure={()=>setFailed(photoKey)} style={{position:"absolute",top:0,bottom:0,left:0,right:0}}/>:
        <Image source={photo} resizeMode="cover" accessible={false} onError={() => setFailed(photoKey)}
          style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }} />}
    </View>}
  </View>;
}

type CatalogProps = PlaceMenuProps & { placeId: string };
export function PlaceMenuCatalog(props: CatalogProps) {
  return props.menuData ? <CatalogBody {...props} menu={props.menuData} /> : <CatalogWithFetch {...props} />;
}
function CatalogWithFetch(props: CatalogProps) {
  const menu = useMenuItems(props.placeId);
  return <CatalogBody {...props} menu={menu} />;
}
function CatalogBody({ facts, placeId, placeName, locationLabel, onOpenMenu, onBackToPlace, menu, featuredDishId, hasPhotos }: CatalogProps & { menu: ReturnType<typeof useMenuItems> }) {
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const { dish: linked } = useLocalSearchParams<{ dish?: string }>();
  const dishes = useMemo(() => placeDishes(placeId, menu.items), [placeId, menu.items]);
  const families = [...new Set(dishes.map(d => d.family))];
  const [family, setFamily] = useState<string>();
  const [query, setQuery] = useState("");
  const [info, setInfo] = useState(false);
  const [chosen, setChosen] = useState<string | null | undefined>();
  const selected = dishes.find(dish => dish.key === (chosen === undefined && !onOpenMenu ? linked : chosen));
  // Le produit du fil est visible en tête. Un lien de recherche ouvre aussi
  // le détail, puis laisse sa rubrique sélectionnée à la fermeture.
  const featured = dishes.find(d => d.key === (featuredDishId ?? linked));
  const current = family !== undefined && families.includes(family) ? family : featured?.family ?? families[0];
  // La recherche couvre toutes les familles. Effacer restaure la rubrique de départ.
  const words = normalizedMenuText(query).split(/\s+/).filter(Boolean);
  const searching = words.length > 0;
  const groups = new Map<string, CatalogDish[]>();
  for (const dish of featured ? [featured, ...dishes.filter(d => d !== featured)] : dishes) {
    if (searching) {
      const text = normalizedMenuText([dish.name, dish.family, dish.section, dish.description, ...dish.choices,
        ...dish.variants.map(v => v.label), ...(dish.published?.aliases ?? [])].join(" "));
      if (!words.every(word => text.includes(word))) continue;
    } else if (dish.family !== current) continue;
    const heading = searching && dish.family && dish.section && dish.family !== dish.section
      ? [dish.family, dish.section].join(" · ") : dish.section || dish.family;
    const section = groups.get(heading);
    if (section) section.push(dish);
    else groups.set(heading, [dish]);
  }
  const sources = [...new Set(dishes.filter(d => d.observed || d.source).map(d => [
    d.source, d.observed ? t("outings.observed", { date: d.observed.split("-").reverse().join("/") }) : "",
  ].filter(Boolean).join(" · ")))];
  const thumbnails = useMemo(()=>onOpenMenu ? menuTicketDishes(placeId,dishes,featured) : [],[placeId,dishes,featured,!!onOpenMenu]);
  const openInfo = () => setInfo(true);
  const notice = <DataLoadNotice loading={menu.loading && !dishes.length} failed={menu.failed} onRetry={menu.reload} />;
  const empty = !dishes.length && !hasPhotos && !menu.loading && !menu.failed
    ? <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("place.menu_empty_title")}</Text> : null;
  return <View testID="place-native-menu">
    {onOpenMenu ? <MenuTicket placeId={placeId} place={facts?.place} facts={facts} name={placeName} location={locationLabel}
      dishes={thumbnails} info={openInfo} full={onOpenMenu} open={setChosen}>
      {notice}{empty}
      {hasPhotos && !dishes.length ? <MotionPressable testID="open-photo-menu" onPress={onOpenMenu} accessibilityRole="button"
        style={{backgroundColor:colors.chat.djidji, minHeight:48, justifyContent:"center", alignItems:"center", borderRadius:24}}>
        <Text style={{...preset.body,color:colors.text.inverse}}>{t("planches.photo")}</Text>
      </MotionPressable> : null}
    </MenuTicket> : <View style={{ borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.surface.subtle }}>
      <MenuCover visual={featured && dishVisual(placeId,featured)} placeName={placeName} locationLabel={locationLabel} onBackToPlace={onBackToPlace} photo={featured ? menuDishPhoto(placeId, featured) : menuCoverPhoto(placeId, dishes)} onInfo={openInfo} />
      <View style={{ paddingHorizontal: spacing.base, paddingTop: spacing.md, paddingBottom: spacing.lg, gap: spacing.md }}>
        {notice}{empty}
        {linked && !featured && !menu.loading && !menu.failed ? <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("outings.retired")}</Text> : null}
        {!!dishes.length && <>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, borderWidth: 1, borderColor: colors.border.strong,
            borderRadius: radius.md, paddingLeft: spacing.md, backgroundColor: colors.surface.raised }}>
            <Ico name="search" size={18} color={colors.text.secondary} />
            <TextInput testID="menu-search" accessibilityLabel={t("menu_detail.search")} placeholder={t("menu_detail.search")}
              value={query} onChangeText={setQuery} maxLength={120} autoCorrect={false} returnKeyType="search"
              placeholderTextColor={colors.text.tertiary} style={{ ...preset.body, color: colors.text.primary, flex: 1, minHeight: 46 }} />
            {query.length > 0 && <MotionPressable testID="menu-search-clear" accessibilityRole="button" accessibilityLabel={t("common.clear")}
              onPress={() => setQuery("")} style={{ minWidth: 44, minHeight: 44, justifyContent: "center", alignItems: "center" }}>
              <Ico name="close" size={18} color={colors.text.primary} />
            </MotionPressable>}
          </View>
          {!searching && families.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
            {families.map(name => {
              const active = current === name;
              return <MotionPressable accessibilityRole="tab" accessibilityState={{ selected: active }} key={name}
                onPress={() => setFamily(name)} style={{ minHeight: 44, paddingHorizontal: spacing.md, justifyContent: "center",
                  borderRadius: radius.full, backgroundColor: active ? colors.chat.djidji : "transparent" }}>
                <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color: active ? colors.text.inverse : colors.chat.djidji }}>{name || t("menu_detail.other")}</Text>
              </MotionPressable>;
            })}
          </ScrollView>}
          <MotionView preset="fade" replayKey={current ?? ""} style={{ gap: spacing.md }}>
          {[...groups].map(([title, entries]) => <View key={title}>
            {title ? <View style={{ borderBottomWidth: 2, borderBottomColor: colors.chat.djidji, paddingVertical: spacing.sm }}>
              <Text accessibilityRole="header" style={{ ...preset.h1, color: colors.chat.djidji }}>{title}</Text>
            </View> : null}
            {entries.map(dish => <DishCard key={dish.key} dish={dish} photo={menuDishPhoto(placeId, dish)} open={() => setChosen(dish.key)} />)}
          </View>)}
          </MotionView>
          {!groups.size && <Text accessibilityLiveRegion="polite" style={{ ...preset.body, color: colors.text.secondary }}>{t("menu_detail.no_results")}</Text>}
        </>}
      </View>
    </View>}
    {selected && <DishSheet dish={selected} address={placeName} photo={menuDishPhoto(placeId, selected)} close={() => setChosen(null)} />}
    {info && <MotionModal visible transparent animationType="fade" onRequestClose={() => setInfo(false)}>
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: colors.overlay.modal }}>
        <SafeAreaView style={{ maxHeight: "85%", backgroundColor: colors.surface.raised, padding: spacing.lg, gap: spacing.md, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg }}>
          <Text accessibilityRole="header" style={{ ...preset.h2, color: colors.text.primary }}>{t("menu_detail.info")}</Text>
          <ScrollView>{sources.length ? sources.map(s => <Text key={s} style={{ ...preset.body, color: colors.text.secondary, marginBottom: spacing.sm }}>{s}</Text>)
            : <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("menu_detail.no_metadata")}</Text>}
            {placeId === inMenuId && <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("menu_detail.photo_credit", { credit: "IN’ Concept Store · Brunch" })}</Text>}
            {localMenuPhotography && placeId === leChaMenuId && dishes.some(d => d.photoUrl?.includes("eda-dostavka.com")) && <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("menu_detail.photo_credit", { credit: previewPhotoCredit })}</Text>}
          </ScrollView>
          <MotionPressable accessibilityRole="button" onPress={() => setInfo(false)} style={{ minHeight: 44, justifyContent: "center" }}><Text style={{ ...preset.body, color: colors.brand.accent }}>{t("common.close")}</Text></MotionPressable>
        </SafeAreaView>
      </View>
    </MotionModal>}
  </View>;
}

