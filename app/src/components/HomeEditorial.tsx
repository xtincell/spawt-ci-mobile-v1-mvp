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
import { HomePlaceCard } from "./HomePlaceCard";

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
}: {
  mode: ModeKey;
  ranked: readonly PlaceWithScore[];
  onPlacePress: (item: PlaceWithScore) => void;
  refreshKey?: number;
  inventoryPending?: boolean;
  onImpression?: (item: PlaceWithScore, index: number) => void;
  activity?: PlaceActivityMap;
  /** Vrai seulement quand la position du spawter vient du GPS : sans elle, aucun trajet n'est chiffré. */
  hasGps?: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  // Écran court (un Pixel 7 fait 914 dp de haut) : la carte se resserre pour que ses deux
  // boutons restent visibles au-dessus de la barre du bas quand la page est en haut.
  const dense = height < 960;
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

  // Carrousel : rang affiché (« 1 / 3 ») et hauteur commune du bloc « nom »,
  // pour que les zones des cartes voisines restent à la même hauteur.
  const rail = useRef<FlatList<PlaceWithScore>>(null);
  const [current, setCurrent] = useState(0);
  const [nameHeight, setNameHeight] = useState(0);
  const [specHeight, setSpecHeight] = useState(0);
  const ids = places.map((item) => item.place.id).join("|");
  useEffect(() => {
    setCurrent(0);
    setNameHeight(0);
    setSpecHeight(0);
  }, [ids]);

  if (mode === "selections")
    return <ExploreCollections refreshKey={refreshKey} />;
  if (mode === "duo") return <DuoEditorial refreshKey={refreshKey} />;
  const cardWidth = Math.min(width - theme.spacing.base * 2 - theme.spacing.md, 440);
  const step = cardWidth + theme.spacing.md;
  const onRailScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.min(places.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / step)));
    setCurrent((previous) => (previous === next ? previous : next));
  };
  const go = (delta: number) => {
    const next = Math.min(places.length - 1, Math.max(0, current + delta));
    rail.current?.scrollToOffset({ offset: next * step, animated: true });
    setCurrent(next);
  };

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
          <View
            style={{
              flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: theme.spacing.md,
              minHeight: 40, paddingHorizontal: theme.spacing.base, marginBottom: dense ? theme.spacing.xs : theme.spacing.sm,
            }}
          >
            <Text style={{ ...theme.typography.preset.body, fontSize: 15, lineHeight: 22, flexShrink: 1, color: theme.colors.text.secondary }}>
              {t("home.suggestions_count", { count: places.length })}
            </Text>
            <CarouselNav
              index={current}
              count={places.length}
              onPrevious={() => go(-1)}
              onNext={() => go(1)}
              previousLabel={t("home.carousel_previous")}
              nextLabel={t("home.carousel_next")}
            />
          </View>
          <FlatList
            ref={rail}
            key={mode}
            data={places}
            extraData={nameHeight + specHeight}
            keyExtractor={(item) => item.place.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: theme.spacing.base,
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
                onPress={() => onPlacePress(item)}
                dense={dense}
                nameHeight={nameHeight || undefined}
                onNameLayout={(measured) => setNameHeight((known) => (measured > known + 0.5 ? Math.ceil(measured) : known))}
                specHeight={specHeight || undefined}
                onSpecLayout={(measured) => setSpecHeight((known) => (measured > known + 0.5 ? Math.ceil(measured) : known))}
              />
            )}
          />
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
