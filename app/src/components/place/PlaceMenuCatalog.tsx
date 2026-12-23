import { useMemo, useRef, useState } from "react";
import { Image, Modal, Pressable, ScrollView, Text, View, useWindowDimensions, type ImageSourcePropType } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { type CatalogDish, inMenuId, leChaMenuId, localMenuPhotography, menuPreviews, placeDishes, previewPhotoCredit } from "../../lib/place-menu-catalog";
import { useMenuItems } from "../../lib/use-menu-items";
import { DataLoadNotice } from "../DataLoadNotice";
import { CarouselNav } from "../CarouselNav";
import { Ico } from "../primitives/Ico";
import { DishCard, DishSheet } from "./PlaceMenuDish";
import { menuCoverPhoto, menuDishPhoto } from "./place-menu-photos";

export interface PlaceMenuProps {
  menuData?: ReturnType<typeof useMenuItems>;
  placeName?: string | undefined;
  locationLabel?: string | undefined;
  onOpenMenu?: () => void;
  onBackToPlace?: (() => void) | undefined;
}

function InfoButton({ open, inverse = false }: { open: () => void; inverse?: boolean }) {
  const { t } = useTranslation();
  const { colors, typography: { preset } } = useTheme();
  return <Pressable testID="menu-information" accessibilityRole="button" accessibilityLabel={t("menu_detail.info")} onPress={open}
    style={{ minWidth: 44, minHeight: 44, justifyContent: "center", alignItems: "center" }}>
    <Text style={{ ...preset.h2, color: inverse ? colors.text.inverse : colors.chat.djidji }}>ⓘ</Text>
  </Pressable>;
}

interface CoverProps extends PlaceMenuProps { photo?: ImageSourcePropType | undefined; onInfo: () => void }
function MenuCover({ placeName, locationLabel, onBackToPlace, photo, onInfo }: CoverProps) {
  const { t } = useTranslation();
  const { colors, spacing, typography: { preset } } = useTheme();
  const { width } = useWindowDimensions();
  const [failed, setFailed] = useState<string>();
  const photoKey = JSON.stringify(photo);
  const illustrated = !!photo && failed !== photoKey;
  return <View style={{ flexDirection: "row", backgroundColor: colors.chat.djidji, minHeight: 176, overflow: "hidden" }}>
    <View style={{ width: illustrated ? "59%" : "100%", justifyContent: "center", paddingHorizontal: spacing.base, paddingVertical: spacing.sm }}>
      {onBackToPlace && <Pressable accessibilityRole="button" onPress={onBackToPlace}
        style={{ minHeight: 44, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <Ico name="arrow-left" size={16} color={colors.text.inverse} />
        <Text style={{ ...preset.small, color: colors.text.inverse }}>{t("menu_detail.back_to_place")}</Text>
      </Pressable>}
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
      <Image source={photo} resizeMode="cover" accessible={false} onError={() => setFailed(photoKey)}
        style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }} />
    </View>}
  </View>;
}

type CatalogProps = PlaceMenuProps & { placeId: string; hasPhotos?: boolean };
export function PlaceMenuCatalog(props: CatalogProps) {
  return props.menuData ? <CatalogBody {...props} menu={props.menuData} /> : <CatalogWithFetch {...props} />;
}
function CatalogWithFetch(props: CatalogProps) {
  const menu = useMenuItems(props.placeId);
  return <CatalogBody {...props} menu={menu} />;
}
function CatalogBody({ placeId, placeName, locationLabel, onOpenMenu, onBackToPlace, menu, hasPhotos }: CatalogProps & { menu: ReturnType<typeof useMenuItems> }) {
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const { width } = useWindowDimensions();
  const { dish: linked } = useLocalSearchParams<{ dish?: string }>();
  const dishes = useMemo(() => placeDishes(placeId, menu.items), [placeId, menu.items]);
  const families = [...new Set(dishes.map(d => d.family))];
  const [family, setFamily] = useState("");
  const [info, setInfo] = useState(false);
  const [chosen, setChosen] = useState<string | null | undefined>();
  const [slide, setSlide] = useState(0);
  const rail = useRef<ScrollView>(null);
  const selected = dishes.find(dish => dish.key === (chosen === undefined && !onOpenMenu ? linked : chosen));
  const current = families.includes(family) ? family : families[0];
  // Une seule recherche, dans le bandeau de la fiche (02/12/2026) : elle trouve aussi les plats.
  // Le menu se parcourt par familles.
  const groups = new Map<string, CatalogDish[]>();
  for (const dish of dishes) {
    if (dish.family !== current) continue;
    const heading = dish.section || dish.family;
    const section = groups.get(heading);
    if (section) section.push(dish);
    else groups.set(heading, [dish]);
  }
  const sources = [...new Set(dishes.filter(d => d.observed || d.source).map(d => [
    d.source, d.observed ? t("outings.observed", { date: d.observed.split("-").reverse().join("/") }) : "",
  ].filter(Boolean).join(" · ")))];
  // La sélection de l'Aperçu : les plats qui ont une photo d'abord (03/12/2026), puis la sélection habituelle.
  const thumbnails = onOpenMenu ? [...new Set([...dishes.filter(dish => menuDishPhoto(placeId, dish)), ...menuPreviews(dishes, placeId)])].slice(0, 3) : [];
  const reservePhoto = thumbnails.length > 0;
  const openInfo = () => setInfo(true);
  const cardWidth = Math.min(Math.round(width * 0.64), 260);
  const step = cardWidth + spacing.md;
  const goSlide = (delta: number) => {
    const next = Math.min(thumbnails.length - 1, Math.max(0, slide + delta));
    rail.current?.scrollTo({ x: next * step, animated: true });
    setSlide(next);
  };
  const notice = <DataLoadNotice loading={menu.loading && !dishes.length} failed={menu.failed} onRetry={menu.reload} />;
  const empty = !dishes.length && !hasPhotos && !menu.loading && !menu.failed
    ? <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("place.menu_empty_title")}</Text> : null;
  return <View testID="place-native-menu">
    {/* « Au menu » de l'Aperçu, comme la maquette (03/12/2026) : une carte, « Sélection de la carte 1 / 3 »,
        les plats en carrousel (le suivant dépasse), puis « Voir tout le menu » en bouton plein. */}
    {onOpenMenu ? <View testID="place-menu-card" style={{ padding: spacing.base, gap: spacing.md, borderRadius: radius.lg, borderWidth: 1,
      borderColor: colors.border.subtle, backgroundColor: colors.surface.raised, overflow: "hidden" }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Text accessibilityRole="header" style={{ ...preset.display, fontSize: 24, lineHeight: 28, flex: 1, color: colors.text.primary }}>{t("menu_detail.preview")}</Text>
        <InfoButton open={openInfo} />
      </View>
      {notice}{empty}
      {!!thumbnails.length && <>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
          <Text style={{ ...preset.h3, textTransform: "none", letterSpacing: 0, flexShrink: 1, color: colors.brand.deep }}>{t("menu_detail.selection")}</Text>
          {thumbnails.length > 1 ? <CarouselNav index={slide} count={thumbnails.length} onPrevious={() => goSlide(-1)} onNext={() => goSlide(1)}
            previousLabel={t("home.carousel_previous")} nextLabel={t("home.carousel_next")} /> : null}
        </View>
        <ScrollView ref={rail} horizontal showsHorizontalScrollIndicator={false} snapToInterval={step} decelerationRate="fast"
          scrollEventThrottle={32} onScroll={e => setSlide(Math.max(0, Math.min(thumbnails.length - 1, Math.round(e.nativeEvent.contentOffset.x / step))))}
          style={{ marginRight: -spacing.base }} contentContainerStyle={{ gap: spacing.md, alignItems: "stretch", paddingRight: spacing.base }}>
          {thumbnails.map(dish => <DishCard key={dish.key} dish={dish} photo={menuDishPhoto(placeId, dish)}
            reservePhoto={reservePhoto} width={cardWidth} open={() => setChosen(dish.key)} />)}
        </ScrollView>
      </>}
      {thumbnails.length > 0 || hasPhotos ? (
        <Pressable testID={thumbnails.length ? "open-full-menu" : "open-photo-menu"} accessibilityRole="button" onPress={onOpenMenu}
          style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: spacing.base, flexDirection: "row", alignItems: "center", justifyContent: "center",
            gap: spacing.sm, backgroundColor: colors.brand.deep, borderRadius: radius.full, opacity: pressed ? 0.85 : 1 })}>
          <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", fontSize: 15, color: colors.text.inverse }}>{t("menu_detail.full")}</Text>
          <Ico name="arrow-right" size={17} color={colors.text.inverse} />
        </Pressable>
      ) : null}
    </View> : <View style={{ borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.surface.subtle }}>
      <MenuCover placeName={placeName} locationLabel={locationLabel} onBackToPlace={onBackToPlace} photo={menuCoverPhoto(placeId, dishes)} onInfo={openInfo} />
      <View style={{ paddingHorizontal: spacing.base, paddingTop: spacing.md, paddingBottom: spacing.lg, gap: spacing.md }}>
        {notice}{empty}
        {!!dishes.length && <>
          {families.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
            {families.map(name => {
              const active = current === name;
              return <Pressable accessibilityRole="tab" accessibilityState={{ selected: active }} key={name}
                onPress={() => setFamily(name)} style={{ minHeight: 44, paddingHorizontal: spacing.md, justifyContent: "center",
                  borderRadius: radius.full, backgroundColor: active ? colors.chat.djidji : "transparent" }}>
                <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color: active ? colors.text.inverse : colors.chat.djidji }}>{name || t("menu_detail.other")}</Text>
              </Pressable>;
            })}
          </ScrollView>}
          {[...groups].map(([title, entries]) => <View key={title}>
            {title ? <View style={{ borderBottomWidth: 2, borderBottomColor: colors.chat.djidji, paddingVertical: spacing.sm }}>
              <Text accessibilityRole="header" style={{ ...preset.h1, color: colors.chat.djidji }}>{title}</Text>
            </View> : null}
            {entries.map(dish => <DishCard key={dish.key} dish={dish} photo={menuDishPhoto(placeId, dish)} open={() => setChosen(dish.key)} />)}
          </View>)}
          {!groups.size && <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("menu_detail.no_results")}</Text>}
        </>}
      </View>
    </View>}
    {selected && <DishSheet dish={selected} photo={menuDishPhoto(placeId, selected)} close={() => setChosen(null)} />}
    {info && <Modal visible transparent animationType="fade" onRequestClose={() => setInfo(false)}>
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: colors.overlay.modal }}>
        <SafeAreaView style={{ maxHeight: "85%", backgroundColor: colors.surface.raised, padding: spacing.lg, gap: spacing.md, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg }}>
          <Text accessibilityRole="header" style={{ ...preset.h2, color: colors.text.primary }}>{t("menu_detail.info")}</Text>
          <ScrollView>{sources.length ? sources.map(s => <Text key={s} style={{ ...preset.body, color: colors.text.secondary, marginBottom: spacing.sm }}>{s}</Text>)
            : <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("menu_detail.no_metadata")}</Text>}
            {placeId === inMenuId && <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("menu_detail.photo_credit", { credit: "IN’ Concept Store · Brunch" })}</Text>}
            {localMenuPhotography && placeId === leChaMenuId && dishes.some(d => d.photoUrl?.includes("eda-dostavka.com")) && <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("menu_detail.photo_credit", { credit: previewPhotoCredit })}</Text>}
          </ScrollView>
          <Pressable accessibilityRole="button" onPress={() => setInfo(false)} style={{ minHeight: 44, justifyContent: "center" }}><Text style={{ ...preset.body, color: colors.brand.accent }}>{t("common.close")}</Text></Pressable>
        </SafeAreaView>
      </View>
    </Modal>}
  </View>;
}

