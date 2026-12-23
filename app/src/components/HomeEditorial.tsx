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
import { selectHomeEditorial } from "../lib/home-editorial";
import type { PlaceWithScore } from "../lib/matching";
import type { ModeKey } from "./ModeStories";
import type { PlaceActivityMap } from "../lib/place-activity";
import { CarouselNav } from "./CarouselNav";
import { ModeHeader } from "./ModeHeader";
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
  inlineTitle,
}: {
  mode: ModeKey;
  ranked: readonly PlaceWithScore[];
  /** Ouvre la fiche ; `"avis"` l'ouvre sur ses avis (le verso de la carte dans l'app). */
  onPlacePress: (item: PlaceWithScore, tab?: "avis") => void;
  refreshKey?: number;
  inventoryPending?: boolean;
  onImpression?: (item: PlaceWithScore, index: number) => void;
  activity?: PlaceActivityMap;
  /** Vrai seulement quand la position du spawter vient du GPS : sans elle, aucun trajet n'est chiffré. */
  hasGps?: boolean;
  /** Où vit le bandeau pratique des cartes : sur la photo (par défaut) ou sous l'adresse. */
  placement?: BandPlacement;
  /** Hauteur entre le haut de cette section et la barre de navigation. */
  availableHeight?: number | undefined;
  /** Sur les écrans courts, le titre et les flèches partagent une ligne. */
  inlineTitle?: string | undefined;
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
  const [current, setCurrent] = useState(0);
  const [legendHeight, setLegendHeight] = useState(0);
  // La carte entière tient à l'écran (règle d'Alexandre, 29/11/2026) : entre le haut du carrousel
  // et la barre du bas, c'est la photo qui cède la place, sans plancher autre que celui du bandeau.
  const [railTop, setRailTop] = useState(0);
  const [rest, setRest] = useState(0);
  const ids = places.map((item) => item.place.id).join("|");
  useEffect(() => {
    setCurrent(0);
    setLegendHeight(0);
    setRest(0);
  }, [ids, placement, width, inlineTitle]);

  if (mode === "selections")
    return <ExploreCollections refreshKey={refreshKey} />;
  if (mode === "duo") return <DuoEditorial refreshKey={refreshKey} />;
  // La carte suivante dépasse toujours de 24 px : marge de 16, écart de 12, 24 visibles.
  const cardWidth = Math.min(width - theme.spacing.base - theme.spacing.md - theme.spacing.lg, 440);
  const step = cardWidth + theme.spacing.md;
  const natural = homeCardPhotoHeight(cardWidth);
  // Le bouton central dépasse de la barre de 12 px. Les marges du rail
  // et les 16 px supplémentaires dégagent ses contours, même après rotation.
  const room = availableHeight === undefined ? natural
    : availableHeight > 0 && railTop > 0 && rest > 0
      ? Math.floor(availableHeight - railTop - theme.spacing.xs * 2 - rest - theme.spacing.base)
      : MIN_FITTED_PHOTO;
  const photoHeight = Math.max(MIN_FITTED_PHOTO, Math.min(natural, room));
  const onRailScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.min(places.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / step)));
    setCurrent((previous) => (previous === next ? previous : next));
  };
  const go = (delta: number) => {
    const next = Math.min(places.length - 1, Math.max(0, current + delta));
    rail.current?.scrollToOffset({ offset: next * step, animated: true });
    setCurrent(next);
  };
  const controls = <CarouselNav
    index={current}
    count={places.length}
    onPrevious={() => go(-1)}
    onNext={() => go(1)}
    previousLabel={t("home.carousel_previous")}
    nextLabel={t("home.carousel_next")}
  />;

  return (
    <View
      testID="home-editorial"
      style={{
        paddingBottom: theme.spacing.lg,
        backgroundColor: theme.colors.surface.subtle,
      }}
    >
      {places.length > 0 ? (
        <>
          {inlineTitle ? <ModeHeader mode={mode} tight title={inlineTitle} trailing={controls}/> : <View
            style={{
              flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: theme.spacing.md,
              minHeight: 44, paddingHorizontal: theme.spacing.base,
            }}
          >
            <Text style={{ ...theme.typography.preset.body, fontSize: 15, lineHeight: 22, flexShrink: 1, color: theme.colors.text.secondary }}>
              {t("home.suggestions_count", { count: places.length })}
            </Text>
            {controls}
          </View>}
          <View testID="home-suggestions-rail" onLayout={event => setRailTop(Math.ceil(event.nativeEvent.layout.y))}>
          <FlatList
            ref={rail}
            key={`${mode}/${width}/${placement}/${ids}/${!!inlineTitle}`}
            data={places}
            extraData={`${legendHeight}/${current}/${placement}/${photoHeight}`}
            keyExtractor={(item) => item.place.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: theme.spacing.base,
              paddingVertical: theme.spacing.xs,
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
                item={item}
                index={index}
                width={cardWidth}
                hasGps={hasGps}
                activity={activity}
                placement={placement}
                active={index === current}
                compact={!!inlineTitle}
                onPress={() => onPlacePress(item)}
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
