// Story 3.5 — Écran de recherche (modal au root, hors (tabs)).
// Recherche client-side : query + filtres AND. Debounce 800ms sur query
// pour `search_submitted`. Tap résultat → fiche lieu avec ref="search".

import { MotionPressable, MotionView } from "../src/motion";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";

import { usePlaces } from "../src/lib/use-places";
import type { PlaceWithAdn } from "../src/lib/data-source";
import { DataLoadNotice } from "../src/components/DataLoadNotice";
import { useTheme } from "../src/theme/ThemeProvider";
import { useSpawterStore } from "../src/store/spawter-store";
import {
  EMPTY_FILTERS,
  isFiltersEmpty,
  type SearchFilters,
} from "../src/lib/search";
import { SearchBar } from "../src/components/SearchBar";
import { FilterChips, type FilterKind } from "../src/components/FilterChips";
import { FilterSheet } from "../src/components/FilterSheet";
import { ListeCard } from "../src/components/ListeCard";
import { EmptyState } from "../src/components/EmptyState";
import { Ico } from "../src/components/primitives/Ico";
import { Chip } from "../src/components/primitives/Chip";
import { chatKey } from "../src/lib/chat-voice";
import {
  getRecentSearches,
  addRecentSearch,
  clearRecentSearches,
} from "../src/lib/storage";
import { track } from "../src/lib/analytics";
import { useSpawterPosition } from "../src/lib/use-spawter-position";
import { useFlag } from "../src/store/feature-flags";
import { useMenuItems } from "../src/lib/use-menu-items";
import type { CatalogDish } from "../src/lib/place-menu-catalog";
import { findAddresses } from "../src/lib/spots-map";
import { useMapRatings } from "../src/lib/use-map-ratings";
import { getActiveCity } from "../src/lib/city";
import { CatMark } from "../src/components/brand/CatMark";
import { formatXofAmount, getPlaceBudgetTier, PLACE_BUDGET_TIERS, type PlaceBudgetTier } from "../src/lib/format-price";
import { MenuItemCard } from "../src/components/MenuItemCard";
import { useOutings } from "../src/store/outings-store";

const SEARCH_DEBOUNCE_MS = 800;

const POPULAR_CUISINES = [
  "ivoirienne",
  "ouest_africaine",
  "francaise",
  "libanaise",
  "fusion",
  "patisserie",
];

export default function SearchScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const spawter = useSpawterStore((s) => s.spawter);
  const stade = spawter?.stade ?? "touriste";

  // Feature 18 — entrée « suggère ton spot » dans l'état vide des résultats
  // (flag suggestions-lieux OFF par défaut → lien absent).
  const buttonOnly = useFlag("beta-accueil");
  const suggestionsEnabled = useFlag("suggestions-lieux");

  const [query, setQuery] = useState("");
  const menu = useMenuItems(); useOutings();
  const [filters, setFilters] = useState<SearchFilters>(EMPTY_FILTERS);
  const { places, loading, failed, reload } = usePlaces();
  const [recents, setRecents] = useState<string[]>([]);
  const [sheetVisible, setSheetVisible] = useState(false);

  const lastSubmittedRef = useRef<{ query: string; filters: SearchFilters } | null>(
    null,
  );

  // Charge places + récents au mount.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const r = await getRecentSearches().catch(() => []);
      if (!cancelled) {
        setRecents(r);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const position = useSpawterPosition();
  const ctx = useMemo(
    () => ({ spawter_lat: position.lat, spawter_lng: position.lng }),
    [position],
  );

  const ratings = useMapRatings(places);
  const { names: results, dishes: dishResults, local: catalogResults, addresses } = useMemo(
    () => findAddresses(places, menu.items, query, filters, ctx, null, ratings),
    [places, menu.items, query, filters, ctx, ratings],
  );
  const openMap = () => {
    if (query.trim()) void addRecentSearch(query.trim()).catch(() => undefined);
    router.push({ pathname: "/(tabs)/carte", params: { q: query.trim(), filters: JSON.stringify(filters) } });
  };

  // Debounce search_submitted event.
  useEffect(() => {
    if (loading || failed || (query.length === 0 && isFiltersEmpty(filters))) return;
    const timer = setTimeout(() => {
      const last = lastSubmittedRef.current;
      if (
        last &&
        last.query === query &&
        JSON.stringify(last.filters) === JSON.stringify(filters)
      ) {
        return;
      }
      lastSubmittedRef.current = { query, filters };
      track({
        name: "search_submitted",
        properties: {
          query,
          filters,
          results_count: results.length + dishResults.length + catalogResults.length,
        },
      });
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, filters, results.length, dishResults.length, catalogResults.length, loading, failed]);

  const handleToggle = (kind: FilterKind, value: unknown) => {
    setFilters((prev) => {
      switch (kind) {
        case "cuisine": {
          const c = value as string;
          return {
            ...prev,
            cuisines: prev.cuisines.includes(c)
              ? prev.cuisines.filter((x) => x !== c)
              : [...prev.cuisines, c],
          };
        }
        case "budget": {
          const tier = value as PlaceBudgetTier;
          return {
            ...prev,
            budgetTiers: prev.budgetTiers.includes(tier)
              ? prev.budgetTiers.filter((x) => x !== tier)
              : [...prev.budgetTiers, tier],
          };
        }
        case "distance":
          return { ...prev, distanceKm: value as number | null };
        case "rating":
          return { ...prev, minRating: value as number | null };
      }
    });
    track({
      name: "filter_applied",
      properties: { filter_kind: kind, value },
    });
  };

  const onResultPress = (place: PlaceWithAdn) => {
    void addRecentSearch(query).then(async () => {
      const r = await getRecentSearches();
      setRecents(r);
    });
    router.push({
      pathname: "/place/[id]",
      params: { id: place.id, ref: "search" },
    });
  };

  const showEmptyState = query.trim().length === 0 && isFiltersEmpty(filters);
  // `search_suggestions` est un ChatMoment canonique (chat-voice.ts) — passe
  // donc par `chatKey()` plutôt que de hand-construire la clé i18n, ce qui
  // évitait l'abstraction et bypassait `isChatSilent` au stade guide.
  const searchSuggestion = t(chatKey("search_suggestions", stade), {
    defaultValue: "",
  });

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
          gap: theme.spacing.sm,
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
        <View style={{ flex: 1 }}>
          <SearchBar
            value={query}
            onChange={setQuery}
            placeholder={t("search.placeholder")}
            autoFocus
          />
        </View>
      </View>

      <View style={{ paddingVertical: theme.spacing.sm }}>
        <FilterChips
          filters={filters}
          onToggle={handleToggle}
          onOpenSheet={() => setSheetVisible(true)}
        />
      </View>

      <DataLoadNotice loading={loading} failed={failed} onRetry={() => void reload()} />
      {filters.distanceKm !== null && position.source !== "gps" && <Text style={{
        ...theme.typography.preset.small, color: theme.colors.text.secondary, paddingHorizontal: theme.spacing.base,
      }}>{t("cartePlus.fromCenter", { city: getActiveCity().name })}</Text>}
      {!showEmptyState && addresses.length > 0 && <View style={{ paddingHorizontal: theme.spacing.base, paddingVertical: 4 }}>
        <MotionPressable testID="search-open-map" accessibilityRole="button" onPress={openMap}
          style={({ pressed }) => ({ minHeight: 48, flexDirection: "row", gap: 9, justifyContent: "center", alignItems: "center",
            borderRadius: theme.radius.full, backgroundColor: pressed ? theme.colors.brand.accent : theme.colors.brand.deep })}>
          <Ico name="map" color={theme.colors.text.inverse} size={20} />
          <Text style={{ ...theme.typography.preset.small, fontFamily: "Gotham-Medium", color: theme.colors.text.inverse }}>
            {t("cartePlus.mapResults", { count: addresses.length })}
          </Text>
        </MotionPressable>
      </View>}
      {(loading || failed) && places.length === 0 ? null : showEmptyState ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.lg }}
        >
          <WikiButton />
          {recents.length > 0 ? (
            <View>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: theme.spacing.sm,
                }}
              >
                <Text
                  style={{
                    ...theme.typography.preset.h3,
                    color: theme.colors.text.primary,
                  }}
                >
                  {t("search.empty_recents_title")}
                </Text>
                <MotionPressable
                  onPress={() => {
                    void clearRecentSearches().then(() => setRecents([]));
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text
                    style={{
                      ...theme.typography.preset.small,
                      color: theme.colors.brand.accent,
                    }}
                  >
                    {t("search.empty_recents_clear")}
                  </Text>
                </MotionPressable>
              </View>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: theme.spacing.sm,
                }}
              >
                {recents.map((r) => (
                  <Chip
                    key={r}
                    label={r}
                    variant="outline"
                    onPress={() => setQuery(r)}
                  />
                ))}
              </View>
            </View>
          ) : null}

          {searchSuggestion.length > 0 ? (
            <View>
              <Text
                style={{
                  ...theme.typography.preset.h3,
                  color: theme.colors.text.primary,
                  marginBottom: theme.spacing.sm,
                }}
              >
                {t("search.empty_suggestions_title")}
              </Text>
              <Text
                style={{
                  ...theme.typography.preset.body,
                  color: theme.colors.text.secondary,
                }}
              >
                {searchSuggestion}
              </Text>
            </View>
          ) : null}

          <View>
            <Text
              style={{
                ...theme.typography.preset.h3,
                color: theme.colors.text.primary,
                marginBottom: theme.spacing.sm,
              }}
            >
              {t("search.empty_cuisines_title")}
            </Text>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: theme.spacing.sm,
              }}
            >
              {POPULAR_CUISINES.map((c) => (
                <Chip
                  key={c}
                  label={t("cuisine." + c)}
                  variant="outline"
                  onPress={() => handleToggle("cuisine", c)}
                />
              ))}
            </View>
          </View>
        </ScrollView>
      ) : results.length === 0 && dishResults.length === 0 && catalogResults.length === 0 ? (
        <View style={{ flex: 1 }}>
          <DataLoadNotice loading={menu.loading} failed={menu.failed} onRetry={menu.reload} />
          {!menu.loading && !menu.failed && <EmptyState
            icon="search"
            title={t("search.results_empty_title")}
            body={t("search.results_empty_body")}
          />}
          <WikiButton />
          {suggestionsEnabled ? (
            <MotionPressable
              onPress={() => router.push("/suggest-place" as never)}
              accessibilityRole="button"
              accessibilityLabel={t("search.results_empty_suggest_cta")}
              testID="search-suggest-place-cta"
              style={({ pressed }) => ({
                alignSelf: "center",
                paddingVertical: theme.spacing.base,
                paddingHorizontal: theme.spacing.lg,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Text
                style={{
                  ...theme.typography.preset.body,
                  color: theme.colors.brand.primary,
                  textDecorationLine: "underline",
                }}
              >
                {t("search.results_empty_suggest_cta")}
              </Text>
            </MotionPressable>
          ) : null}
        </View>
      ) : (
        <MotionView preset="fade" style={{ flex: 1 }}>
        <FlatList
          data={results}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={<View style={{ padding: theme.spacing.base, gap: theme.spacing.sm }}>
            <DataLoadNotice loading={menu.loading} failed={menu.failed} onRetry={menu.reload} />
            {dishResults.length || catalogResults.length ? <>
              <WikiButton />
              <Text style={{ ...theme.typography.preset.h2, color: theme.colors.text.primary }}>{t("outings.dishes")}</Text>
            </> : null}
            {dishResults.map(item => <MenuItemCard buttonOnly={buttonOnly} key={item.id} item={item} />)}
            {catalogResults.map(({ placeId, placeName, dish }) => <CatalogDishResult key={placeId + dish.key} placeId={placeId} placeName={placeName} dish={dish} />)}
          </View>}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ paddingBottom: theme.spacing["2xl"] }}
          renderItem={({ item }) => (
            <ListeCard buttonOnly={buttonOnly} place={item} onPress={() => onResultPress(item)} />
          )}
        />
        </MotionView>
      )}

      <FilterSheet
        visible={sheetVisible}
        initialFilters={filters}
        distanceHint={position.source === "gps" ? undefined : t("cartePlus.fromCenter", { city: getActiveCity().name })}
        resultsCount={(f) => findAddresses(places, menu.items, query, f, ctx, null, ratings).addresses.length}
        budgetTiers={PLACE_BUDGET_TIERS.filter(tier => tier < 4 || places.some(p => getPlaceBudgetTier(p.price) === 4))}
        onApply={(f) => {
          setFilters(f);
          setSheetVisible(false);
          track({
            name: "filter_applied",
            properties: { filter_kind: "sheet_apply", value: f },
          });
        }}
        onClose={() => setSheetVisible(false)}
      />
    </SafeAreaView>
  );
}

function WikiButton() {
  const { colors, radius, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  return <MotionPressable testID="search-open-wiki" accessibilityRole="button" onPress={() => router.push("/saveurs" as never)}
    style={({ pressed }) => ({ flexDirection: "row", gap: 10, alignItems: "center", minHeight: 56, paddingHorizontal: 12,
      borderRadius: radius.lg, backgroundColor: pressed ? colors.surface.subtle : colors.surface.paper })}>
    <CatMark pose="menu" size={46} />
    <Text style={{ ...preset.h2, color: colors.brand.deep, flex: 1 }}>{t("cartePlus.wiki")}</Text>
    <Ico name="chevron-right" color={colors.brand.deep} />
  </MotionPressable>;
}

/** Un plat d'un menu relevé sur place : il ouvre le menu de la fiche sur ce plat. */
import { DishVisualImage } from "../src/components/DishVisual";
import { dishVisual } from "../src/lib/dish-visual";
function CatalogDishResult({ placeId, placeName, dish }: { placeId: string; placeName: string; dish: CatalogDish }) {
  const theme = useTheme(); const { t } = useTranslation(); const router = useRouter();
  const price = formatXofAmount(dish.price);
  return <MotionPressable testID={`catalog-dish-${dish.key}`} accessibilityRole="button"
    onPress={() => router.push({ pathname: "/place/[id]", params: { id: placeId, tab: "menu", dish: dish.key } } as never)}
    style={{ gap: theme.spacing.xs, padding: theme.spacing.base, backgroundColor: theme.colors.surface.subtle, borderRadius: theme.radius.lg }}>
    <DishVisualImage image={dishVisual(placeId,dish)} style={{height:124,borderRadius:theme.radius.md}} />
    <Text style={{ ...theme.typography.preset.h2, color: theme.colors.text.primary }}>{dish.name}</Text>
    <Text style={{ ...theme.typography.preset.small, color: theme.colors.text.secondary }}>{placeName}</Text>
    {price ? <Text style={{ ...theme.typography.preset.body, color: theme.colors.text.primary }}>{t("outings.price", { price })}</Text> : null}
  </MotionPressable>;
}
