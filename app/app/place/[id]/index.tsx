import { useContentRevision } from "../../../src/lib/content-sync";
import { PlaceEditorial } from "../../../src/components/place/PlaceEditorial";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DataLoadNotice } from "../../../src/components/DataLoadNotice";
import { ErrorScreen } from "../../../src/components/ErrorScreen";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Platform,
  ScrollView,
  Share,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { MotionView, MotionPressable } from "../../../src/motion";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../../src/theme/ThemeProvider";
import { Ico, type IconName } from "../../../src/components/primitives/Ico";
import { MatchScore } from "../../../src/components/primitives/MatchScore";
import { AdnPostures, AdnTags } from "../../../src/components/AdnTags";
// Bêta (`beta-gout`) : note des seuls avis réels, « % pour toi » sous la note, ADN en clair.
import { PlacePourToi, useBandeFiche } from "../../../src/components/place/PlaceGout";
import { PlaceReviews } from "../../../src/components/PlaceReviews";
import { DataSourceBanner } from "../../../src/components/DataSourceBanner";
import { getPlace, isSupabaseConfigured, type PlaceWithAdn } from "../../../src/lib/data-source";
import { buildPlaceShareUrl } from "../../../src/lib/share-links";
import {
  computeRawScore,
  displayedScore,
  haversineKm,
  toPlaceWithSignals,
} from "../../../src/lib/matching";
import { useMatchingExtras } from "../../../src/lib/matching-model";
import { useSpawterStore } from "../../../src/store/spawter-store";
import { useFlag } from "../../../src/store/feature-flags";
import { EMPTY_PALAIS } from "../../../src/data/seed/sample-spawter";
import { track } from "../../../src/lib/analytics";
import { useSpawterPosition } from "../../../src/lib/use-spawter-position";
import { usePlaceReviewAction } from "../../../src/lib/use-place-review-action";
import { subscribeReviewChanges } from "../../../src/lib/review-events";
import { PlaceWeek } from "../../../src/components/place/PlaceWeek";
import { PlacePractical, usePlacePractical } from "../../../src/components/place/PlacePractical";
import { PlaceChips, PlaceIdentity } from "../../../src/components/place/PlaceIdentity";
import { PlaceBandeCard, PlaceButton, PlaceHoursCard, PlaceLieuCard, PlaceNoteBlock, usePlaceReviewData } from "../../../src/components/place/PlaceOverview";
import { PlaceEssentials } from "../../../src/components/place/PlaceEssentials";
import { mokaSays, mokaSaysOnReturn, useMokaDock } from "../../../src/lib/moka-says";
import { EditorialArtwork } from "../../../src/components/HomeEditorial";
import { Masthead, MASTHEAD_HEIGHT } from "../../../src/components/Masthead";
import { PlaceRecognition } from "../../../src/components/place/PlaceRecognition";
import { PlaceSectionHeader } from "../../../src/components/place/PlaceSectionHeader";
import leCha from "../../../src/data/le-cha-review.json";
import { PlaceNeighbors } from "../../../src/components/place/PlaceNeighbors";
import { PlaceTabs } from "../../../src/components/place/PlaceTabs";
import { PlaceMediaTab } from "../../../src/components/place/PlaceMediaTab";
import { PlaceMenuTab } from "../../../src/components/place/PlaceMenuTab";
import { FeaturedDish } from "../../../src/components/place/FeaturedDish";
import { PlaceFacts, PlaceSignature } from "../../../src/components/place/EditorialPlace";
import { MacaronHeart } from "../../../src/components/place/PlaceMacaron";
import { DishCard, DishSheet } from "../../../src/components/place/PlaceMenuDish";
import { menuDishPhoto } from "../../../src/components/place/place-menu-photos";
import { TraceAdn } from "../../../src/components/TraceAdn";
import { dishVisual } from "../../../src/lib/dish-visual";
import { DishVisualImage } from "../../../src/components/DishVisual";
import { TabBar } from "../../../src/components/primitives/TabBar";
import { PlaceSavedSheet } from "../../../src/components/place/PlaceSavedSheet";
import { navOrigin, tabRoute } from "../../../src/lib/nav-origin";
import { useOutings } from "../../../src/store/outings-store";
import { getPlaceBudgetTier } from "../../../src/lib/format-price";
import { peekPlace } from "../../../src/lib/place-preview";
import { placeDisplayName } from "../../../src/lib/place-name";
import { estimateMenuMeal } from "../../../src/lib/menu-meal-estimate";
import { placeDishes } from "../../../src/lib/place-menu-catalog";
import { useMenuItems } from "../../../src/lib/use-menu-items";
import {
  buildStaticMapUrl,
} from "../../../src/lib/static-map";
// Réservation 1-tap (0042) — bouton « Réserver » (flag reservation-1tap,
// masqué sans numéro WhatsApp), sheet groupe+créneau, trace best-effort puis
// WhatsApp pré-rempli.
import { ReservationSheet } from "../../../src/components/place/ReservationSheet";
import { createReservationRequest } from "../../../src/lib/data-source";
import { buildWaMeUrl } from "../../../src/lib/reservations";
// Événements & promos (0049/0050) — section « En ce moment », auto-gatée par
// le flag `evenements-promos` (OFF ou vide → null, fiche identique). La promo
// est un affichage ÉTIQUETÉ — jamais dans la note ni le matching (Contrat).
import { PlaceActivitySection } from "../../../src/components/place/PlaceActivitySection";
// Bêta 1, fiche fraîche (drapeau beta-fiche-fraiche) : « Le lieu », horaires en une ligne, « À toi de le dire ».
import { FreshHoursSeen, FreshLieu } from "../../../src/components/place/FreshLieu";
import { BETA_FICHE_FLAG } from "../../../src/lib/fiche-fraiche";

type Referrer = "feed" | "search" | "map" | "share" | "direct";
const VALID_REFS: ReadonlyArray<Referrer> = [
  "feed",
  "search",
  "map",
  "share",
  "direct",
];

/** Barre d'actions de la fiche (52 + 2 × 6 + marges), seule barre du bas : la bulle de Moka se pose au-dessus. */
const PLACE_DOCK_HEIGHT = 96;

// R17 + R19 — onglets de la fiche, dans cet ordre produit (Média · Menu · Avis).
type PlaceTabKey = "overview" | "avis" | "menu" | "media" | "infos";
function tabFromRoute(tab?: string): PlaceTabKey {
  if (tab === "photos") return "media";
  return tab === "menu" || tab === "media" || tab === "avis" || tab === "infos" ? tab : "overview";
}

export default function PlaceDetailScreen() {
  const params = useLocalSearchParams<{ id: string; vue?: string; tab?: string }>();
  if (params.id === leCha.placeId && params.vue === "apercu") {
    // Avoid decoding the illustrated document when opening any live place.
    const Preview = require("../../../src/components/place/le-cha-demo/LeChaPreview").default;
    return <Preview tab={params.tab}/>;
  }
  return <LivePlaceDetailScreen/>;
}

function LivePlaceDetailScreen() {
  const contentRevision = useContentRevision();
  const params = useLocalSearchParams<{ id: string; ref?: string; tab?: string; dishId?: string; dish?: string }>();
  useOutings();
  const id = params.id;
  const practical = usePlacePractical(id);
  const menuData = useMenuItems(id);
  const dishes = useMemo(() => placeDishes(id, menuData.items), [id, menuData.items]);
  // L'accueil ne transmet qu'un identifiant public. Une recette locale ou issue
  // d'un autre lieu ne peut pas remplacer un produit retiré de la carte.
  const linkedKey = params.dishId ?? params.dish;
  const linkedDish = linkedKey ? dishes.find(d => d.key === linkedKey && (!params.dishId || d.published?.is_published)) : undefined;
  const linkedVisual = linkedDish && dishVisual(id,linkedDish);
  const [openDishId, setOpenDishId] = useState<string | null>(null);
  // Le bas de la fiche ne porte qu'une barre, celle de « Spawt le ! » : Moka parle au-dessus.
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [summaryHeight, setSummaryHeight] = useState(0);
  // Réserver la place du résumé, des cinq onglets (44 + 4 × 4) et de la patte
  // qui dépasse de la barre. La photo absorbe les différences de hauteur.
  const available = height - insets.top - insets.bottom - MASTHEAD_HEIGHT - PLACE_DOCK_HEIGHT;
  const coverHeight = Math.max(96, Math.min(210, Math.floor(available - 60 - Math.max(232, summaryHeight))));
  useMokaDock(PLACE_DOCK_HEIGHT + insets.bottom);
  const scroll = useRef<ScrollView>(null);
  const scrollFrame = useRef<number | null>(null);
  useEffect(() => () => {
    if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current);
  }, []);
  const ref = (VALID_REFS as ReadonlyArray<string>).includes(params.ref ?? "")
    ? (params.ref as Referrer)
    : "direct";
  const router = useRouter();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };
  const { t } = useTranslation();
  const theme = useTheme();

  const loadedId = useRef<string | null>(null);
  // Ouverture sans attente : la fiche part de ce que l'app sait déjà du lieu (carte de l'accueil,
  // recherche, carte), puis se remplit avec la lecture complète.
  const [place, setPlace] = useState<PlaceWithAdn | null>(() => peekPlace(id));
  const [loading, setLoading] = useState(() => !peekPlace(id));
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [coverFailed, setCoverFailed] = useState(false);
  const [activeTab, setActiveTab] = useState<PlaceTabKey>(() => tabFromRoute(params.tab));
  useEffect(() => {
    setActiveTab(tabFromRoute(params.tab));
    setOpenDishId(null);
  }, [params.tab, params.id, params.dishId]);
  useEffect(() => { setCoverFailed(false); setOpenDishId(null); }, [id,linkedKey,linkedDish?.photoUrl]);

  const spawter = useSpawterStore((s) => s.spawter);
  const palais = useSpawterStore((s) => s.palais ?? EMPTY_PALAIS);
  const spawts = useSpawterStore((s) => s.spawts);
  const savedPlaceIds = useSpawterStore((s) => s.savedPlaceIds);
  const toggleSaved = useSpawterStore((s) => s.toggleSaved);

  const isSaved = id ? savedPlaceIds.has(id) : false;
  const placeViewedEmittedRef = useRef(false);
  const pilotView = useRef<{ owner: string; place: string } | null>(null);
  const adnUnderConstructionEmittedRef = useRef(false);

  useEffect(() => {
    if (!id) { setPlace(null); setLoading(false); return; }
    let cancelled = false;
    const fresh = loadedId.current !== id;
    const preview = fresh ? peekPlace(id) : null;
    setLoading(fresh && !preview);
    setFailed(false);
    if (fresh) setPlace(preview);
    setCoverFailed(false);
    placeViewedEmittedRef.current = false;
    adnUnderConstructionEmittedRef.current = false;
    void getPlace(id).then((p) => {
      if (cancelled) return;
      loadedId.current = id;
      setPlace(p);
    }).catch(() => {
      // Déjà affichée d'après l'accueil : la fiche reste lisible plutôt que de céder la place à l'erreur.
      if (!cancelled && !preview) setFailed(true);
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => {
      cancelled = true;
    };
  }, [id, attempt, contentRevision]);

  useEffect(() => subscribeReviewChanges(placeId => {
    if (placeId === id) setAttempt(n => n + 1);
  }), [id]);

  const visited = useMemo(
    () => new Set(spawts.filter((s) => s.is_verified).map((s) => s.place_id)),
    [spawts],
  );

  const position = useSpawterPosition();
  const { handleSpawt, startingReview } = usePlaceReviewAction(id, place?.name ?? "", position, place?.signals);

  // Réservation 1-tap — hooks AVANT les early returns (même leçon R22).
  const resaEnabled = useFlag("reservation-1tap");
  const ficheFraiche = useFlag(BETA_FICHE_FLAG);
  const editorial = useFlag("beta-accueil");
  const [resaVisible, setResaVisible] = useState(false);
  const [savedSheet, setSavedSheet] = useState(false);
  const reviewData = usePlaceReviewData(id ?? "");
  const betaGout = useFlag("beta-gout");
  const bandeFiche = useBandeFiche(place, reviewData);

  const matching = useMatchingExtras();
  const matchScore = useMemo(() => {
    if (!place) return null;
    const raw = computeRawScore(
      {
        spawter_palais: palais,
        spawter_lat: position.lat,
        spawter_lng: position.lng,
        visited_place_ids: visited,
        saved_place_ids: savedPlaceIds,
        now: new Date(),
        ...matching,
      },
      toPlaceWithSignals(place),
    );
    return displayedScore(raw);
  }, [place, palais, position, visited, savedPlaceIds, matching]);

  const distanceKm = useMemo(() => {
    if (!place) return 0;
    return haversineKm(
      position.lat,
      position.lng,
      place.location.lat,
      place.location.lng,
    );
  }, [place, position]);

  const owner = spawter?.id;
  useEffect(() => {
    if (!isSupabaseConfigured || Platform.OS !== "android" || !owner || !id || place?.id !== id) return;
    if (pilotView.current?.owner === owner && pilotView.current.place === id) return;
    pilotView.current = {owner, place: id};
    void import("../../../src/lib/pilot-journey").then(m => m.recordPilotView(owner, id)).catch(() => undefined);
  }, [owner, id, place?.id]);

  // place_viewed — 1 émission par mount
  useEffect(() => {
    if (!place || placeViewedEmittedRef.current) return;
    placeViewedEmittedRef.current = true;
    track({
      name: "place_viewed",
      properties: {
        place_id: place.id,
        match_score: matchScore ?? 0,
        referrer: ref,
      },
    });
    if (spawter && spawter.total_spawts === 0) {
      // Time-since-onboarding réel pour la funnel Kidam — `created_at` est
      // posé à `finalizeOnboarding`. Si la valeur est manquante / invalide,
      // on remonte 0 plutôt que de fail silencieusement.
      const onboardingMs = new Date(spawter.created_at).getTime();
      const timeSinceOnboardingSeconds = Number.isFinite(onboardingMs)
        ? Math.max(0, Math.round((Date.now() - onboardingMs) / 1000))
        : 0;
      track({
        name: "place_first_view",
        properties: {
          place_id: place.id,
          match_score: matchScore ?? 0,
          distance_km: position.source === "gps" && Number.isFinite(distanceKm) ? distanceKm : null,
          time_since_onboarding_seconds: timeSinceOnboardingSeconds,
        },
      });
    }
  }, [place, matchScore, ref, spawter, distanceKm, position.source]);

  // adn_under_construction_seen — si total_reviews < 5 OU confidence < 0.3
  useEffect(() => {
    if (!place || adnUnderConstructionEmittedRef.current) return;
    if (!place.adn.adn_revealed) {
      adnUnderConstructionEmittedRef.current = true;
      track({
        name: "adn_under_construction_seen",
        properties: {
          place_id: place.id,
          total_reviews: place.adn.total_reviews,
        },
      });
    }
  }, [place]);

  if (loading) {
    return (
      <FicheShell>
        <View
          style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
        >
          <ActivityIndicator color={theme.colors.brand.primary} />
        </View>
      </FicheShell>
    );
  }

  if (failed) {
    return <FicheShell>
      <ErrorScreen title={t("common.load_error_title")} body={t("common.load_error_body")}
        onRetry={() => setAttempt((n) => n + 1)} onBack={goBack} supportContext="data_load" />
    </FicheShell>;
  }

  if (!place) {
    return (
      <FicheShell>
        <ErrorScreen title={t("place.not_found")} body={t("place.not_found_body")} onBack={goBack} />
      </FicheShell>
    );
  }

  // FR-026 : « Un lieu avec < 5 avis (avis seed INCLUS pour le calcul ADN,
  // exclus pour l'affichage du compteur communauté) affiche ADN en
  // construction ». La porte se joue donc sur `sample_size` — l'échantillon
  // réel — et NON sur `total_reviews`, qui est le compteur public.
  //
  // Le code testait `total_reviews`, ce qui annulait tout l'effet des avis
  // fondateurs : un lieu qui en a 3 aurait dû n'attendre que 2 avis de la
  // communauté pour révéler son radar ; il en fallait 5, soit 8 avis réels.
  // La condition `confidence_score >= 0.3` a également sauté : elle n'existe
  // nulle part dans le cahier et rendait la porte plus stricte que la règle
  // écrite (elle exigeait ~10 avis, pas 5).
  const adnHasEnoughReviews = place.adn.adn_revealed;
  // Le `noUncheckedIndexedAccess` typerait cover_photo_url comme `string | null`
  // mais la couche DB peut livrer `""` (Zod normalise désormais → null, voir
  // place.schema.ts). On double-check côté UI pour les seeds qui passent off-schema.
  const coverUrl = place.cover_photo_url || place.gallery_urls.find(url => /^https?:\/\//i.test(url));
  // En tête, la même photo que la carte d'accueil (le plat), pour passer de l'une à l'autre sans changer d'image
  // (02/12/2026). La devanture de Le Chā ne sert plus que si la base n'a aucune photo.
  const headerImage = linkedDish ? menuDishPhoto(place.id, linkedDish)
    : coverUrl ? {uri:coverUrl} : place.id === leCha.placeId ? require("../../../assets/editorial/le-cha-devanture.jpg") : undefined;
  const hasCover = Boolean(headerImage) && !coverFailed;
  // Story 4.12 — carte statique sous l'adresse. `null` si pas de clé API ou
  // coords nulles → on retombe sur l'adresse texte seule (AC #1 fallback).
  const { lat, lng, descriptive_address, city } = place.location;
  const hasPin = lat !== null && lng !== null && !(lat === 0 && lng === 0);
  const hasAddress = Boolean(descriptive_address.trim());
  const staticMapUrl = hasPin ? buildStaticMapUrl(lat, lng) : null;

  // Voix-Off "En construction" : si le Palais du spawter est trop immature
  // (confidence < 0.3), le match_score serait un mensonge UX (project-context
  // §Edge cases : "confidence_score < 0.3 → afficher En construction").
  const palaisConfident = palais.confidence_score >= 0.3;

  // Un repas par personne, hors boissons, sur la même échelle pour tous les lieux.
  const editorialTicket = place.price.avg_ticket_xof;
  const measured = typeof editorialTicket === "number" && Number.isFinite(editorialTicket) && editorialTicket >= 1;
  const estimate = measured ? null : place.price.menu_estimate_xof
    ?? estimateMenuMeal(dishes);
  const budget = {...place.price, ...(estimate != null && {menu_estimate_xof:estimate})};
  const budgetTier = getPlaceBudgetTier(budget);
  const area = [place.location.neighborhood, city].filter(Boolean).join(" · ");
  const displayName = placeDisplayName(place);
  const overview = activeTab === "overview";
  const showTicket = !editorial || dishes.length > 0 || !!place.menu_urls?.length || menuData.failed || menuData.loading;

  const onCallPress = () => {
    if (!place.phone) return;
    track({ name: "place_call_tapped", properties: { place_id: place.id } });
    // Strip whitespace : `tel:+225 27 XX XX XX` casse certains dialers Android.
    const telDigits = place.phone.replace(/\s+/g, "");
    void Linking.openURL(`tel:${telDigits}`).catch(() => Alert.alert(t("place.link_failed")));
  };

  const onWhatsAppPress = () => {
    if (!place.whatsapp) return;
    const digits = place.whatsapp.replace(/\D/g, "");
    // Sans recipient valide, `https://wa.me/` ouvre WhatsApp sur l'écran
    // d'accueil sans destinataire — comportement frustrant. On bail-out
    // silencieusement plutôt que d'envoyer l'utilisateur dans le vide.
    if (digits.length === 0) {
      if (__DEV__) console.warn("[place] whatsapp number empty after strip");
      return;
    }
    track({
      name: "place_whatsapp_tapped",
      properties: { place_id: place.id },
    });
    void Linking.openURL(`https://wa.me/${digits}`).catch(() => Alert.alert(t("place.link_failed")));
  };

  // Réservation 1-tap — visible si flag actif ET numéro WhatsApp exploitable.
  const resaAvailable =
    resaEnabled && (place.whatsapp ?? "").replace(/\D/g, "").length > 0;

  const onReservationConfirm = async (partySize: number, slotAt: string | null) => {
    if (!resaAvailable) return;
    const slotText = slotAt
      ? new Date(slotAt).toLocaleString("fr-FR", {
          weekday: "long",
          day: "numeric",
          month: "long",
          hour: "2-digit",
          minute: "2-digit",
        })
      : t("resa.wa_slot_open");
    const message = t("resa.wa_message", {
      name: place.name,
      count: partySize,
      slot: slotText,
    });
    const url = buildWaMeUrl(place.whatsapp ?? "", message);
    if (!url) return; // garde wa.me sans destinataire (même règle qu'InfoLine)

    // La trace signifie « préparée ». Seul le lieu peut confirmer la table.
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(t("place.link_failed"));
      return;
    }
    setResaVisible(false);
    if (spawter) {
      void createReservationRequest(spawter.id, {
        place_id: place.id,
        place_name: place.name,
        party_size: partySize,
        slot_at: slotAt,
        channel: "whatsapp",
      }).catch(() => {});
    }
    track({
      name: "reservation_requested",
      properties: {
        place_id: place.id,
        party_size: partySize,
        has_slot: slotAt !== null,
        channel: "whatsapp",
      },
    });
  };

  const onSharePress = async () => {
    track({
      name: "share_initiated",
      properties: { place_id: place.id, surface: "place_detail" },
    });
    const sharedDish = overview ? linkedDish?.published : undefined;
    const url = buildPlaceShareUrl(place.id, sharedDish?.id);
    const rating = bandeFiche.bande ? bandeFiche.bande.rating ?? 0 : place.adn.weighted_rating;
    // Bêta : le % pour toi est privé, il ne part pas dans un partage ; la note est celle des avis réels.
    const message = bandeFiche.bande ? t(rating > 0 ? "betaGout.share.message" : "betaGout.share.message_sans_note", {
      name: place.name,
      neighborhood: place.location.neighborhood,
      cuisine: place.cuisine[0] ?? "",
      rating: String(Math.round(rating * 10) / 10).replace(".", ","),
      count: bandeFiche.bande.count,
      url,
    }) : t("share.message_template", {
      name: place.name,
      neighborhood: place.location.neighborhood,
      cuisine: place.cuisine[0] ?? "",
      // Évite « ★ 0.0 pondérée » pour les lieux non notés — fallback à dash.
      rating: rating > 0 ? rating.toFixed(1) : "—",
      score: matchScore ?? 0,
      url,
    });
    try {
      const result = await Share.share(
        { message:sharedDish ? sharedDish.name+" · "+place.name+"\n"+url : message, title: sharedDish?.name ?? place.name, url },
        { dialogTitle: t("share.dialog_title") },
      );
      // Android ne distingue pas sharedAction de dismissedAction de manière
      // fiable (limitation react-native). On considère toute non-erreur comme
      // un succès — cohérent avec ce qu'on peut observer côté analytics.
      const succeeded =
        result.action === Share.sharedAction ||
        result.action === Share.dismissedAction;
      if (succeeded) {
        track({
          name: "share_completed",
          properties: { place_id: place.id, surface: "place_detail" },
        });
      }
      // Moka remercie au retour dans l'app, sauf si le partage a été abandonné.
      if (result.action === Share.sharedAction) mokaSaysOnReturn(t("moka.shared_place", { name: place.name }), "merci");
    } catch (err) {
      if (__DEV__) console.warn("[share] failed", err);
      // Fallback UX : si Share natif rate (très rare), pointer l'utilisateur
      // vers une action manuelle plutôt que de laisser un silence inquiétant.
      Alert.alert(t("share.fallback_no_phone"));
    }
  };

  const onToggleSavedPress = () => {
    void toggleSaved(place.id).then((wasAdded) => {
      track({
        name: wasAdded ? "place_saved" : "place_unsaved",
        properties: { place_id: place.id },
      });
      // Enregistré : la feuille du favori s'ouvre (Moka y est) ; retiré : Moka le dit.
      if (wasAdded) setSavedSheet(true);
      else mokaSays(t("moka.unsaved", { name: place.name }), "curieux");
    }).catch(() => Alert.alert(t("saved.save_failed")));
  };

  // R17 — changement d'onglet. PlaceTabs ne déclenche `onChange` que sur un
  // VRAI changement (jamais sur re-tap de l'onglet actif) → pas de dédup ici.
  const onTabChange = (tab: PlaceTabKey) => {
    setActiveTab(tab);
    if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current);
    scrollFrame.current = requestAnimationFrame(() => {
      scrollFrame.current = null;
      scroll.current?.scrollTo({ y: 0, animated: false });
    });
    track({
      name: "place_tab_viewed",
      properties: { place_id: place.id, tab },
    });
  };

  const onOpenMap = () => router.push({pathname:"/(tabs)/carte", params:{lieu:place.id}});

  return (
    // Haut d'écran noir, barre d'état comprise : le bandeau de la maquette (logo et ville).
    <SafeAreaView
      edges={["top"]}
      style={{ flex: 1, backgroundColor: theme.colors.surface.inverse }}
    >
      <DataSourceBanner />
      {/* La seule recherche de la fiche, la même qu'à l'accueil : elle trouve lieux et plats (02/12/2026). */}
      <Masthead city={city} trailing={
        <MotionPressable testID="place-search" onPress={() => router.push("/search" as never)} accessibilityRole="button"
          accessibilityLabel={t("search.title")} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={{ width: 40, height: 40, borderRadius: theme.radius.full, backgroundColor: theme.colors.text.secondary,
            alignItems: "center", justifyContent: "center" }}>
          <Ico name="search" size={20} color={theme.colors.text.inverse} />
        </MotionPressable>
      } />
      <View style={{ flex: 1, backgroundColor: theme.colors.surface.base }}>

      <ScrollView ref={scroll} style={{flex:1}} stickyHeaderIndices={[1]} contentContainerStyle={{paddingBottom:theme.spacing.lg}}>
        <View>
          <View testID={overview && hasCover ? "place-header-photo" : "place-header-no-gallery"} style={{minHeight:overview ? coverHeight : 66}}>
            {overview && hasCover && linkedVisual ? <DishVisualImage image={linkedVisual} onFailure={()=>setCoverFailed(true)} style={{width:"100%",height:coverHeight}}/> : overview && hasCover ? <Image accessible={false} source={headerImage} onError={() => setCoverFailed(true)}
              style={{width:"100%",height:coverHeight}} resizeMode="cover"/> : null}
            {overview && hasCover && linkedDish ? <MotionPressable testID="place-linked-photo" accessibilityRole="button"
              accessibilityLabel={linkedDish.name} onPress={() => setOpenDishId(linkedDish.key)}
              style={{position:"absolute",left:0,right:0,top:0,bottom:0}}/> : null}
            {/* Lieu sans photo : une bannière de marque, pour que l'en-tête garde la même hauteur que les autres fiches. */}
            {overview && !hasCover ? <View testID="place-header-fallback" style={{width:"100%",height:coverHeight,overflow:"hidden"}}><EditorialArtwork alternate={false}/></View> : null}
            {/* Le retour à gauche ; le favori et le partage à droite, sur la photo (03/12/2026). */}
            <View style={{position:"absolute",left:theme.spacing.base,top:theme.spacing.sm}}>
              <ActionIcon icon="arrow-left" label={t("place.back")} onPress={goBack}/>
            </View>
            <View style={{position:"absolute",right:theme.spacing.base,top:theme.spacing.sm,flexDirection:"row",gap:theme.spacing.sm}}>
              <ActionIcon icon="bookmark" filled={isSaved} label={t(isSaved ? "place.heart_active" : "place.heart_hint")} onPress={onToggleSavedPress}/>
              <ActionIcon icon="share" label={t("share.button_label")} onPress={() => void onSharePress()}/>
            </View>
          </View>
          {overview ? <View testID="place-summary" onLayout={event => setSummaryHeight(Math.ceil(event.nativeEvent.layout.height))}
            style={{paddingHorizontal:theme.spacing.base,gap:theme.spacing.sm}}>
            {editorial ? <>
              <View style={{paddingTop:theme.spacing.sm,paddingRight:44}}>
                <PlaceSignature place={place}/>
                <View style={{position:"absolute",right:0,top:theme.spacing.sm}}><MacaronHeart placeId={place.id} name={displayName}/></View>
              </View>
              <PlaceFacts place={{...place,price:budget}} score={bandeFiche.score} count={bandeFiche.bande?.count??place.adn.total_reviews}
                distanceKm={position.source==="gps" && Number.isFinite(distanceKm) ? distanceKm : null} onReviews={()=>onTabChange("avis")}
                onDetails={()=>onTabChange("infos")} onTrip={hasPin||hasAddress?onOpenMap:undefined}
                onContribute={()=>void handleSpawt()}/>
            </> : <>
            <PlaceIdentity key={[place.id,place.logo_url,place.signage_url].join("/")} place={place} practical={practical.facts}/>
            <PlaceEssentials place={place} tier={budgetTier} estimated={estimate != null}
              distanceKm={position.source === "gps" && Number.isFinite(distanceKm) ? distanceKm : null}
              onOpenMap={hasPin || hasAddress ? onOpenMap : undefined}
              onHours={()=>onTabChange("infos")} onContributePrice={()=>void handleSpawt()}/>
            </>}
          </View> : null}
        </View>
        <View testID="place-sections" style={{backgroundColor:theme.colors.surface.base,paddingVertical:theme.spacing.xs,paddingHorizontal:theme.spacing.sm}}>
          <PlaceTabs<PlaceTabKey> active={activeTab} onChange={onTabChange} tabs={[
            {key:"overview",label:t("place.tab_overview")},{key:"avis",label:t("place.tab_reviews")},{key:"menu",label:t("place.tab_menu")},{key:"media",label:t("place.tab_photos")},{key:"infos",label:t("place.tab_infos")}
          ]}/>
        </View>
        <MotionView preset="fade" replayKey={activeTab} style={{paddingHorizontal:theme.spacing.base,gap:theme.spacing.base}}>
            {overview && (linkedDish ? <View testID="place-linked-dish" style={editorial ? {marginHorizontal:-theme.spacing.base} : undefined}>
              {editorial ? <FeaturedDish dish={linkedDish} reviews={bandeFiche.data.reviews} open={()=>setOpenDishId(linkedDish.key)}
                onReviews={()=>onTabChange("avis")}/> : <DishCard dish={linkedDish} open={() => setOpenDishId(linkedDish.key)} />}
              {openDishId === linkedDish.key && <DishSheet dish={linkedDish} address={displayName} photo={headerImage} close={() => setOpenDishId(null)}/>}
            </View> : linkedKey && !menuData.loading && !menuData.failed ? (
              <MotionPressable testID="place-linked-dish-retired" accessibilityRole="button" onPress={() => onTabChange("menu")}
                style={{minHeight:44,justifyContent:"center",gap:theme.spacing.xs}}>
                <Text style={{...theme.typography.preset.body,color:theme.colors.text.primary}}>{t("outings.retired")}</Text>
                <Text style={{...theme.typography.preset.h3,color:theme.colors.brand.deep}}>{t("menu_detail.full")}</Text>
              </MotionPressable>
            ) : null)}
          {overview && !editorial ? <>
            <PlaceIdentity detailsOnly place={place} practical={practical.facts}/>
            <PlaceNoteBlock score={bandeFiche.score} data={bandeFiche.data} onSeeAll={()=>onTabChange("avis")}/>
            {betaGout ? <PlacePourToi place={place} position={position}/> : null}
            <PlaceChips place={place}/>
            {!betaGout && matchScore !== null && palaisConfident ? <MatchScore value={matchScore}/> : null}
            <PlaceSectionHeader icon="spark" title={t("place.essentials_heading")} eyebrow={displayName} meta={t("place.essentials_meta")}/>
            <PlaceBandeCard placeId={place.id} score={bandeFiche.score} data={bandeFiche.data} onSeeAll={()=>onTabChange("avis")}/>
          </> : null}
          {activeTab === "avis" ? <View style={{gap:theme.spacing.sm}}>
            <PlaceSectionHeader icon="users" title={t("place.all_reviews_heading")} eyebrow={displayName} meta={area}/>
            <PlaceReviews key={place.id} placeId={place.id} limit={5} hideTitle
              onSeeAll={() => router.push(`/place/${place.id}/reviews` as never)}/>
          </View> : null}
          {(overview && showTicket) || activeTab === "menu" ? <PlaceMenuTab urls={place.menu_urls} placeId={place.id} menuData={menuData} featuredDishId={linkedDish?.key}
            {...(overview ? {onOpenMenu:()=>onTabChange("menu")} : {placeName:displayName,locationLabel:area,onBackToPlace:()=>onTabChange("overview")})}/> : null}
          {overview ? <>
            {editorial ? <>
              <PlaceIdentity detailsOnly place={place} practical={practical.facts}/>
              <PlaceChips place={place}/>
              {betaGout ? <PlacePourToi place={place} position={position}/> : matchScore !== null && palaisConfident ? <MatchScore value={matchScore}/> : null}
              <PlaceBandeCard placeId={place.id} score={bandeFiche.score} data={bandeFiche.data} onSeeAll={()=>onTabChange("avis")}/>
            </> : null}
            {ficheFraiche ? <FreshLieu place={place} name={displayName} onHours={()=>onTabChange("infos")}
              onCall={place.phone ? onCallPress : undefined} onWhatsApp={place.whatsapp ? onWhatsAppPress : undefined}/> : <>
              <PlaceLieuCard address={descriptive_address} area={area} mapUrl={staticMapUrl} lat={hasPin ? lat : null} lng={hasPin ? lng : null}
                onOpenMap={hasPin || hasAddress ? onOpenMap : undefined} onInfos={()=>onTabChange("infos")}/>
              <PlaceHoursCard hours={place.hours} city={city}/>
            </>}
            <PlaceRecognition key={place.id} placeId={place.id} name={displayName} signals={place.signals}/>
            <PlaceActivitySection placeId={place.id}/>
          </> : null}
          {activeTab === "media" ? <>
            <PlaceSectionHeader icon="camera" title={t("place.tab_photos")} eyebrow={displayName} meta={area} image={headerImage}/>
            <PlaceMediaTab placeId={place.id} galleryUrls={place.gallery_urls}/>
          </> : null}
          {activeTab === "infos" ? <>
            <PlaceSectionHeader icon="map" title={t("place.practical_heading")} eyebrow={displayName} meta={area} image={headerImage}/>
            <InfoLine label={t("place.info_address")} value={descriptive_address || t("place.location_pending")} theme={theme}/>
            {hasPin || hasAddress ? <View style={{gap:theme.spacing.sm,paddingVertical:theme.spacing.sm}}>
              {staticMapUrl ? <MotionPressable accessibilityRole="button" onPress={onOpenMap} accessibilityLabel={t("place.internal_map")}>
                <Image source={{uri:staticMapUrl}} resizeMode="cover" style={{height:140,width:"100%",borderRadius:theme.radius.md}}/>
              </MotionPressable> : null}
              <PlaceButton testID="place-infos-map" label={t("place.internal_map")} onPress={onOpenMap}/>
            </View> : null}
            <PlaceWeek key={`week-${place.id}`} hours={place.hours} city={city} defaultExpanded={ficheFraiche}/>
            {ficheFraiche ? <FreshHoursSeen placeId={place.id}/> : null}
            <PlacePractical facts={practical.facts}/>
            <DataLoadNotice loading={false} failed={practical.failed} onRetry={practical.retry}/>
            {place.phone ? <InfoLine label={t("place.info_phone")} value={place.phone} theme={theme} onPress={onCallPress}/> : null}
            {place.whatsapp ? <InfoLine label={t("place.info_whatsapp")} value={place.whatsapp} theme={theme} onPress={onWhatsAppPress}/> : null}
            {resaAvailable ? <InfoLine label={t("resa.button")} value="→" theme={theme} onPress={()=>setResaVisible(true)}/> : null}
            <PlaceEditorial place={place} identityVisible/>
            <View style={{gap:theme.spacing.xs}}>
              <Text accessibilityRole="header" style={{...theme.typography.preset.h2,color:theme.colors.text.primary}}>{t("place.adn_section_title")}</Text>
              {betaGout ? <AdnPostures adn={place.adn}/> : adnHasEnoughReviews ? <AdnTags adn={place.adn}/> : <Text style={{...theme.typography.preset.body,color:theme.colors.text.secondary}}>{t("place.adn_in_construction")}</Text>}
            </View>
            {!betaGout && <TraceAdn kind="place" id={place.id}/>}
            <PlaceNeighbors key={`nearby-${place.id}`} place={place}/>
            <View style={{gap:theme.spacing.sm}}>
              <PlaceButton testID="place-contribute" label={t("contribution.title")} onPress={()=>router.push({pathname:"/contribute/[id]",params:{id:place.id,name:place.name}} as never)}/>
              <PlaceButton testID="place-question" label={t("place.question_team")} onPress={()=>router.push({pathname:"/support",params:{context:"place:"+place.id,topic:"question"}})}/>
            </View>
          </> : null}
        </MotionView>
      </ScrollView>

      {/* La fiche s'inscrit dans la navigation (03/12/2026) : plus de barre propre à la fiche, la barre de
          l'app reste, l'onglet d'origine allumé. La patte dorée du centre est le « Spawt le ! » de ce lieu ;
          favori et partage sont sur la photo, en face du retour. */}
      <View testID="place-action-bar" style={{flexShrink:0}}>
        <TabBar active={navOrigin()} fabLabel={t("place.spawt_cta")} onTabPress={(tab) => {
          if (tab === "fab") { if (!startingReview) void handleSpawt(); return; }
          router.navigate(tabRoute(tab) as never);
        }}/>
      </View>
      <PlaceSavedSheet visible={savedSheet} placeId={place.id} name={displayName} onClose={() => setSavedSheet(false)}/>

      {/* Réservation 1-tap — sheet groupe + créneau. */}
      <ReservationSheet
        visible={resaVisible}
        placeName={place.name}
        coverUrl={coverUrl}
        neighborhood={place.location.neighborhood}
        onConfirm={onReservationConfirm}
        onClose={() => setResaVisible(false)}
      />
      </View>
    </SafeAreaView>
  );
}

/** Attente, erreur, lieu introuvable : la fiche garde son bandeau noir, la barre d'état reste lisible. */
function FicheShell({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.surface.inverse }}>
    <Masthead />
    <SafeAreaView edges={["bottom"]} style={{ flex: 1, backgroundColor: colors.surface.base }}>{children}</SafeAreaView>
  </SafeAreaView>;
}

/** Favori et partage dans la barre d'actions : 52 px, sur le vert de la barre ; le favori armé passe au doré. */
function ActionIcon({icon,label,onPress,filled=false}:{icon:IconName;label:string;onPress:()=>void;filled?:boolean}) {
  const {colors,radius} = useTheme();
  return <MotionPressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={icon==="bookmark" ? {selected:filled} : {}} style={{width:44,height:44,justifyContent:"center",alignItems:"center",backgroundColor:colors.surface.base,borderRadius:radius.full,borderWidth:1,borderColor:colors.border.subtle}}>
    {filled ? <MotionView preset="pop"><Ico name={icon} size={20} filled color={colors.brand.accent}/></MotionView>
      : <Ico name={icon} size={20} filled={false} color={colors.text.primary}/> }
  </MotionPressable>;
}

function InfoLine({
  label,
  value,
  theme,
  onPress,
}: {
  label: string;
  value: string;
  theme: ReturnType<typeof useTheme>;
  onPress?: () => void;
}) {
  const Wrapper = onPress ? MotionPressable : View;
  // Pas de cast `as (() => void) | undefined` : on omet la prop quand elle
  // n'est pas utilisée (View ignore `onPress`, mais l'omettre est plus propre
  // typage-wise et évite que les wrappers tiers la passent à des handlers).
  const onPressProps = onPress ? { onPress } : {};
  return (
    <Wrapper
      {...onPressProps}
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        paddingVertical: theme.spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border.subtle,
      }}
    >
      <Text
        style={{
          ...theme.typography.preset.small,
          color: theme.colors.text.secondary,
        }}
      >
        {label}
      </Text>
      <Text
        style={{
          ...theme.typography.preset.small,
          color: onPress ? theme.colors.brand.accent : theme.colors.text.primary,
          flex: 1,
          textAlign: "right",
          marginLeft: 12,
        }}
      >
        {value}
      </Text>
    </Wrapper>
  );
}
