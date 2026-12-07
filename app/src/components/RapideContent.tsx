import { PanelNotice } from "./ExploreCollections";
import { useNavigationAction } from "../lib/use-navigation-action";
// Mode Rapide — écran swipe de suggestions (feature post-MVP #1).
//
// Derrière le flag `mode-rapide` (seed V2, OFF par défaut) : flag off →
// le panneau intégré explique l’indisponibilité ; un deep link autonome
// reste redirigé vers l’Accueil. Aucun flag n’est activé ici.
//
// Deck : buildRapideDeck (rankPlaces canonique) sur la MÊME source de lieux
// que le feed (listPlaces), favoris exclus.
// Le deck est FIGÉ à la construction : un like en cours de session ne
// re-filtre pas les cartes restantes (sinon la pile sauterait sous le doigt).
//
// Chaque swipe nourrit : 1) les favoris (like → toggleSaved), 2) user_signals
// (swipe_like / swipe_pass, migration 0046) via track, 3) le Palais (signal
// FAIBLE via applySwipeSignal — moteur rapide-signals).

import { useEffect, useRef, useState } from "react";
import { Alert, ActivityIndicator, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Redirect, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";

import { useTheme } from "../theme/ThemeProvider";
import { SwipeDeck } from "./place/SwipeDeck";
import { DataLoadNotice } from "./DataLoadNotice";
import { ModeHeader } from "./ModeHeader";
import { Ico } from "./primitives/Ico";
import { listPlaces } from "../lib/data-source";
import { buildRapideDeck } from "../lib/rapide-deck";
import type { PlaceWithScore } from "../lib/matching";
import { matchingExtrasNow } from "../lib/matching-model";
import { track } from "../lib/analytics";
import { useSpawterPosition } from "../lib/use-spawter-position";
import { useSpawterStore } from "../store/spawter-store";
import { useFlag } from "../store/feature-flags";
import { EMPTY_PALAIS } from "../data/seed/sample-spawter";

export function RapideContent({
  embedded = false,
  onBack,
  active = true,
}: {
  embedded?: boolean;
  onBack?: () => void;
  active?: boolean;
}) {
  const theme = useTheme();
  const router = useRouter();
  const navigate = useNavigationAction();
  const { t } = useTranslation();

  // Tous les hooks AVANT tout early return (leçon R22 — rules of hooks).
  const enabled = useFlag("mode-rapide");
  const position = useSpawterPosition();

  const toggleSaved = useSpawterStore((s) => s.toggleSaved);
  const isSaved = useSpawterStore((s) => s.isSaved);
  const applySwipeSignal = useSpawterStore((s) => s.applySwipeSignal);

  const [deck, setDeck] = useState<PlaceWithScore[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Premier swipe effectué → deck définitivement figé (un fix GPS tardif ne
  // doit pas reconstruire la pile sous le doigt du spawter).
  const startedRef = useRef(false);
  const openedTrackedRef = useRef(false);

  useEffect(() => {
    if (!enabled || !active) return;
    if (startedRef.current) return;
    let cancelled = false;
    setFailed(false);
    void (async () => {
      const places = await listPlaces();
      if (cancelled || startedRef.current) return;
      // Snapshot du store au moment du build — le deck est une photo, pas
      // une vue réactive (cf. commentaire de tête).
      const st = useSpawterStore.getState();
      const built = buildRapideDeck(
        places,
        {
          spawter_palais: st.palais ?? EMPTY_PALAIS,
          spawter_lat: position.lat,
          spawter_lng: position.lng,
          visited_place_ids: new Set(
            st.spawts.filter((s) => s.is_verified).map((s) => s.place_id),
          ),
          saved_place_ids: st.savedPlaceIds,
          now: new Date(),
          ...matchingExtrasNow(),
        },
      );
      setDeck(built);
      if (!openedTrackedRef.current) {
        openedTrackedRef.current = true;
        track({
          name: "rapide_opened",
          properties: { deck_size: built.length },
        });
      }
    })().catch(() => {
      if (!cancelled && !startedRef.current) setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [
    enabled,
    active,
    position.lat,
    position.lng,
    position.source,
    attempt,
  ]);

  // Flag off → retour feed (déf. en profondeur : l'entrée est déjà masquée).
  if (!enabled) {
    return embedded ? (
      <PanelNotice message={t("rapide.unavailable")} />
    ) : (
      <Redirect href="/(tabs)" />
    );
  }

  const onLike = (item: PlaceWithScore, deckPosition: number) => {
    startedRef.current = true;
    setFailed(false);
    // Le deck exclut les favoris au build, mais on re-garde l'idempotence
    // (double événement, re-entrée) : jamais de un-save par accident.
    if (!isSaved(item.place.id)) {
      void toggleSaved(item.place.id).catch(() =>
        Alert.alert(t("saved.save_failed")),
      );
    }
    void applySwipeSignal(item.adn, "like");
    track({
      name: "rapide_swipe_like",
      properties: {
        place_id: item.place.id,
        match_score: item.match_score,
        deck_position: deckPosition,
      },
    });
  };

  const onPass = (item: PlaceWithScore, deckPosition: number) => {
    startedRef.current = true;
    setFailed(false);
    void applySwipeSignal(item.adn, "pass");
    track({
      name: "rapide_swipe_pass",
      properties: {
        place_id: item.place.id,
        match_score: item.match_score,
        deck_position: deckPosition,
      },
    });
  };

  const onOpenPlace = (item: PlaceWithScore) => {
    navigate(() =>
      router.push({
        pathname: "/place/[id]",
        params: { id: item.place.id, ref: "rapide" },
      }),
    );
  };

  const onDeckEnded = () => {
    track({
      name: "rapide_deck_ended",
      properties: { deck_size: deck?.length ?? 0 },
    });
  };

  const onBackToFeed = () => {
    if (onBack) onBack();
    else router.replace("/(tabs)");
  };

  const Container = embedded ? View : SafeAreaView;
  return (
    <Container
      edges={["top"]}
      style={{
        flex: 1,
        backgroundColor: embedded
          ? theme.colors.surface.subtle
          : theme.colors.surface.base,
      }}
    >
      {/* Sur l'accueil, le mode porte le même en-tête que les quatre autres. */}
      {embedded ? (
        <ModeHeader mode="rapide" title={t("rapide.title")} subtitle={t("home.interfaces.rapide.subtitle")} />
      ) : <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: theme.spacing.base,
          paddingVertical: theme.spacing.sm,
          gap: theme.spacing.base,
        }}
      >
        {!embedded ? (
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={t("common.back")}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={{ minWidth: 44, minHeight: 44, justifyContent: "center" }}
          >
            <Ico name="arrow-left" size={22} />
          </Pressable>
        ) : null}
        <View style={{ flex: 1 }}>
          <Text
            style={{
              ...theme.typography.preset.h1,
              color: theme.colors.text.primary,
            }}
          >
            {t("rapide.title")}
          </Text>
          <Text
            style={{
              ...theme.typography.preset.small,
              color: theme.colors.text.secondary,
            }}
          >
            {t("rapide.subtitle")}
          </Text>
        </View>
      </View>}

      <DataLoadNotice
        loading={false}
        failed={failed}
        onRetry={() => setAttempt((n) => n + 1)}
      />
      {deck === null && failed ? null : deck === null ? (
        <View
          style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
        >
          <ActivityIndicator color={theme.colors.brand.primary} />
        </View>
      ) : (
        <SwipeDeck
          deck={deck}
          onLike={onLike}
          onPass={onPass}
          onOpenPlace={onOpenPlace}
          onDeckEnded={onDeckEnded}
          onBackToFeed={onBackToFeed}
        />
      )}
    </Container>
  );
}
