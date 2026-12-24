import { AndroidGuetDisclosure } from "../../src/components/AndroidGuetDisclosure";
import { Announcements } from "../../src/components/Announcements";
import { GrowTheBande } from "../../src/components/GrowTheBande";
import { EditorialDiscovery, OutingDiscovery } from "../../src/components/OutingDiscovery";
import { useOutings } from "../../src/store/outings-store";
import { useContentRevision } from "../../src/lib/content-sync";
import { getActiveCity } from "../../src/lib/city";
// Story 3.3c — HomeD canonique (UX spec §1119-1156).
// Editorial selection and personalized feed are independent.
// Consomme rankPlaces (Story 3.3b) + listPlaces durci Zod (Story 3.3a) + saved_place_ids (Story 3.6).
// Events analytics : feed_viewed, feed_card_impressed, feed_card_clicked, feed_refreshed, feed_first_view.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Text,
  Pressable,
  RefreshControl,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { usePlaces } from "../../src/lib/use-places";
import { DataLoadNotice } from "../../src/components/DataLoadNotice";
import { useTheme } from "../../src/theme/ThemeProvider";
import { DataSourceBanner } from "../../src/components/DataSourceBanner";
import { EmptyState } from "../../src/components/EmptyState";
import { Masthead } from "../../src/components/Masthead";
import { BETA_HOME_MODES, HOME_MODES, ModeStories, type ModeKey } from "../../src/components/ModeStories";
import { ModeHeader } from "../../src/components/ModeHeader";
import { MokaGuide } from "../../src/components/MokaGuide";
import { BestRated, SectionHead } from "../../src/components/HomeFeedSections";
import { HomeFeedEnd, HomeMapBanner, HomePalaisBanner } from "../../src/components/HomeFeedVisuals";
import { FocusContent } from "../../src/components/FocusContent";
import { SpawtersActions } from "../../src/components/SpawtersActions";
import { RapideContent } from "../../src/components/RapideContent";
import { SpotsMap } from "../../src/components/SpotsMap";
import {
  ExploreCollections,
  DuoEditorial,
} from "../../src/components/ExploreCollections";
import { useNavigationAction } from "../../src/lib/use-navigation-action";
import { HomeEditorial } from "../../src/components/HomeEditorial";
import { HomeHolidayLead, homeHolidayPosters } from "../../src/components/HomeHolidayLead";
import { DEFAULT_BAND_PLACEMENT } from "../../src/components/PracticalBand";
import { FeuilletonRow } from "../../src/components/FeuilletonRow";
import { FeedSkeleton } from "../../src/components/FeedSkeleton";
import { Ico } from "../../src/components/primitives/Ico";
import { listPlaceActivity } from "../../src/lib/data-source";
// Événements & promos (0049/0050) — pastilles par LOT + rangée « Ça bouge
// cette semaine ». Flag `evenements-promos` OFF → aucun fetch, feed identique.
import { holidayEditorialPick } from "../../src/lib/holiday-season";
import { HolidayEventCard, HolidayHomeTile } from "../../src/components/HolidayCalendar";
import { useHolidayEvents } from "../../src/store/holiday-events-store";
import { EventsWeekRow } from "../../src/components/EventsWeekRow";
import type { PlaceActivityMap } from "../../src/lib/place-activity";
import { rankPlaces, toPlaceWithSignals, type PlaceWithScore } from "../../src/lib/matching";
import { useMatchingExtras } from "../../src/lib/matching-model";
import { partitionOpenFirst } from "../../src/lib/opening-hours";
import { useSpawterStore } from "../../src/store/spawter-store";
import { EMPTY_PALAIS } from "../../src/data/seed/sample-spawter";
import { track } from "../../src/lib/analytics";
import { useSpawterPosition } from "../../src/lib/use-spawter-position";
import { useFlag } from "../../src/store/feature-flags";
import { useBandeNotes } from "../../src/lib/bande-note";
import { withBandeRating } from "../../src/components/place/PlaceGout";
// SPAWT Wrapped — bannière saisonnière (flag `wrapped` + fenêtre déc-janv).
import { WrappedBanner, useWrappedHidden } from "../../src/components/share/WrappedBanner";
import { isWrappedSeason, wrappedTeaser, wrappedYearFor } from "../../src/lib/wrapped";
// Bêta 1 — ambiances et « Ouvert maintenant » (drapeau `beta-ambiances`). Drapeau éteint : rien ne change.
import { MotionView, useReducedMotion } from "../../src/motion";
import { AmbianceChipRow, AmbianceZeroState, RecalcFade } from "../../src/components/HomeAmbiances";
import { analyseZero, filterByChips, visibleChips, type HomeChip } from "../../src/lib/ambiance-filters";
import { usePlaceAmbiances } from "../../src/lib/place-ambiances";

const FIRST_FEED_KEY = "spawt:hasSeenFirstFeed";
/** Les suggestions du jour occupent le haut de la page : la liste du bas commence après elles. */
const HOME_SUGGESTIONS = 3;

export default function HomeD() {
  const contentRevision = useContentRevision();
  const theme = useTheme();
  const router = useRouter();
  // Le bandeau pratique des cartes : sur la photo par défaut ; `spawt://?bandeau=adresse` le pose
  // sous l'adresse, pour comparer les deux options comme sur le site (`?bandeau=adresse`).
  const { bandeau } = useLocalSearchParams<{ bandeau?: string }>();
  const placement = bandeau === "adresse" || bandeau === "photo" ? bandeau : DEFAULT_BAND_PLACEMENT;
  const navigate = useNavigationAction();
  const { t } = useTranslation();

  const palais = useSpawterStore((s) => s.palais ?? EMPTY_PALAIS);
  const spawter = useSpawterStore((s) => s.spawter);
  const spawts = useSpawterStore((s) => s.spawts);
  const savedPlaceIds = useSpawterStore((s) => s.savedPlaceIds);
  const outings = useOutings();

  const { places, loading, refreshing, failed, reload } = usePlaces();
  const betaHome = useFlag("beta-accueil");
  const shortEdition = useWindowDimensions().height < 760 && betaHome;
  const modes = betaHome ? BETA_HOME_MODES : HOME_MODES;
  const [selectedMode, setSelectedMode] = useState<ModeKey>("suggestions");

  // Seul le panneau rouvert rejoue son entrée. Les autres gardent leur position de lecture.
  const [visits, setVisits] = useState<Partial<Record<ModeKey, number>>>({ suggestions: 1 });
  const selectMode = (mode: ModeKey) => {
    if (mode === selectedMode) return;
    setVisits(current => ({ ...current, [mode]: (current[mode] ?? 0) + 1 }));
    setSelectedMode(mode);
  };

  const feedViewedRef = useRef(false);
  // Bas de la zone visible de l'accueil : la carte du jour s'y ajuste pour tenir entière à l'écran.
  const [panelHeight, setPanelHeight] = useState(0);
  const [editorialTop, setEditorialTop] = useState(0);
  const [leadHeight, setLeadHeight] = useState(0);
  const suggestionsScroll = useRef<ScrollView>(null);
  const reduced = useReducedMotion();
  const firstViewRef = useRef(false);

  const visited = useMemo(
    () => new Set(spawts.filter((s) => !s.is_seed && !s.is_cancelled && s.check_in_type !== "passive" && s.checked_in_at !== null).map((s) => s.place_id)),
    [spawts],
  );

  const position = useSpawterPosition();
  const matching = useMatchingExtras();
  const ctx = useMemo(
    () => ({
      spawter_palais: palais,
      spawter_lat: position.lat,
      spawter_lng: position.lng,
      visited_place_ids: visited,
      saved_place_ids: savedPlaceIds,
      now: new Date(),
      ...matching,
    }),
    [palais, position, visited, savedPlaceIds, matching],
  );

  // Bêta 1 (beta-gout) : l'ordre suit la note des seuls avis réels, comme les cartes qui l'affichent.
  // Drapeau éteint : `noteOf` est nul et l'ordre est celui de la 63.
  const noteOf = useBandeNotes(places.map((p) => p.adn));
  const ranked = useMemo(() => {
    const source = noteOf ? places.map((p) => withBandeRating(p, noteOf(p.adn))) : places;
    const scored = rankPlaces(
      ctx,
      source.filter(p => !outings.snapshot.dismissed.includes(p.id)).map(toPlaceWithSignals),
    );
    // R20 — les lieux OUVERTS maintenant remontent en tête (l'ordre match est
    // préservé dans chaque groupe — tri stable, cf. opening-hours.ts).
    return partitionOpenFirst(scored, (item) => item.place.hours, ctx.now);
  }, [places, ctx, outings.snapshot.dismissed, noteOf]);

  // Bêta 1 — les puces recalculent les suggestions du jour et les dix adresses : on filtre la
  // liste ordonnée ci-dessus, sans refaire l'ordre. Plusieurs puces se cumulent, comme sur la Carte.
  const ambiancesOn = useFlag("beta-ambiances");
  const placeAmbiances = usePlaceAmbiances(ambiancesOn);
  const [activeChips, setActiveChips] = useState<readonly HomeChip[]>([]);
  // L'heure des puces horaires, relue à chaque toucher et à chaque actualisation.
  const [chipNow, setChipNow] = useState(() => new Date());
  const toggleChip = (chip: HomeChip) => {
    setChipNow(new Date());
    setActiveChips((current) => (current.includes(chip) ? current.filter((c) => c !== chip) : [...current, chip]));
  };
  const chipsActive = ambiancesOn && activeChips.length > 0;
  const shown = useMemo(
    () => (chipsActive ? filterByChips(ranked, activeChips, placeAmbiances, chipNow) : ranked),
    [chipsActive, ranked, activeChips, placeAmbiances, chipNow],
  );
  const chips = useMemo(
    () => (ambiancesOn ? visibleChips(ranked, activeChips, placeAmbiances, chipNow) : []),
    [ambiancesOn, ranked, activeChips, placeAmbiances, chipNow],
  );
  const zero = chipsActive && ranked.length > 0 && shown.length === 0
    ? analyseZero(ranked, activeChips, placeAmbiances, chipNow)
    : null;
  // Sous un filtre, les dix adresses suivent les suggestions sans les répéter.
  const feedPlaces = chipsActive ? (shown.length > HOME_SUGGESTIONS ? shown : []) : ranked;
  const chipRowShown = ambiancesOn && ranked.length > 0 && chips.length > 0;
  const recalc = (node: ReactNode) =>
    ambiancesOn ? <RecalcFade token={activeChips.join("|")}>{node}</RecalcFade> : node;

  const [editorialRefresh, setEditorialRefresh] = useState(0);

  // feed_viewed — 1× par mount (dedup via ref).
  useEffect(() => {
    if (loading || failed || feedViewedRef.current) return;
    feedViewedRef.current = true;
    // `top_score` est borné [50, 99] (PRD §8.3). Quand `ranked` est vide on
    // remonte `null` pour que la funnel Kidam ne confonde pas "feed vide"
    // avec "feed avec top_score=0" (impossible vu la borne).
    const topScore = ranked[0]?.match_score ?? null;
    track({
      name: "feed_viewed",
      properties: {
        places_shown: ranked.length,
        top_score: topScore,
        palais_confidence: palais.confidence_score,
      },
    });
  }, [loading, failed, ranked, palais]);

  // feed_first_view — si spawter post-onboarding pre-1er spawt.
  // Gate strict : spawter must exist AND total_spawts === 0. L'ancienne
  // version `spawter?.total_spawts !== 0` était `true` pour spawter undefined
  // (hydrate en cours), ce qui faisait fail-open : l'event se posait sans
  // user identifié. On wait que le store soit hydraté.
  useEffect(() => {
    if (loading || failed || firstViewRef.current) return;
    if (spawter === null) return;
    if (spawter.total_spawts !== 0) return;
    void AsyncStorage.getItem(FIRST_FEED_KEY)
      .then((seen) => {
        if (seen) return;
        // Marque le ref + persist DISK avant de track, pour que deux mounts
        // simultanés (Fast Refresh, double tab switch) ne double-firent pas.
        firstViewRef.current = true;
        return AsyncStorage.setItem(FIRST_FEED_KEY, "1").then(() => {
          track({
            name: "feed_first_view",
            properties: { places_count: ranked.length },
          });
        });
      })
      .catch((err) => {
        if (__DEV__) console.warn("[home] feed_first_view storage failed", err);
      });
  }, [loading, failed, spawter, ranked]);

  const wrappedEnabled = useFlag("wrapped");
  const wrappedYear = wrappedYearFor();
  const [wrappedHidden, hideWrapped] = useWrappedHidden(wrappedYear);
  const wrappedYearSpawts = useMemo(() => wrappedTeaser(spawts, wrappedYear), [spawts, wrappedYear]);
  // Sur l'accueil, le Wrapped n'apparaît que s'il a quelque chose à raconter, et tant qu'on ne l'a pas fermé.
  const holidays = useHolidayEvents();
  const holidayPick = holidays.status === "ready" ? holidayEditorialPick(holidays.events) : undefined;
  const holidayTileOnHome = holidays.enabled && holidays.events.length > 0;
  const holidayPosters = betaHome && holidayTileOnHome && holidays.status === "ready"
    ? homeHolidayPosters(holidays.events) : [];
  const showHolidayLead = holidayPosters.length > 0;
  const wrappedOnHome = !holidays.enabled && wrappedEnabled && isWrappedSeason() && wrappedHidden === false && wrappedYearSpawts.tables > 0;

  // Événements & promos (0049/0050) — pastilles de cartes chargées par LOT :
  // UN aller-retour pour tout le feed (jamais un fetch par carte). Flag OFF →
  // map vide → les cartes rendent strictement comme avant (non-régression).
  // Contrat SPAWT : ces données ÉTIQUETTENT l'affichage, l'ordre du feed
  // (rankPlaces/matching) ne les voit jamais.
  const activityEnabled = useFlag("evenements-promos");
  const [activity, setActivity] = useState<PlaceActivityMap>({});
  useEffect(() => {
    if (!activityEnabled || places.length === 0) {
      setActivity({});
      return;
    }
    let cancelled = false;
    void listPlaceActivity(places.map((p) => p.id))
      .then((map) => {
        if (!cancelled) setActivity(map);
      })
      .catch((err: unknown) => {
        if (__DEV__) console.warn("[home] listPlaceActivity failed", err);
      });
    return () => {
      cancelled = true;
    };
  }, [activityEnabled, places, contentRevision]);

  const onUnePress = (item: PlaceWithScore, tab?: "avis", dishId?: string) => {
    navigate(() => {
      track({
        name: "feed_card_clicked",
        properties: {
          place_id: item.place.id,
          position: ranked.findIndex((r) => r.place.id === item.place.id),
          match_score: item.match_score,
          distance_km: item.distance_km,
        },
      });
      router.push({
        pathname: "/place/[id]",
        params: { id: item.place.id, ref: "feed", ...(tab ? { tab } : {}), ...(dishId ? { dishId } : {}) },
      });
    });
  };

  const onRefresh = () => {
    track({
      name: "feed_refreshed",
      properties: { places_count: places.length },
    });
    void reload();
    if (betaHome && holidays.enabled) holidays.retry();
    setEditorialRefresh((n) => n + 1);
    if (ambiancesOn) setChipNow(new Date());
  };

  const openMap = () => {
    if (betaHome) router.navigate("/(tabs)/carte");
    else selectMode("spots");
  };
  const holidayTile = holidayTileOnHome ? (
    <HolidayHomeTile events={holidays.events} editorialPick={holidayPick} allowFeatured={holidays.status === "ready"}
      buttonOnly={betaHome}
      onCalendar={(day) => router.push({ pathname: "/fetes", params: { day } } as never)}
      onEvent={(id) => router.push({ pathname: "/fetes/[id]", params: { id } } as never)}
    />
  ) : null;
  const holidayEditorialCard = holidayTileOnHome && holidayPick ? (
    <View style={{ marginTop: theme.spacing.lg, paddingHorizontal: theme.spacing.base, gap: theme.spacing.xs }}>
      <Text style={{ ...theme.typography.preset.h2, color: theme.colors.text.primary }}>
        {t("holidays.editorial_title")}
      </Text>
      <Text style={{ ...theme.typography.preset.small, color: theme.colors.text.secondary }}>
        {t("holidays.editorial_byline", { author: holidayPick.editorial_byline })}
      </Text>
      <HolidayEventCard event={holidayPick} buttonOnly={betaHome}
        onOpen={() => router.push({ pathname: "/fetes/[id]", params: { id: holidayPick.id } } as never)}
      />
    </View>
  ) : null;
  const eventsWeek = !holidays.enabled ? (
    <EventsWeekRow buttonOnly={betaHome}
      onPlacePress={(placeId) => router.push({ pathname: "/place/[id]", params: { id: placeId, ref: "feed" } })}
    />
  ) : null;

  return (
    // Le haut de l'écran est noir, barre d'état comprise, comme le bandeau de la maquette.
    <SafeAreaView
      edges={["top"]}
      style={{ flex: 1, backgroundColor: theme.colors.surface.inverse }}
    >
      <DataSourceBanner />
      <Masthead
        kicker={t("home.masthead_kicker")}
        city={getActiveCity().name}
        trailing={
          <Pressable
            // typedRoutes regenerate les types au prochain build — V1 cast.
            onPress={() => router.push("/search" as never)}
            accessibilityRole="button"
            accessibilityLabel={t("search.title")}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={{
              width: 40,
              height: 40,
              borderRadius: theme.radius.full,
              backgroundColor: theme.colors.text.secondary,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ico name="search" size={20} color={theme.colors.text.inverse} />
          </Pressable>
        }
      />
      <View style={{ flex: 1, backgroundColor: theme.colors.surface.base }}>

      <View
        style={{
          paddingTop: shortEdition ? 2 : theme.spacing.xs,
          paddingBottom: shortEdition ? 2 : theme.spacing.sm,
          borderBottomWidth: 1,
          borderBottomColor: theme.colors.border.subtle,
          backgroundColor: theme.colors.surface.base,
        }}
      >
        <ModeStories compact={betaHome} selectedMode={selectedMode} onModePress={selectMode} />
      </View>

      {modes.map(
        (mode) =>
          visits[mode] ? (
            <View
              key={mode}
              testID={`home-panel-${mode}`}
              collapsable={false}
              onLayout={mode === "suggestions" ? (e) => {
                const height = e.nativeEvent.layout.height;
                if (height > 0) setPanelHeight(Math.floor(height));
              } : undefined}
              accessibilityElementsHidden={selectedMode !== mode}
              importantForAccessibility={
                selectedMode === mode ? "auto" : "no-hide-descendants"
              }
              style={{
                flex: 1,
                display: selectedMode === mode ? "flex" : "none",
              }}
            >
              <MotionView preset="fade" replayKey={visits[mode] ?? 0} style={{ flex: 1 }}>
              <ScrollView
                ref={mode === "suggestions" ? suggestionsScroll : undefined}
                nestedScrollEnabled
                testID={`home-scroll-${mode}`}
                refreshControl={
                  mode === "suggestions" ? (
                    <RefreshControl
                      refreshing={refreshing}
                      onRefresh={onRefresh}
                      tintColor={theme.colors.brand.primary}
                    />
                  ) : undefined
                }
                contentContainerStyle={{
                  flexGrow: 1,
                  paddingBottom: theme.spacing.lg,
                  backgroundColor:
                    mode === "suggestions"
                      ? theme.colors.surface.base
                      : theme.colors.surface.subtle,
                }}
              >
                {mode === "suggestions" && showHolidayLead ? (
                  <View onLayout={e => setLeadHeight(Math.ceil(e.nativeEvent.layout.height))}>
                    <HomeHolidayLead events={holidayPosters} panelHeight={panelHeight}
                      onOpen={(id, day) => router.push({ pathname: "/fetes/[id]", params: { id, day } } as never)}
                      onAgenda={day => router.push({ pathname: "/fetes", params: { day, view: "list" } } as never)}
                      onPlaces={ranked.length > 0 ? () => suggestionsScroll.current?.scrollTo({
                        y: leadHeight, animated: !reduced,
                      }) : undefined}
                    />
                  </View>
                ) : null}
                {/* En-tête de la maquette : titre vert à point doré, phrase, une pose de Moka par mode.
                    Le mode Rapide pose le sien dans RapideContent, au-dessus de sa pile. */}
                {mode !== "rapide" && mode !== "spawters" && !(mode === "suggestions" && shortEdition && !zero && ranked.length > 0) ? (
                  <ModeHeader
                    mode={mode}
                    city={mode==="suggestions" ? getActiveCity().name : undefined}
                    tight={mode === "suggestions"}
                    title={mode === "suggestions"
                      ? t("home.discover_city", { city: getActiveCity().name })
                      : t(`home.interfaces.${mode}.title`)}
                    subtitle={mode === "suggestions" ? undefined : t(`home.interfaces.${mode}.subtitle`)}
                  />
                ) : null}
                {mode === "spawters" ? <SpawtersActions /> : null}
                {mode === "rapide" && betaHome ? (
                  <FocusContent ranked={ranked} hasGps={position.source === "gps"}
                    active={selectedMode === mode} onOpen={onUnePress} />
                ) : null}
                {mode === "rapide" && !betaHome ? (
                  <RapideContent
                    embedded
                    active={selectedMode === mode}
                    onBack={() => selectMode("suggestions")}
                  />
                ) : null}
                {mode === "selections" ? (
                  <View style={{ gap: theme.spacing.md }}>
                    {betaHome ? <>{holidayEditorialCard}<EditorialDiscovery buttonOnly /></> : null}
                    <ExploreCollections active={selectedMode === mode} buttonOnly={betaHome} includeDuo={betaHome} />
                  </View>
                ) : null}
                {mode === "duo" ? <DuoEditorial /> : null}
                {mode === "spots" && selectedMode === "spots" ? <SpotsMap embedded /> : null}
                {mode === "suggestions" ? (
                  <>
                    {!betaHome ? holidayTile : null}
                    <DataLoadNotice
                      loading={loading}
                      failed={failed}
                      onRetry={() => void reload()}
                    />
                    {loading && ranked.length === 0 ? <FeedSkeleton /> : null}

                    {/* Bêta 1 — les puces, au-dessus des suggestions ; une combinaison vide laisse parler le Chat. */}
                    {chipRowShown ? (
                      <AmbianceChipRow chips={chips} active={activeChips} onToggle={toggleChip} />
                    ) : null}
                    {zero ? recalc(
                      <AmbianceZeroState
                        analysis={zero}
                        activeCount={activeChips.length}
                        onRemove={toggleChip}
                        onClear={() => {
                          setChipNow(new Date());
                          setActiveChips([]);
                        }}
                      />,
                    ) : null}

                    {!zero && ranked.length > 0 && <View testID="home-suggestions-area"
                      onLayout={e => setEditorialTop(Math.ceil(e.nativeEvent.layout.y))}>
                    {recalc(<HomeEditorial
                      inlineCity={shortEdition ? getActiveCity().name : undefined}
                      mode="suggestions"
                      ranked={shown}
                      onPlacePress={onUnePress}
                      productsEnabled={betaHome}
                      refreshKey={editorialRefresh}
                      inventoryPending={loading || failed}
                      hasGps={position.source === "gps"}
                      activity={activity}
                      placement={placement}
                      availableHeight={panelHeight - Math.max(0, editorialTop - (showHolidayLead ? leadHeight : 0))}
                      buttonOnly={betaHome}
                      onImpression={(item, position) =>
                        track({
                          name: "feed_card_impressed",
                          properties: {
                            place_id: item.place.id,
                            position,
                            match_score: item.match_score,
                          },
                        })
                      }
                    />)}
                    </View>}
                    {selectedMode === "suggestions" ? <AndroidGuetDisclosure placement="home" /> : null}
                    {betaHome && !showHolidayLead ? holidayTile ?? eventsWeek : null}
                    {betaHome && !zero ? <OutingDiscovery buttonOnly ranked={shown} onOpen={onUnePress}
                      hasGps={position.source==="gps"} refreshKey={editorialRefresh}/> : null}
                    <MokaGuide />
                    {!betaHome ? holidayEditorialCard : null}
                    {/* Un emplacement saisonnier, partagé avec Wrapped. */}
                    {wrappedOnHome ? (
                      <View style={{ marginTop: theme.spacing.lg }}>
                        <WrappedBanner
                          year={wrappedYear}
                          tables={wrappedYearSpawts.tables}
                          places={wrappedYearSpawts.places}
                          onPress={() => router.push("/wrapped" as never)}
                          onClose={hideWrapped}
                        />
                      </View>
                    ) : null}
                    {/* Le fil, sous les suggestions : d'abord ce que la Bande note le mieux. */}
                    {!zero && <BestRated buttonOnly={betaHome} ranked={shown} onPlacePress={onUnePress} onDecide={() => selectMode("rapide")} />}
                    {!betaHome ? <HomeMapBanner city={getActiveCity().name} onPress={openMap} /> : null}
                    {!betaHome ? <EditorialDiscovery /> : null}
                    {!betaHome ? <OutingDiscovery ranked={ranked} /> : null}
                    <HomePalaisBanner onPress={() => router.navigate("/(tabs)/profile")} />
                    <Announcements compact />
                    <GrowTheBande />

                    {!betaHome ? eventsWeek : null}

                    {feedPlaces.length > 0 ? (
                      <View
                        testID="home-personalized-feed"
                        style={{ marginTop: theme.spacing.lg }}
                      >
                        <View style={{ paddingHorizontal: theme.spacing.base, marginBottom: theme.spacing.sm }}>
                          <SectionHead
                            icon={palais.confidence_score >= 0.3 ? "spark" : "pin"}
                            title={t(palais.confidence_score >= 0.3 ? "home.personalized_feed" : "home.more_places")}
                          />
                        </View>
                        {/* Liste finie : dix adresses après les suggestions du jour, puis la page s'arrête. */}
                        {recalc(<FeuilletonRow
                          buttonOnly={betaHome}
                          places={feedPlaces}
                          startIndex={1}
                          offset={HOME_SUGGESTIONS}
                          onPlacePress={onUnePress}
                          activity={activity}
                        />)}
                      </View>
                    ) : null}
                    {/* Fin de l'accueil : pour aller plus loin, la recherche et la carte. */}
                    {ranked.length > 0 ? (
                      <HomeFeedEnd
                        onSearch={() => router.push("/search" as never)}
                        onMap={openMap}
                      />
                    ) : null}
                    {!loading && !failed && ranked.length === 0 ? (
                      <EmptyState
                        icon="search"
                        title={t("search.results_empty_title")}
                        body={t("search.results_empty_body")}
                      />
                    ) : null}
                  </>
                ) : null}
              </ScrollView>
              </MotionView>
            </View>
          ) : null,
      )}
      </View>
    </SafeAreaView>
  );
}
