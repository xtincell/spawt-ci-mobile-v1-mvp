import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, FlatList, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { MotionPressable } from "../motion";
import { useFocusEffect, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";
import { usePlaces } from "../lib/use-places";
import { useTheme } from "../theme/ThemeProvider";
import { DataSourceBanner } from "./DataSourceBanner";
import { Ico } from "./primitives/Ico";
import { CatMark } from "./brand/CatMark";
import type { PlaceWithAdn } from "../lib/data-source";
import { useSpawterPosition } from "../lib/use-spawter-position";
import { useNavigationAction } from "../lib/use-navigation-action";
import { track } from "../lib/analytics";
import { hasPlaceCoordinates, exploredPlaceIds, isMapCoordinate } from "../lib/place-discovery";
import { ABIDJAN_FALLBACK, getActiveCity } from "../lib/city";
import { haversineKm } from "../lib/matching";
import { useSpawterStore } from "../store/spawter-store";
import { useOutings } from "../store/outings-store";
import { useMenuItems } from "../lib/use-menu-items";
import { useMapRatings } from "../lib/use-map-ratings";
import { getPlaceBudgetTier, PLACE_BUDGET_TIERS } from "../lib/format-price";
import { type SearchFilters, isFiltersEmpty, EMPTY_FILTERS } from "../lib/search";
import { placeDisplayName } from "../lib/place-name";
import { addRecentSearch } from "../lib/storage";
import { useFlag } from "../store/feature-flags";
import {
  abidjanClock, commune, dishPin, filterAddresses, findAddresses, fitAddresses, previewFrame,
  NO_CRITERIA, readMapScope, readSearchFilters, savedAddresses,
  type DishPin, type MapBounds, type MapFrame, type MapSearchParams, type MapZone,
} from "../lib/spots-map";
import { useReducedMotion } from "../motion";
import { FilterSheet } from "./FilterSheet";
import { SearchBar } from "./SearchBar";
import { SpotsMapSurface } from "./SpotsMapSurface";
import type { PlacePoints } from "./SpotsMapLayers";
import { MapReveal, SpotsMapCard } from "./SpotsMapCard";
import { EditorialPicker, MapChip, ZonePicker } from "./SpotsMapFilters";

/** Only the foreground tab may keep a GPU surface. Camera and filters belong to the tab. */
function useVisibleMap() {
  const [focused, setFocused] = useState(false);
  const [foreground, setForeground] = useState(() => !AppState.currentState || AppState.currentState === "active");
  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => setFocused(false);
  }, []));
  useEffect(() => {
    const subscription = AppState.addEventListener("change", state => setForeground(state === "active"));
    return () => subscription.remove();
  }, []);
  return focused && foreground;
}

export function SpotsMap({ embedded = false, focusId, initialSearch = {} }: {
  embedded?: boolean; focusId?: string | undefined; initialSearch?: MapSearchParams;
}) {
  const { colors, spacing, radius, elevation, typography: { preset } } = useTheme();
  const router = useRouter();
  const navigate = useNavigationAction();
  const { t } = useTranslation();
  const position = useSpawterPosition();
  const visible = useVisibleMap();
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const { places, loading, failed, reload } = usePlaces();
  const menu = useMenuItems();
  const outings = useOutings();
  const canSuggest = useFlag("suggestions-lieux");
  const spawts = useSpawterStore(s => s.spawts);
  const owner = useSpawterStore(s => s.spawter?.id);
  const savedPlaces = useSpawterStore(s => s.savedPlaceIds);
  const visited = useMemo(() => exploredPlaceIds(spawts, owner), [spawts, owner]);
  const saved = useMemo(() => savedAddresses(savedPlaces, outings.snapshot, outings.pendingPlaces),
    [savedPlaces, outings.snapshot, outings.pendingPlaces]);
  const city = getActiveCity();
  const home = isMapCoordinate(city.default_lat, city.default_lng) ? city : ABIDJAN_FALLBACK;
  const gps = position.source === "gps" && isMapCoordinate(position.lat, position.lng)
    && haversineKm(home.default_lat, home.default_lng, position.lat, position.lng) < 35;
  const context = useMemo(() => ({ spawter_lat: position.lat, spawter_lng: position.lng }), [position.lat, position.lng]);
  const [now, setNow] = useState(() => abidjanClock());
  const [failure, setFailure] = useState<"module" | "style" | null>(null);
  const [listMode, setListMode] = useState(false);
  const [selectedId, select] = useState<string | null>(focusId ?? null);
  const [chosenDishes, setDishes] = useState<Record<string, string>>({});
  const [sheet, setSheet] = useState<"zone" | "filters" | "editorial" | null>(null);
  const [query, setQuery] = useState(initialSearch.q ?? "");
  const [filters, setFilters] = useState(() => readSearchFilters(initialSearch.filters));
  const [scope, setScope] = useState(() => readMapScope(initialSearch));
  const [criteria, setCriteria] = useState(NO_CRITERIA);
  const [zone, setZone] = useState<MapZone>(()=> typeof initialSearch.commune==="string" && initialSearch.commune.trim()
    ? {kind:"commune",name:initialSearch.commune.trim()} : null);
  const [pending, setPending] = useState<MapBounds | null>(null);
  const [target, setTarget] = useState<MapFrame | null>(null);
  const frame = useRef<MapFrame | null>(null);
  const libraryRef = useRef<typeof import("@maplibre/maplibre-react-native") | null>(null);
  const [size, setSize] = useState({ width, height: height - 232 });
  const showList = Boolean(failure) || listMode;
  const hasText = Boolean(query.trim() || scope);
  const advanced = !isFiltersEmpty(filters);
  const filtered = Boolean(hasText || advanced || criteria.open || criteria.saved || criteria.signal || criteria.collection || criteria.visits !== "all");
  const inventory = useMemo(() => places.filter(p => p.is_published), [places]);
  const publicRatings = useMapRatings(inventory);
  const ratings = useMemo(() => new Map(Array.from(publicRatings, ([id, score]) =>
    [id, score?.toFixed(1).replace(".", ",") ?? ""])), [publicRatings]);
  const search = useMemo(() => findAddresses(inventory, menu.items, query, filters, context, scope, publicRatings),
    [inventory, menu.items, query, filters, context, scope, publicRatings]);
  const results = useMemo(() => filterAddresses(search.addresses, criteria, zone, visited, saved, now),
    [search.addresses, criteria, zone, visited, saved, now]);
  const located = useMemo(() => results.filter(hasPlaceCoordinates), [results]);
  const selected = results.find(p => p.id === selectedId);
  const ordered = useMemo(() => selected ? [selected, ...results.filter(p => p.id !== selected.id)] : results, [results, selected]);
  const counts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const place of inventory) {
      const name = commune(place);
      if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return counts;
  }, [inventory]);
  const points = useMemo<PlacePoints>(() => ({
    type: "FeatureCollection",
    features: located.map(place => ({
      type: "Feature", geometry: { type: "Point", coordinates: [place.location.lng, place.location.lat] },
      properties: { placeId: place.id, name: placeDisplayName(place), explored: visited.has(place.id), saved: saved.has(place.id),
        rating: ratings.get(place.id) ? "  ★ " + ratings.get(place.id) : "" },
    })),
  }), [located, visited, saved, ratings]);

  useEffect(() => { track({ name: "feed_viewed", properties: { surface: "carte" } }); }, []);
  useEffect(() => {
    if (!visible) return;
    setNow(abidjanClock());
    const interval = setInterval(() => setNow(abidjanClock()), 60000);
    return () => clearInterval(interval);
  }, [visible]);

  function fly(to: MapFrame | null) {
    if (!to) return;
    frame.current = to;
    setTarget(to);
    setPending(null);
  }
  const initial: MapFrame = gps
    ? { center: [position.lng, position.lat], zoom: 12 }
    : { center: [home.default_lng, home.default_lat], zoom: 11.5 };
  const firstLookup = useRef(true);
  useEffect(() => {
    if (!firstLookup.current || loading || failed || (hasText && menu.loading)) return;
    firstLookup.current = false;
    const preferred = selected ?? (hasText && results.length === 1 ? results[0] : null);
    if (preferred) {
      select(preferred.id);
      if (!hasPlaceCoordinates(preferred)) setListMode(true);
      else fly(previewFrame(preferred, 15, size.height));
    } else {
      const fit = fitAddresses(located, size.width, size.height);
      // A small or concentrated catalogue is not a reliable centre for the city.
      if (hasText || advanced || (!gps && fit && fit.zoom <= 12)) fly(fit);
    }
  }, [selected, loading, failed, menu.loading, hasText, advanced, results, located, size, gps]);

  function remember(next: MapFrame, bounds: MapBounds, user: boolean) {
    frame.current = next;
    if (user && bounds.length === 4 && bounds.every(Number.isFinite)) {
      firstLookup.current = false;
      setPending(bounds);
    }
  }
  function chooseZone(name: string | null) {
    const next: MapZone = name ? { kind: "commune", name } : null;
    setZone(next);
    setPending(null);
    setSheet(null);
    fly(fitAddresses(inventory.filter(p => !name || commune(p) === name), size.width, size.height) ?? initial);
  }
  function locate() {
    if (!gps) { setSheet("zone"); return; }
    setZone(null);
    setSheet(null);
    select(null);
    fly({ center: [position.lng, position.lat], zoom: 14 });
  }
  function searchHere() {
    if (pending) setZone({ kind: "view", bounds: pending });
    setPending(null);
  }
  function clearFilters() {
    setCriteria(NO_CRITERIA);
    setFilters(EMPTY_FILTERS);
    setScope(null);
    setQuery("");
  }
  function submit() {
    if (query.trim()) void addRecentSearch(query.trim()).catch(() => undefined);
    if (located.length === 1 && !showList) pick(located[0]!);
    else if (!zone) fly(fitAddresses(located, size.width, size.height));
  }
  function toggleView() {
    if (failure) { setFailure(null); setListMode(false); }
    else setListMode(!listMode);
  }
  function pick(place: PlaceWithAdn, zoom = 15) {
    select(place.id);
    setListMode(false);
    fly(previewFrame(place, zoom, size.height));
  }
  function open(place: PlaceWithAdn, product?: DishPin) {
    navigate(() => {
      select(place.id);
      track({ name: "feed_card_clicked", properties: { place_id: place.id, surface: "carte" } });
      if (query.trim()) void addRecentSearch(query.trim()).catch(() => undefined);
      if (product) router.push({ pathname: "/place/[id]", params: { id: place.id, tab: "menu", dish: product.key } });
      else router.push(`/place/${place.id}`);
    });
  }
  function countWith(next: SearchFilters) {
    const candidates = findAddresses(inventory, menu.items, query, next, context, scope, publicRatings);
    return filterAddresses(candidates.addresses, criteria, zone, visited, saved, now).length;
  }

  const zoneLabel = zone?.kind === "view" ? t("cartePlus.thisArea") : zone?.name ?? city.name;
  const readingMenu = hasText && menu.loading;
  const menuError = hasText && menu.failed;
  const loadingInventory = loading && !inventory.length;
  const empty = !failed && !loading && !readingMenu && !menuError && !results.length;
  const unmapped = !showList && results.length > 0 && !located.length;
  const onlyTime = empty && criteria.open && filterAddresses(search.addresses, { ...criteria, open: false }, zone, visited, saved, now).length > 0;
  const info = failed ? "carte.inventory_failed" : menuError ? "cartePlus.menuError"
    : unmapped ? "carte.unmapped_selection" : onlyTime ? "cartePlus.closed"
    : empty ? (zone ? "cartePlus.emptyHere" : filtered ? "carte.empty_filter" : "carte.empty") : null;
  const close = () => setSheet(null);
  const ink = colors.brand.deep;
  const textStyle = { ...preset.small, fontFamily: "Gotham-Medium", color: ink };
  const showMap = failure !== "module";
  const areaAction = (label: string, onPress: () => void, id: string) =>
    <MotionPressable key={id} testID={id} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", paddingHorizontal: 5, opacity: pressed ? 0.65 : 1 })}>
      <Text style={{ ...textStyle, textDecorationLine: "underline" }}>{label}</Text>
    </MotionPressable>;
  const filterCount = filters.budgetTiers.length + filters.cuisines.length + Number(filters.distanceKm !== null) + Number(filters.minRating !== null);

  const controls = <View style={{ backgroundColor: colors.surface.base, borderBottomColor: colors.border.hairline,
    borderBottomWidth: 1, paddingTop: 5, paddingBottom: 4, gap: 5 }}>
    <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 14, gap: spacing.sm }}>
      <MotionPressable testID="carte-zone-picker" accessibilityRole="button" accessibilityLabel={t("cartePlus.changeZone", { zone: zoneLabel })}
        onPress={() => setSheet("zone")} style={{ flex: 1, minHeight: 54, flexDirection: "row", alignItems: "center", gap: 8 }}>
        <CatMark pose="carte" size={50} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Text numberOfLines={1} style={{ ...preset.h1, flexShrink: 1, color: ink }}>{zoneLabel}</Text>
            <Ico name="chevron-down" color={ink} size={18}/>
          </View>
          {loadingInventory || (readingMenu && !results.length) ?
            <Text accessibilityLiveRegion="polite" style={preset.small}>{t("carte.loading_places")}</Text>
            : !failed && !(menuError && !results.length) && <Text numberOfLines={1} testID="carte-inventory-count"
              accessibilityLiveRegion="polite" style={{ ...preset.small, color: colors.text.secondary }}>
              {results.length !== located.length && !showList
                ? t("carte.inventory_count", { total: results.length, mapped: located.length })
                : t("cartePlus.count", { count: results.length })}
            </Text>}
        </View>
      </MotionPressable>
      {showMap && <MotionPressable testID="carte-view-toggle" accessibilityRole="button"
        accessibilityLabel={t(showList ? "carte.show_map" : "carte.show_list")} onPress={toggleView}
        style={({ pressed }) => ({ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, borderRadius: radius.full,
          paddingHorizontal: 14, backgroundColor: pressed ? colors.brand.accent : ink })}>
        <Ico name={showList ? "map" : "doc"} color={colors.text.inverse} size={17}/>
        <Text style={{ ...textStyle, color: colors.text.inverse }}>{t(showList ? "carte.show_map" : "carte.show_list")}</Text>
      </MotionPressable>}
    </View>
    <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 14 }}>
      <View style={{ flex: 1 }}>
        <SearchBar value={scope?.label || query} placeholder={t("cartePlus.placeholder")} onSubmit={submit}
          onChange={value => { setScope(null); setQuery(value); select(null); }} />
      </View>
      <MotionPressable testID="carte-filters" accessibilityRole="button" accessibilityLabel={t("search.filters_open")}
        onPress={() => setSheet("filters")}
        style={{ minWidth: 44, paddingHorizontal: 10, borderRadius: radius.full, flexDirection: "row", gap: 4,
          alignItems: "center", justifyContent: "center", backgroundColor: advanced ? colors.brand.honey : colors.surface.paper }}>
        <Ico name="sliders" size={19} color={ink} />
        {advanced && <Text style={textStyle}>{filterCount}</Text>}
      </MotionPressable>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 14, gap: 6 }}>
      {zone && <MapChip testID="carte-clear-zone" icon="close" label={zoneLabel} active onPress={() => chooseZone(null)} />}
      {criteria.collection && <MapChip testID="carte-clear-collection" icon="close" label={criteria.collection.name} active
        onPress={() => setCriteria({ ...criteria, collection: null })} />}
      {criteria.signal && <MapChip testID="carte-clear-signal" icon="close" label={t("place.signal_" + criteria.signal)} active
        onPress={() => setCriteria({ ...criteria, signal: null })} />}
      <MapChip testID="carte-filter-open" icon="clock" label={t("place.fact_open")} active={criteria.open}
        onPress={() => setCriteria({ ...criteria, open: !criteria.open })} />
      <MapChip testID="carte-filter-saved" icon="bookmark" label={t("cartePlus.wishes")} active={criteria.saved}
        onPress={() => setCriteria({ ...criteria, saved: !criteria.saved })} />
      {(["mine", "unexplored", "all"] as const).map(visits => <MapChip key={visits} testID={"carte-filter-" + visits}
        icon={visits === "mine" ? "paw" : visits === "unexplored" ? "compass" : "map"} label={t("carte.filters." + visits)}
        active={criteria.visits === visits} onPress={() => setCriteria({ ...criteria, visits: criteria.visits === visits ? "all" : visits })} />)}
      <MapChip testID="carte-editorial-picker" icon="ribbon" label={t("cartePlus.editorial")} onPress={() => setSheet("editorial")} />
      <MapChip testID="carte-wiki" icon="bowl" label={t("cartePlus.wiki")} onPress={() => navigate(() => router.push("/saveurs" as never))} />
    </ScrollView>
  </View>;

  const notice = info && <View style={{ paddingTop: 8, paddingHorizontal: 14, backgroundColor: colors.surface.paper }}>
    <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
      <CatMark pose={failed || menuError ? "erreur" : "cherche"} size={42}/>
      <Text accessibilityLiveRegion="polite" style={{ ...preset.body, flex: 1, color: ink }}>{t(info)}</Text>
    </View>
    <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
      {failed ? areaAction(t("common.retry"), () => void reload(), "carte-retry")
        : menuError ? areaAction(t("common.retry"), menu.reload, "carte-menu-retry")
        : unmapped ? areaAction(t("carte.show_list"), toggleView, "carte-show-list")
        : <>
          {onlyTime && areaAction(t("cartePlus.anyTime"), () => setCriteria({ ...criteria, open: false }), "carte-clear-time")}
          {zone && areaAction(t("cartePlus.widen"), () => chooseZone(null), "carte-widen")}
          {filtered && !onlyTime && areaAction(t("cartePlus.clear"), clearFilters, "carte-clear")}
          {canSuggest && areaAction(t("cartePlus.suggest"), () => navigate(() => router.push("/suggest-place" as never)), "carte-suggest")}
        </>}
    </View>
  </View>;

  function card(place: PlaceWithAdn, preview = false) {
    const adjacent = located.length > 1 ? located[(located.findIndex(p => p.id === place.id) + 1) % located.length] : null;
    const savedDishes = !hasText && criteria.saved
      ? outings.snapshot.dishes.filter(d => d.place_id === place.id && d.is_published).map(dishPin) : [];
    return <SpotsMapCard key={place.id} place={place} position={position} rating={ratings.get(place.id) ?? ""}
      now={now} explored={visited.has(place.id)} selected={selected?.id === place.id} productKey={chosenDishes[place.id]}
      products={search.products.get(place.id) ?? savedDishes}
      onProduct={key => setDishes(before => ({ ...before, [place.id]: key }))}
      onOpen={dish => open(place, dish)}
      {...(preview ? { onClose: () => select(null), ...(adjacent ? { onNext: () => pick(adjacent) } : {}) }
        : showMap && hasPlaceCoordinates(place) ? { onPin: () => { setFailure(null); pick(place); } } : {})} />;
  }

  const hint = failure === "module" ? "carte.module_unavailable" : failure === "style" ? "carte.style_unavailable"
    : located.length < results.length ? "carte.location_pending_hint" : null;
  const listHeader = hint ? <Text accessibilityLiveRegion="polite" style={{ ...preset.small, color: colors.text.secondary }}>{t(hint)}</Text> : null;
  const listStyle = { padding: 12, paddingBottom: spacing.lg, gap: 10 };
  const Container = embedded ? View : SafeAreaView;
  return <Container edges={["top"]} style={{ flex: 1, minHeight: embedded ? 540 : undefined, backgroundColor: colors.surface.editorial }}>
    {!embedded && <DataSourceBanner />}
    {controls}
    {notice}
    {showList ? embedded ? <View style={listStyle}>{listHeader}{ordered.map(p => card(p))}</View>
      : <FlatList data={ordered} keyExtractor={p => p.id} renderItem={({ item }) => card(item)}
        ListHeaderComponent={listHeader} contentContainerStyle={listStyle} keyboardShouldPersistTaps="handled" />
      : <View style={{ flex: 1, minHeight: embedded ? 360 : undefined, backgroundColor: colors.surface.subtle }}
        onLayout={event => {
          const { width, height } = event.nativeEvent.layout;
          if (width > 0 && height > 0) setSize({ width, height });
        }}>
        {visible && <SpotsMapSurface libraryRef={libraryRef}
          initial={frame.current ?? (selected ? previewFrame(selected, 15, size.height) : null) ?? initial}
          target={target} points={points} reduced={reduced}
          selectedId={selected?.id} onFailure={setFailure} onMove={remember}
          onGroup={center => { select(null); fly({ center, zoom: Math.min(14, (frame.current?.zoom ?? 11) + 2) }); }}
          onSelect={id => { const place = located.find(p => p.id === id); if (place) pick(place, Math.max(13, frame.current?.zoom ?? 0)); }} />}
        {pending && <View style={{ position: "absolute", top: 12, alignSelf: "center" }}>
          <MapReveal><MotionPressable testID="carte-search-here" accessibilityRole="button" onPress={searchHere}
            style={{ ...elevation.md, minHeight: 44, paddingHorizontal: 18, gap: 7, borderRadius: radius.full,
              flexDirection: "row", alignItems: "center", backgroundColor: colors.brand.honey }}>
            <Ico name="search" color={ink} size={17} />
            <Text style={{ ...textStyle, fontFamily: "Gotham-Bold" }}>{t("cartePlus.here")}</Text>
          </MotionPressable></MapReveal>
        </View>}
        {visible && !selected && <MotionPressable testID="carte-position" onPress={locate}
          accessibilityRole="button" accessibilityLabel={t(gps ? "cartePlus.locateMe" : "cartePlus.where")}
          style={({ pressed }) => ({ ...elevation.md, position: "absolute", right: 14, bottom: 56,
            backgroundColor: pressed ? colors.brand.honey : colors.surface.raised, width: 48, height: 48,
            borderRadius: radius.full, alignItems: "center", justifyContent: "center" })}>
          <Ico name={gps ? "compass" : "pin"} color={ink} size={23} />
        </MotionPressable>}
        {visible && selected && hasPlaceCoordinates(selected) && <View style={{ position: "absolute", bottom: 34,
          width: "94%", maxWidth: 476, alignSelf: "center", maxHeight: pending ? "69%" : "88%" }}>
          <ScrollView style={{ borderRadius: radius.card }} keyboardShouldPersistTaps="handled">
            <MapReveal key={selected.id}>{card(selected, true)}</MapReveal>
          </ScrollView>
        </View>}
      </View>}
    {sheet === "zone" && <ZonePicker city={city.name} counts={counts} active={zone?.kind === "commune" ? zone.name : zone ? "" : null}
      gps={gps && !showList} onClose={close} choose={chooseZone} locate={locate} />}
    {sheet === "filters" && <FilterSheet visible initialFilters={filters} resultsCount={countWith} onClose={close}
      distanceHint={position.source === "gps" ? undefined : t("cartePlus.fromCenter", { city: city.name })}
      budgetTiers={PLACE_BUDGET_TIERS.filter(tier => tier < 4 || inventory.some(p => p.price && getPlaceBudgetTier(p.price) === 4))}
      onApply={next => { setFilters(next); close(); }} />}
    {sheet === "editorial" && <EditorialPicker places={inventory} criteria={criteria} onClose={close}
      onChange={next => { setCriteria(next); close(); }} />}
  </Container>;
}
