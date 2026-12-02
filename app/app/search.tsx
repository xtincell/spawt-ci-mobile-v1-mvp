// Story 3.5 — Écran de recherche (modal au root, hors (tabs)).
// Recherche client-side : query + filtres AND. Debounce 800ms sur query
// pour `search_submitted`. Tap résultat → fiche lieu avec ref="search".

import { useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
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
  searchPlaces,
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
import { useMenuItems, findMenuItems } from "../src/lib/use-menu-items";
import { inMenuId, leChaMenuId, normalizedMenuText, placeDishes, type CatalogDish } from "../src/lib/place-menu-catalog";
import { formatXofAmount } from "../src/lib/format-price";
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

  const results = useMemo(
    () => searchPlaces(places, query, filters, ctx),
    [places, query, filters, ctx],
  );
  const dishResults = useMemo(() => {
    const eligible = new Set((isFiltersEmpty(filters) ? places : searchPlaces(places, "", filters, ctx)).map(p => p.id));
    return findMenuItems(menu.items, query).filter(d => eligible.has(d.place_id));
  }, [menu.items, query, filters, places, ctx]);
  // La fiche n'a plus de recherche propre au menu (02/12/2026, « une seule recherche, dans le bandeau ») :
  // la recherche générale trouve donc aussi les plats des menus relevés sur place, pas encore publiés en base.
  const catalogResults = useMemo(() => {
    const words = normalizedMenuText(query).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const eligible = new Set((isFiltersEmpty(filters) ? places : searchPlaces(places, "", filters, ctx)).map(p => p.id));
    return [leChaMenuId, inMenuId].filter(id => eligible.has(id)).flatMap(placeId => placeDishes(placeId, menu.items)
      .filter(dish => !dish.published && words.every(word => normalizedMenuText(
        [dish.name, dish.family, dish.section, dish.description, ...dish.choices].join(" ")).includes(word)))
      .map(dish => ({ placeId, placeName: places.find(p => p.id === placeId)?.name ?? "", dish })));
  }, [menu.items, query, filters, places, ctx]);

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
          const tier = value as 1 | 2 | 3;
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

  const showEmptyState = query.length === 0 && isFiltersEmpty(filters);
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
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t("common.back")}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={{ minWidth: 44, minHeight: 44, justifyContent: "center" }}
        >
          <Ico name="arrow-left" size={22} />
        </Pressable>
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
      {(loading || failed) && places.length === 0 ? null : showEmptyState ? (
        <ScrollView
          contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.lg }}
        >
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
                <Pressable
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
                </Pressable>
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
                  label={c}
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
          <EmptyState
            icon="search"
            title={t("search.results_empty_title")}
            body={t("search.results_empty_body")}
          />
          {suggestionsEnabled ? (
            <Pressable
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
            </Pressable>
          ) : null}
        </View>
      ) : (
        <FlatList
          data={results}
          ListHeaderComponent={<View style={{ padding: theme.spacing.base, gap: theme.spacing.sm }}><DataLoadNotice loading={menu.loading} failed={menu.failed} onRetry={menu.reload} />{dishResults.length || catalogResults.length ? <Text style={{ ...theme.typography.preset.h2, color: theme.colors.text.primary }}>{t("outings.dishes")}</Text> : null}{dishResults.map(item => <MenuItemCard key={item.id} item={item} />)}{catalogResults.map(({ placeId, placeName, dish }) => <CatalogDishResult key={placeId + dish.key} placeId={placeId} placeName={placeName} dish={dish} />)}</View>}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ paddingBottom: theme.spacing["2xl"] }}
          renderItem={({ item }) => (
            <ListeCard place={item} onPress={() => onResultPress(item)} />
          )}
        />
      )}

      <FilterSheet
        visible={sheetVisible}
        initialFilters={filters}
        resultsCount={(f) => searchPlaces(places, query, f, ctx).length}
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

/** Un plat d'un menu relevé sur place : il ouvre le menu de la fiche sur ce plat. */
function CatalogDishResult({ placeId, placeName, dish }: { placeId: string; placeName: string; dish: CatalogDish }) {
  const theme = useTheme(); const { t } = useTranslation(); const router = useRouter();
  const price = formatXofAmount(dish.price);
  return <Pressable testID={`catalog-dish-${dish.key}`} accessibilityRole="button"
    onPress={() => router.push({ pathname: "/place/[id]", params: { id: placeId, tab: "menu", dish: dish.key } } as never)}
    style={{ gap: theme.spacing.xs, padding: theme.spacing.base, backgroundColor: theme.colors.surface.subtle, borderRadius: theme.radius.lg }}>
    <Text style={{ ...theme.typography.preset.h2, color: theme.colors.text.primary }}>{dish.name}</Text>
    <Text style={{ ...theme.typography.preset.small, color: theme.colors.text.secondary }}>{placeName}</Text>
    {price ? <Text style={{ ...theme.typography.preset.body, color: theme.colors.text.primary }}>{t("outings.price", { price })}</Text> : null}
  </Pressable>;
}
