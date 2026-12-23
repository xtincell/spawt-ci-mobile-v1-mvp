import { editorialColors } from "../theme/tokens";
import { ExploreCollections, DuoEditorial } from "./ExploreCollections";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ViewToken,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { useHomeProducts } from "../lib/home-products";
import { selectHomeEditorial } from "../lib/home-editorial";
import type { PlaceWithScore } from "../lib/matching";
import type { ModeKey } from "./ModeStories";
import type { PlaceActivityMap } from "../lib/place-activity";
import { CarouselNav } from "./CarouselNav";
import { ModeHeader } from "./ModeHeader";
import { useReducedMotion } from "../motion";
import { HomePlaceCard, homeCardPhotoHeight } from "./HomePlaceCard";
import { DEFAULT_BAND_PLACEMENT, type BandPlacement } from "./PracticalBand";

/** Photo la plus courte qu'accepte une carte ajustée à l'écran : le bandeau et le macaron y tiennent encore. */
const MIN_FITTED_PHOTO = 120;

// Le visuel de secours vit dans son fichier ; la fiche l'importe encore d'ici.
export { EditorialArtwork } from "./EditorialArtwork";

export function HomeEditorial({
  mode,
  ranked,
  onPlacePress,
  onImpression,
  activity,
  inventoryPending = false,
  refreshKey = 0,
  hasGps = false,
  placement = DEFAULT_BAND_PLACEMENT,
  availableHeight,
  inlineCity,
  buttonOnly = false,
  productsEnabled = false,
}: {
  mode: ModeKey;
  ranked: readonly PlaceWithScore[];
  /** Ouvre la fiche ; `"avis"` l'ouvre sur ses avis (le verso de la carte dans l'app). */
  onPlacePress: (item: PlaceWithScore, tab?: "avis", dishId?: string) => void;
  refreshKey?: number;
  inventoryPending?: boolean;
  onImpression?: (item: PlaceWithScore, index: number) => void;
  activity?: PlaceActivityMap;
  /** Vrai seulement quand la position du spawter vient du GPS : sans elle, aucun trajet n'est chiffré. */
  hasGps?: boolean;
  /** Où vit le bandeau pratique des cartes : sur la photo (par défaut) ou sous l'adresse. */
  placement?: BandPlacement;
  /** Espace visible entre le haut de la section et la barre de navigation. */
  availableHeight?: number | undefined;
  inlineCity?: string | undefined;
  buttonOnly?: boolean;
  productsEnabled?: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const places = useMemo(
    () => selectHomeEditorial(ranked, mode),
    [ranked, mode],
  );
  const report = useRef(onImpression);
  report.current = onImpression;
  const seen = useRef(new Set<string>());
  useEffect(() => {
    seen.current.clear();
  }, [mode, ranked]);
  const viewability = useRef({
    itemVisiblePercentThreshold: 50,
    minimumViewTime: 500,
  }).current;
  const onVisible = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      for (const token of viewableItems) {
        const card = token.item as PlaceWithScore;
        if (!card?.place || token.index === null || seen.current.has(card.place.id))
          continue;
        seen.current.add(card.place.id);
        report.current?.(card, token.index);
      }
    },
  ).current;

  // Carrousel : rang affiché (« 1 / 3 ») et hauteur commune de la légende,
  // pour que les photos gardent le même format d'une carte à l'autre.
  const rail = useRef<FlatList<PlaceWithScore>>(null);
  const reduced=useReducedMotion();
  const [current, setCurrent] = useState(0);
  const [legendHeight, setLegendHeight] = useState(0);
  // La carte entière tient à l'écran (règle d'Alexandre, 29/11/2026) : entre le haut du carrousel
  // et la barre du bas, c'est la photo qui cède la place, sans plancher autre que celui du bandeau.
  const [railTop, setRailTop] = useState(0);
  const [rest, setRest] = useState(0);
  const ids = places.map((item) => item.place.id).join("|");
  const products = useHomeProducts(productsEnabled ? ids : "", refreshKey);
  useEffect(() => {
    setCurrent(0);
    setLegendHeight(0);
    setRest(0);
    rail.current?.scrollToOffset?.({offset:0,animated:false});
  }, [ids, placement, width, inlineCity, productsEnabled]);

  if (mode === "selections")
    return <ExploreCollections refreshKey={refreshKey} />;
  if (mode === "duo") return <DuoEditorial refreshKey={refreshKey} />;
  // La carte suivante dépasse toujours de 24 px : marge de 16, écart de 12, 24 visibles.
  const cardWidth = Math.min(width - (productsEnabled ? (places.length===1?32:44) : theme.spacing.base + theme.spacing.md + theme.spacing.lg), 440);
  const step = cardWidth + theme.spacing.md;
  const natural = productsEnabled ? Math.floor(cardWidth * .94) : homeCardPhotoHeight(cardWidth);
  const paddingTop = productsEnabled ? (inlineCity ? 2 : 7) : theme.spacing.xs;
  // Même sur 320 × 568, le bouton d'enregistrement garde ses 44 px sur la photo.
  const minimum = productsEnabled ? 70 : MIN_FITTED_PHOTO;
  // La patte centrale dépasse de la barre. Le repère de trajet reste au-dessus.
  const room = availableHeight === undefined ? natural
    : availableHeight > 0 && railTop > 0 && rest > 0
      ? Math.floor(availableHeight - railTop - paddingTop - rest - 18)
      : minimum;
  const photoHeight = Math.max(minimum, Math.min(natural, room));
  const onRailScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.min(places.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / step)));
    setCurrent((previous) => (previous === next ? previous : next));
  };
  const go = (delta: number) => {
    const next = Math.min(places.length - 1, Math.max(0, current + delta));
    rail.current?.scrollToOffset({ offset: next * step, animated: !reduced });
    setCurrent(next);
  };
  const controls = <CarouselNav editorial={productsEnabled} index={current} count={places.length}
    onPrevious={() => go(-1)} onNext={() => go(1)}
    previousLabel={t("home.carousel_previous")} nextLabel={t("home.carousel_next")}/>;

  return (
    <View
      testID="home-editorial"
      style={{
        paddingBottom: productsEnabled?5:theme.spacing.lg,
        backgroundColor: productsEnabled?editorialColors.paper:theme.colors.surface.subtle,
      }}
    >
      {places.length > 0 ? (
        <>
          {inlineCity ? <ModeHeader mode={mode} tight city={inlineCity} title={t("home.discover_city",{city:inlineCity})} trailing={controls}/> : <View
            style={{
              flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: theme.spacing.md,
              minHeight: 44, paddingHorizontal: theme.spacing.base, marginBottom: productsEnabled?0:theme.spacing.sm,
            }}
          >
            <Text accessibilityRole="header" style={productsEnabled
              ? {fontFamily:"KlinsmanTypefaceBold",fontSize:width<360?16:20,lineHeight:23,letterSpacing:-.5,flexShrink:1,color:editorialColors.ink}
              : { ...theme.typography.preset.body, fontSize: 15, lineHeight: 22, flexShrink: 1, color: theme.colors.text.secondary }}>
              {productsEnabled?t(places.length===1?"home.picked":"home.picks"):t("home.suggestions_count", { count: places.length })}
            </Text>
            {controls}
          </View>}
          <View testID="home-suggestions-rail" onLayout={e=>setRailTop(Math.ceil(e.nativeEvent.layout.y))}>
          <FlatList
            ref={rail}
            key={`${mode}/${width}/${placement}/${ids}/${!!inlineCity}/${productsEnabled}`}
            data={places}
            extraData={`${legendHeight}/${current}/${placement}/${photoHeight}`}
            keyExtractor={(item) => item.place.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: theme.spacing.base,
              paddingVertical: theme.spacing.xs,
              ...(productsEnabled?{paddingTop,paddingBottom:18,paddingRight:Math.max(16,width-cardWidth-theme.spacing.base)}:{}),
              gap: theme.spacing.md,
            }}
            snapToInterval={step}
            decelerationRate="fast"
            scrollEventThrottle={32}
            onScroll={onRailScroll}
            viewabilityConfig={viewability}
            onViewableItemsChanged={onVisible}
            renderItem={({ item, index }) => (
              <HomePlaceCard
                edition={productsEnabled}
                buttonOnly={buttonOnly}
                item={item}
                index={index}
                width={cardWidth}
                hasGps={hasGps}
                activity={activity}
                placement={placement}
                active={index === current}
                onPress={() => onPlacePress(item)}
                products={productsEnabled ? products.get(item.place.id) : undefined}
                onOpenProduct={dishId => onPlacePress(item, undefined, dishId)}
                onOpenReviews={() => onPlacePress(item, "avis")}
                photoHeight={photoHeight}
                onRestLayout={(measured) => setRest((known) => (measured > known + 0.5 ? Math.ceil(measured) : known))}
                legendHeight={legendHeight || undefined}
                onLegendLayout={(measured) => setLegendHeight((known) => (measured > known + 0.5 ? Math.ceil(measured) : known))}
              />
            )}
          />
          </View>
        </>
      ) : !inventoryPending ? (
        <Text
          accessibilityLiveRegion="polite"
          style={{
            ...theme.typography.preset.small,
            color: theme.colors.text.secondary,
            paddingHorizontal: theme.spacing.lg,
            paddingVertical: theme.spacing.sm,
          }}
        >
          {t("home.editorial_empty")}
        </Text>
      ) : null}
    </View>
  );
}
