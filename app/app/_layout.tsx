import { PilotReturn } from "../src/components/PilotReturn";
import { recordColdOpen } from "../src/lib/pilot-journey";
import { startContentSync } from "../src/lib/content-sync";
import { startAppActivity } from "../src/lib/app-activity";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform, Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Stack, useRouter, useSegments } from "expo-router";
import { useReducedMotion } from "../src/motion";
import { screenTransition } from "../src/motion/navigation";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { ThemeProvider } from "../src/theme/ThemeProvider";
import { palette, typography } from "../src/theme/tokens";
import { useStartupHydration } from "../src/lib/use-startup-hydration";
import { retireNativeSplash } from "../src/lib/retire-native-splash";
import { getRouteGuardDecision } from "../src/lib/route-guard";
import { useAppFonts } from "../src/theme/useAppFonts";
import { useSpawterStore } from "../src/store/spawter-store";
import { flushPendingSignals } from "../src/lib/analytics";
import { isBackendMissing, isSupabaseConfigured } from "../src/lib/data-source";
// CR finding M1 — import dynamique gated __DEV__ pour que le module + ses
// credentials env vars NE soient PAS bundlés en prod. Le gate runtime interne
// à maybeDevAutologin ne suffit pas : le `import` statique embarque le code
// dans le bundle JS livré au spawter.
// Story 4.1 — import side-effect : enregistre `TaskManager.defineTask` au
// niveau module (invariant OS-kill Tecno/Infinix). Doit être importé une
// seule fois au Root, avant tout mount des écrans.
import "../src/lib/guet";
import {
  ensureGuetChannel,
  setupGuetCategories,
  bootGuet,
  shutdownGuet,
} from "../src/lib/guet";
import { AppOpening } from "../src/components/brand/AppOpening";
import { MokaSays } from "../src/components/MokaSays";
import { hasDarkTop, useSettled } from "../src/lib/status-bar";
import { AppStatusBar } from "../src/components/AppStatusBar";
import { BadgePremierSpawt } from "../src/components/BadgePremierSpawt";
import { StadeCelebration } from "../src/components/StadeCelebration";
// Bêta 2 (`beta-progression`) : le moment signé d'un nouveau stade remplace la célébration de la 63.
import { StadeSigne } from "../src/components/progression/StadeSigne";
// Progression — célébration « badge débloqué » (file FIFO du store, flag
// badges-v2). Même doctrine d'overlay root que StadeCelebration.
import { BadgeUnlocked } from "../src/components/progression/BadgeUnlocked";
import { useProgressionStore } from "../src/store/progression-store";
import { useFlag, useFeatureFlagsStore } from "../src/store/feature-flags";
import {
  bootOfflineQueue,
  shutdownOfflineQueue,
} from "../src/lib/offline-queue-init";
// Feature 13 — push serveur : enregistrement du token Expo + routage des taps
// (deep link `data.deep_link`). Listener séparé de celui du Guet.
import {
  registerPushToken,
  registerPushResponseHandler,
} from "../src/lib/push-token";
import { initMonitoring } from "../src/lib/monitoring";
import "../src/i18n";

// Câblage MVP — crash reporting le plus tôt possible (no-op sans DSN).
initMonitoring();

// Garder le splash natif Expo jusqu'à ce que useAppFonts ait fini (loaded || error).
// `.catch(() => {})` neutralise l'erreur "already hidden" en Fast Refresh.
void SplashScreen.preventAutoHideAsync().catch(() => {
  /* no-op */
});
// Le raccord utilise le même repère : aucun fondu natif ne doit masquer le
// surgissement joué ensuite par React. Android applique duration, pas fade.
SplashScreen.setOptions({ duration: 0, fade: false });

function RouteGuard({ onReady }: { onReady: (ready: boolean) => void }) {
  const router = useRouter();
  const segments = useSegments();
  const hydrating = useSpawterStore((s) => s.hydrating);
  const spawter = useSpawterStore((s) => s.spawter);

  useEffect(() => {
    const decision = getRouteGuardDecision({
      firstSegment: segments[0] as string | undefined,
      hydrating,
      hasSpawter: spawter !== null,
    });
    onReady(decision.ready);
    if (!decision.ready && decision.redirect) router.replace(decision.redirect);
  }, [hydrating, spawter, segments, router, onReady]);

  return null;
}

export default function RootLayout() {
  const reducedMotion = useReducedMotion();
  // Tous les hooks doivent rester au-dessus du early-return `null` (rules of
  // hooks) — ne pas insérer d'effet side-effect ici sans déplacer le guard.
  const hydrate = useSpawterStore((s) => s.hydrate);
  useEffect(() => {
    if (Platform.OS === "android" && isSupabaseConfigured) void recordColdOpen().catch(() => undefined);
  }, []);
  const { fontsLoaded, fontError } = useAppFonts();
  const route: readonly string[] = useSegments();
  // Barre d'état. Le fond de l'app est clair : les pictos d'état sont sombres, sauf là où le
  // haut de l'écran est noir — le bandeau de l'accueil et de la fiche, et les écrans « nuit »
  // (écran d'entrée, révélation du Palais, rétrospective). Android dessine l'app sous la barre
  // d'état : c'est l'écran qui en peint le fond, la couleur passée à <StatusBar> n'y fait rien.
  const darkTop = hasDarkTop(route);

  const { t } = useTranslation();
  const restoreAccount = useCallback(async () => {
    if (__DEV__) {
      const { maybeDevAutologin } = await import("../src/lib/dev-autologin");
      await maybeDevAutologin();
    }
    await hydrate();
  }, [hydrate]);
  const { failed: hydrationFailed, retry: retryHydration } = useStartupHydration(restoreAccount);

  // Story 4.1 + 4.2 — channel Android + catégories d'actions notif (Confirmer/Snooze).
  // Idempotent — pose les fondations pour scheduleGuetPrompt côté guet-task.
  useEffect(() => {
    void ensureGuetChannel().catch(() => undefined);
    void setupGuetCategories().catch(() => undefined);
  }, []);

  // Câblage MVP — orchestrateur du Guet : dès qu'un spawter onboardé existe,
  // proximité → contenu, sans créer de visite automatique.
  // Au logout (spawter → null post-hydratation), tout est désarmé.
  const spawterId = useSpawterStore((s) => s.spawter?.id ?? null);
  const storeHydrating = useSpawterStore((s) => s.hydrating);
  useEffect(() => {
    if (storeHydrating || !spawterId || !isSupabaseConfigured) return;
    const refresh = () => { void import("../src/store/outings-store").then(m => m.refreshCurrentOutings()).catch(() => undefined); };
    refresh();
    const sub = AppState.addEventListener("change", state => { if (state === "active") refresh(); });
    return () => sub.remove();
  }, [spawterId, storeHydrating]);
  // Editorial availability must not depend on geofencing consent or opt-out.
  useEffect(() => {
    if (storeHydrating) return;
    const refresh = () => { void useFeatureFlagsStore.getState().hydrate(spawterId); };
    refresh();
    const sub = AppState.addEventListener("change", state => { if (state === "active") refresh(); });
    const timer = setInterval(() => { if (AppState.currentState === "active") refresh(); }, 60_000);
    return () => { sub.remove(); clearInterval(timer); };
  }, [spawterId, storeHydrating]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    return startContentSync(async () => {
      const { supabase } = await import("../src/lib/supabase");
      const { withReadTimeout } = await import("../src/lib/data-read-error");
      const { data, error } = await withReadTimeout("content_status", signal => supabase.rpc("public_content_status").abortSignal(signal));
      if (error || typeof data !== "string") throw error ?? new Error("content_status_failed");
      return data;
    });
  }, []);
  useEffect(() => {
    if (!isSupabaseConfigured || storeHydrating || !spawterId) return;
    let cancelled = false;
    let stop: (() => void) | undefined;
    void startAppActivity(spawterId).then(cleanup => {
      if (cancelled) cleanup(); else stop = cleanup;
    }).catch(() => {});
    return () => { cancelled = true; stop?.(); };
  }, [spawterId, storeHydrating]);

  useEffect(() => {
    if (storeHydrating) return;
    if (spawterId) {
      // Feature 13 — registerPushToken APRÈS bootGuet (séquencé, pas en
      // parallèle) : les deux passent par le même helper de permission
      // notifications, l'ordre garantit un seul dialogue système. Couvre le
      // login réussi ET le boot avec session (spawterId passe non-null dans
      // les deux cas). Jamais avant le consentement : un spawter n'existe
      // qu'après l'écran consent bloquant de l'onboarding.
      void (async () => {
        await bootGuet().catch(() => undefined);
        await registerPushToken();
      })();
    } else {
      void shutdownGuet();
    }
  }, [spawterId, storeHydrating]);

  // Feature 13 — tap d'une notification push serveur → deep link. Monté 1× au
  // Root (indépendant du Guet : fonctionne même Guet opt-out ou non booté).
  useEffect(() => {
    const unsubscribe = registerPushResponseHandler();
    return unsubscribe;
  }, []);

  // Story 4.3 — branche NetInfo → flush des mutations spawt_checkin queue offline.
  // No-op en mode démo (pas de Supabase) et tolérant à l'absence de NetInfo (web).
  useEffect(() => {
    void bootOfflineQueue();
    return () => {
      shutdownOfflineQueue();
    };
  }, []);

  // Story 4.2 — Premier Spawt : overlay rendu si pendingBadge non-null.
  const pendingBadge = useSpawterStore((s) => s.pendingBadge);
  const consumePendingBadge = useSpawterStore((s) => s.consumePendingBadge);

  // Story 5.4 — Célébration de stade : overlay rendu si pendingStadeCelebration non-null.
  const pendingStadeCelebration = useSpawterStore((s) => s.pendingStadeCelebration);
  const consumePendingStadeCelebration = useSpawterStore(
    (s) => s.consumePendingStadeCelebration,
  );

  // Progression — file de badges à célébrer (FIFO). L'overlay ne sort que si
  // le flag badges-v2 est actif ET qu'aucune célébration de stade n'est en
  // cours (le stade prime — un rituel à la fois).
  const badgesV2Enabled = useFlag("badges-v2");
  const progressionEnabled = useFlag("beta-progression");
  const stadeRouter = useRouter();
  const pendingBadgeCelebrations = useProgressionStore(
    (s) => s.pendingBadgeCelebrations,
  );
  const consumeBadgeCelebration = useProgressionStore(
    (s) => s.consumeBadgeCelebration,
  );

  // CR finding M9 — gate les overlays sur !hydrating pour empêcher leur mount
  // pré-hydrate (sinon unlockTitle dans consumePendingBadge serait no-op à cause
  // de `spawter === null` et le badge serait perdu à jamais).
  const hydrating = useSpawterStore((s) => s.hydrating);

  // Les célébrations (premier spawt, stade, badge) couvrent l'écran d'un fond nuit, dans une
  // fenêtre à part. Une telle fenêtre recopie le style des pictos d'état à son ouverture :
  // elle ne s'ouvre donc qu'un instant après le passage des pictos en clair (`nightReady`).
  const nightOverlay = !hydrating && (
    pendingBadge !== null
    || pendingStadeCelebration !== null
    || (badgesV2Enabled && pendingBadgeCelebrations.length > 0)
  );
  const nightReady = useSettled(nightOverlay);

  const [openingVisible, setOpeningVisible] = useState(true);
  const [openingStarted, setOpeningStarted] = useState(Platform.OS === "web");
  const [routeReady, setRouteReady] = useState(false);
  const finishOpening = useCallback(() => setOpeningVisible(false), []);
  const splashHidden = useRef(false);
  const rootLaidOut = useRef(false);
  const openingArtworkLoaded = useRef(false);
  const openingFrame = useRef<number | null>(null);
  useEffect(() => () => {
    if (openingFrame.current !== null) cancelAnimationFrame(openingFrame.current);
  }, []);
  // Le relais natif → React attend une surface effectivement disposée.
  const hideSplash = useCallback(() => {
    if (!rootLaidOut.current || splashHidden.current || (!fontsLoaded && !fontError && Platform.OS !== "web")) return;
    if (!openingArtworkLoaded.current && !hydrationFailed && !isBackendMissing) return;
    splashHidden.current = true;
    void retireNativeSplash().then(() => {
      // Android confirme le retrait de sa fenêtre sur son propre thread UI.
      // Laisser aussi React peindre le relais avant de démarrer les images V2.
      openingFrame.current = requestAnimationFrame(() => {
        openingFrame.current = requestAnimationFrame(() => {
          openingFrame.current = null;
          setOpeningStarted(true);
        });
      });
    }).catch((err: unknown) => {
      splashHidden.current = false;
      if (__DEV__) console.warn("[splash] hideAsync failed", err);
    });
  }, [fontsLoaded, fontError, hydrationFailed]);
  const onRootLayout = useCallback(() => {
    rootLaidOut.current = true;
    hideSplash();
  }, [hideSplash]);
  const onOpeningArtworkReady = useCallback(() => {
    openingArtworkLoaded.current = true;
    hideSplash();
  }, [hideSplash]);
  useEffect(() => { hideSplash(); }, [hideSplash]);

  // Flush la queue analytics AsyncStorage à chaque SIGNED_IN (Story 1.7 D2 +
  // câblage attendu par Story 2.3 OTP). En mode démo (pas d'env Supabase),
  // on skip — pas de session auth donc rien à drainer côté DB.
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let unsub: (() => void) | null = null;
    let cancelled = false;
    void (async () => {
      // Import dynamique — cohérent avec la règle d'or data-source.
      const { supabase } = await import("../src/lib/supabase");
      if (cancelled) return;
      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        const state = useSpawterStore.getState();
        state.observeAuthSession(session?.user.id ?? null);
        // SDK auth callbacks run under its session lock. Defer any code
        // that may read auth again until that lock has been released.
        if (event === "SIGNED_IN") setTimeout(() => { void flushPendingSignals(); }, 0);
      });
      unsub = () => data.subscription.unsubscribe();
    })();
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, []);

  // Tant que les polices ne sont ni chargées ni en erreur, garder le splash natif.
  // Sur web, expo-splash-screen est no-op et expo-font charge via CSS @font-face
  // (asynchrone, sans signal fiable côté useFonts) — gate désactivé pour éviter
  // un null persistant qui rend l'app blanche dans le navigateur.
  if (Platform.OS !== "web" && !fontsLoaded && !fontError) return null;

  // Une lecture locale échouée ne signifie pas « aucun compte ».
  if (hydrationFailed && !isBackendMissing) {
    return (
      <GestureHandlerRootView onLayout={onRootLayout} style={{ flex: 1, backgroundColor: palette.black }}>
        <SafeAreaProvider>
          <StatusBar style="light" backgroundColor={palette.black} />
          <View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 28, gap: 24 }}>
            <Text accessibilityRole="alert" style={{ ...typography.preset.body, color: palette.blancCasse, textAlign: "center" }}>
              {t("common.error_generic")}
            </Text>
            <Pressable accessibilityRole="button" onPress={retryHydration} style={{ padding: 16 }}>
              <Text style={{ ...typography.preset.body, color: palette.gold }}>{t("saved.retry")}</Text>
            </Pressable>
          </View>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }

  // Binaire sans backend ET sans opt-in démo : on le dit franchement au lieu de
  // servir des fixtures. C'est ce silence-là qui a fait passer des APK vides
  // pour un produit non fonctionnel — l'app paraissait cassée alors que seule
  // la configuration de build manquait.
  if (isBackendMissing) {
    return (
      <GestureHandlerRootView onLayout={onRootLayout} style={{ flex: 1, backgroundColor: palette.black }}>
        <SafeAreaProvider>
          <StatusBar style="light" backgroundColor={palette.black} />
          <View
            accessibilityRole="alert"
            style={{
              flex: 1,
              backgroundColor: palette.black,
              alignItems: "center",
              justifyContent: "center",
              padding: 28,
            }}
          >
            <Text
              style={{ color: palette.gold, fontSize: 18, marginBottom: 12, textAlign: "center" }}
            >
              {t("common.setup_title")}
            </Text>
            <Text
              style={{ color: palette.blancCasse, fontSize: 14, lineHeight: 21, textAlign: "center" }}
            >
              {t("common.setup_help")}
              {__DEV__ ? "\nEXPO_PUBLIC_SUPABASE_URL + EXPO_PUBLIC_SUPABASE_ANON_KEY (EAS) / EXPO_PUBLIC_DEMO_MODE=true" : null}
            </Text>
          </View>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }

  const lightStatusIcons = !openingVisible && (darkTop || nightOverlay);

  return (
    <GestureHandlerRootView onLayout={onRootLayout} style={{ flex: 1, backgroundColor: openingVisible ? palette.pureWhite : palette.black }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AppStatusBar light={lightStatusIcons} />
          <RouteGuard onReady={setRouteReady} />
          <Stack
            screenOptions={({ route }) => ({
              headerShown: false,
              contentStyle: { backgroundColor: palette.black },
              animation: screenTransition(route.name, reducedMotion),
            })}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="(onboarding)" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="place/[id]/index" options={{ presentation: "card" }} />
            <Stack.Screen
              name="place/[id]/reviews"
              options={{ presentation: "card" }}
            />
            <Stack.Screen name="search" options={{ presentation: "modal" }} />
            <Stack.Screen name="saved" options={{ presentation: "card" }} />
            <Stack.Screen name="fetes/index" options={{ presentation: "card" }} />
            <Stack.Screen name="saveurs" options={{ presentation: "card" }} />
            <Stack.Screen name="vacances" options={{ presentation: "card" }} />
            <Stack.Screen name="fetes/[id]" options={{ presentation: "card" }} />
            {/* Sprint 2 — modes plein écran (flags mode-rapide / mode-explore). */}
            <Stack.Screen name="rapide" options={{ presentation: "card" }} />
            <Stack.Screen name="explore" options={{ presentation: "card" }} />
            <Stack.Screen
              name="explore/[slug]"
              options={{ presentation: "card" }}
            />
            <Stack.Screen name="settings" options={{ presentation: "card" }} />
            {/* Progression — badges/collection/paws/défis (flags OFF par défaut). */}
            <Stack.Screen name="progression" options={{ presentation: "card" }} />
            {/* Feature 18 — suggestion de lieu (flag suggestions-lieux). */}
            <Stack.Screen name="suggest-place" options={{ presentation: "modal" }} />
            {/* SPAWT Wrapped — rétrospective annuelle (flag wrapped). */}
            <Stack.Screen name="wrapped" options={{ presentation: "modal" }} />
            {/* Résa 1-tap — « mes résas » (flag reservation-1tap). */}
            <Stack.Screen name="reservations" options={{ presentation: "card" }} />
            {/* Mode Crew — écran de session (flag mode-crew, entrée via l'onglet Meute). */}
            <Stack.Screen name="crew/[id]" options={{ presentation: "card" }} />
            <Stack.Screen
              name="review/[spawt_id]"
              options={{ presentation: "modal" }}
            />
          </Stack>
          <PilotReturn />
          <BadgePremierSpawt
            visible={nightReady && pendingBadge !== null}
            place_name={pendingBadge?.place_name}
            onDismiss={() => {
              void consumePendingBadge();
            }}
          />
          {progressionEnabled ? <StadeSigne
            visible={nightReady && pendingStadeCelebration !== null}
            to_stade={pendingStadeCelebration?.to_stade}
            unique_spots={pendingStadeCelebration?.unique_spots}
            onDismiss={() => {
              void consumePendingStadeCelebration();
            }}
            onSeePalais={() => stadeRouter.push("/(tabs)/profile" as never)}
          /> : <StadeCelebration
            visible={nightReady && pendingStadeCelebration !== null}
            from_stade={pendingStadeCelebration?.from_stade}
            to_stade={pendingStadeCelebration?.to_stade}
            unique_spots={pendingStadeCelebration?.unique_spots}
            onDismiss={() => {
              void consumePendingStadeCelebration();
            }}
          />}
          <BadgeUnlocked
            visible={
              nightReady &&
              badgesV2Enabled &&
              pendingStadeCelebration === null &&
              pendingBadgeCelebrations.length > 0
            }
            code={pendingBadgeCelebrations[0]}
            queueLength={pendingBadgeCelebrations.length}
            onDismiss={consumeBadgeCelebration}
          />
          {/* Moka réagit aux gestes (lieu gardé, coup de cœur, partage) : une bulle au-dessus
              de la barre du bas, sur tous les écrans, sans capter aucun toucher. */}
          <MokaSays />
          {/* R23 — l'ouverture animée est le DERNIER enfant : elle recouvre
              tout (Stack + overlays) jusqu'à sa fin ou un tap. */}
          {openingVisible ? (
            <AppOpening start={openingStarted} ready={routeReady && !hydrating} onFinished={finishOpening} onArtworkReady={onOpeningArtworkReady} />
          ) : null}
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
