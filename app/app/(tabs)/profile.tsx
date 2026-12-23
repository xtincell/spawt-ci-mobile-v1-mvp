// Story 5.3 — Profil spawter (refactor complet).
// PRD §3.1 FR-008 + §20.1 — identité avant utilité. Depuis le 03/12/2026, le Palais est refait au niveau des fiches.

import { MotionPressable } from "../../src/motion";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Linking, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";

import { pickGalleryImage } from "../../src/lib/pick-gallery-image";
import { useTheme } from "../../src/theme/ThemeProvider";
import { BuildBadge } from "../../src/components/primitives/BuildBadge";
import { ChatBubble } from "../../src/components/ChatBubble";
import { OfflineQueueInspector } from "../../src/components/OfflineQueueInspector";
import { useSpawterStore } from "../../src/store/spawter-store";
import { resetAll } from "../../src/lib/storage";
import { inspect } from "../../src/lib/offline-queue";
import { compressAvatar, uploadAvatar } from "../../src/lib/storage-avatars";
import {
  isSupabaseConfigured,
  listMyCoupsDeCoeur,
  type MonCoupDeCoeur,
} from "../../src/lib/data-source";
import { defaultTitleKeyForStade } from "../../src/lib/titres-catalogue";
import { isArchetypeKey } from "../../src/lib/archetype-engine";
import { ARCHETYPES } from "../../src/data/archetypes";
import { chatKey, isChatSilent } from "../../src/lib/chat-voice";
import { track } from "../../src/lib/analytics";
// Progression — teaser compact (badges affichés max 3 + lien écran dédié).
// Visible seulement si au moins un flag progression est actif (OFF par
// défaut → ce bloc n'existe pas, non-régression stricte du profil).
import { useProgressionStore } from "../../src/store/progression-store";
import { useFlag } from "../../src/store/feature-flags";
import { usePlaces } from "../../src/lib/use-places";
import { getActiveCity } from "../../src/lib/city";
import { Masthead } from "../../src/components/Masthead";
import { Ico } from "../../src/components/primitives/Ico";
import { PalaisArchetype, PalaisCoeur, PalaisEnvies, PalaisHero, PalaisStade, PalaisTitres } from "../../src/components/profile/PalaisSections";
// Bêta (`beta-gout`, `beta-jauge`) : ton Palais en clair et sa jauge de netteté. Drapeaux éteints : Palais de la 63.
import { PalaisGoutSection, PalaisJauge } from "../../src/components/profile/PalaisGout";
import { TraceAdn } from "../../src/components/TraceAdn";
import { MokaGuide } from "../../src/components/MokaGuide";
// SPAWT Wrapped — dans le Palais toute la saison, même fermé sur l'accueil (relevé d'Alexandre du 07/12/2026).
import { WrappedBanner } from "../../src/components/share/WrappedBanner";
import { isWrappedSeason, wrappedTeaser, wrappedYearFor } from "../../src/lib/wrapped";
// Bêta 2 (`beta-progression`) : stade et titres, ton top, ta commune, ton mois. Drapeau éteint : Palais de la bêta 1.
import { PalaisCoeurTuiles, PalaisRaccourcis } from "../../src/components/progression/PalaisProgressionBlocks";
// Bêta 2 (`beta-bug`) : « Signaler un bug » en un toucher, dans le bandeau, à côté des réglages.
import { BETA_BUG_FLAG } from "../../src/lib/bug-report";
import { BugReportButton } from "../../src/components/BugReportButton";

export default function ProfileScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();

  const spawter = useSpawterStore((s) => s.spawter);
  const palais = useSpawterStore((s) => s.palais);
  const spawts = useSpawterStore((s) => s.spawts);
  // Q3 — plusieurs visites d'un même lieu ne font qu'un établissement.
  // Un passage passif, annulé ou de démonstration n'est pas une visite déclarée.
  const spawtedPlacesCount = useMemo(
    () => new Set(
      spawts
        .filter((spawt) => !spawt.is_seed && !spawt.is_cancelled &&
          spawt.check_in_type !== "passive" && spawt.checked_in_at !== null)
        .map((spawt) => spawt.place_id),
    ).size,
    [spawts],
  );
  const savedPlaceIds = useSpawterStore((s) => s.savedPlaceIds);
  const { places } = usePlaces();
  const collectionTitres = useSpawterStore((s) => s.collectionTitres);
  const setDisplayedTitle = useSpawterStore((s) => s.setDisplayedTitle);
  const clearDisplayedTitle = useSpawterStore((s) => s.clearDisplayedTitle);
  const updateAvatar = useSpawterStore((s) => s.updateAvatar);
  const reset = useSpawterStore((s) => s.reset);
  // Chantier 13 archétypes — constat de mue en attente (neutre, PRD §5.5).
  const pendingMue = useSpawterStore((s) => s.pendingMue);
  const consumePendingMue = useSpawterStore((s) => s.consumePendingMue);

  // Progression — hooks AVANT le early-return (rules of hooks). Le teaser ne
  // se rend que si au moins un flag progression est actif.
  const badgesV2Enabled = useFlag("badges-v2");
  const collectiblesEnabled = useFlag("collectibles");
  const pawsEnabled = useFlag("paws");
  const defisEnabled = useFlag("defis-collectifs");
  const wrappedEnabled = useFlag("wrapped");
  const betaGout = useFlag("beta-gout");
  const betaJauge = useFlag("beta-jauge");
  const betaProgression = useFlag("beta-progression");
  const betaBug = useFlag(BETA_BUG_FLAG);
  const wrappedYear = useMemo(() => wrappedTeaser(spawts, wrappedYearFor()), [spawts]);
  const progressionEnabled =
    badgesV2Enabled || collectiblesEnabled || pawsEnabled || defisEnabled;
  const progressionBadges = useProgressionStore((s) => s.badges);
  const hydrateProgression = useProgressionStore((s) => s.hydrate);
  const spawterIdForProgression = useSpawterStore((s) => s.spawter?.id ?? null);
  useEffect(() => {
    if (!progressionEnabled || !spawterIdForProgression) return;
    void hydrateProgression(spawterIdForProgression);
  }, [progressionEnabled, spawterIdForProgression, hydrateProgression]);

  // Le Chat au stade Guide se tait (isChatSilent) : le constat ne sera jamais
  // affichable — on l'acquitte silencieusement pour ne pas le laisser traîner.
  const stade = spawter?.stade ?? "touriste";
  const mueSilent = pendingMue !== null && isChatSilent(stade, "archetype_mue");
  useEffect(() => {
    if (mueSilent) void consumePendingMue();
  }, [mueSilent, consumePendingMue]);

  const [queueSize, setQueueSize] = useState(0);
  const [inspectorVisible, setInspectorVisible] = useState(false);
  const refreshQueueSize = useCallback(async () => {
    const list = await inspect();
    setQueueSize(list.length);
  }, []);
  useEffect(() => {
    void refreshQueueSize();
    const id = setInterval(() => {
      void refreshQueueSize();
    }, 5000);
    return () => clearInterval(id);
  }, [refreshQueueSize]);

  useEffect(() => {
    track({ name: "profile_opened", properties: {} });
  }, []);

  // Mes Coups de Cœur — le profil n'en montrait AUCUN. On pouvait en donner,
  // jamais les revoir ni les reprendre : une monnaie rare dont on ne voit pas
  // le solde n'en est pas une. `null` = pas encore chargé, et se distingue
  // d'une liste vide (afficher « aucun » avant de savoir serait un mensonge).
  const [mesCoupsDeCoeur, setMesCoupsDeCoeur] = useState<MonCoupDeCoeur[] | null>(null);
  const chargerCoupsDeCoeur = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    const res = await listMyCoupsDeCoeur();
    setMesCoupsDeCoeur(res ?? []);
  }, []);
  useEffect(() => {
    void chargerCoupsDeCoeur();
  }, [chargerCoupsDeCoeur]);

  if (!spawter || !palais) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.base }}>
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            padding: theme.spacing.lg,
          }}
        >
          <Text style={{ color: theme.colors.text.secondary }}>
            {t("profile.onboarding_pending")}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // R27 — changement de photo de profil : galerie OU caméra (expo-image-picker),
  // crop carré natif (allowsEditing 1:1, affichage circulaire côté UI),
  // compression 512px, upload bucket Storage `avatars` (migration 0031),
  // update `spawters.avatar_url` local-first. Mode démo (pas de Supabase) :
  // l'URI locale compressée sert d'avatar.
  const pickAvatarFrom = async (source: "gallery" | "camera") => {
    try {
      const pickerOptions = {
        allowsEditing: true,
        aspect: [1, 1] as [number, number],
        quality: 1,
      };
      let uri: string | null;
      if (source === "camera") {
        const camera = await import("expo-image-picker");
        const perm = await camera.requestCameraPermissionsAsync();
        if (perm.status !== "granted") {
          // `canAskAgain: false` = refus définitif, ou permission absente du
          // manifeste. Redemander ne servira jamais : le seul chemin passe par
          // les réglages du système, et il faut le dire au lieu de reproposer un
          // dialogue qui ne s'affichera pas.
          const definitif = perm.canAskAgain === false;
          Alert.alert(
            t("profile.avatar_permission_title"),
            definitif
              ? t("profile.avatar_permission_settings")
              : t("profile.avatar_permission_body"),
            definitif
              ? [
                  {
                    text: t("profile.avatar_permission_open_settings"),
                    onPress: () => {
                      void Linking.openSettings();
                    },
                  },
                  { text: t("common.cancel"), style: "cancel" },
                ]
              : undefined,
          );
          return;
        }
        const result = await camera.launchCameraAsync({ mediaTypes: ["images"], ...pickerOptions });
        uri = result.canceled ? null : result.assets[0]?.uri ?? null;
      } else {
        uri = await pickGalleryImage(pickerOptions);
      }
      if (!uri) return;
      const compressed = await compressAvatar(uri);
      const url = isSupabaseConfigured
        ? await uploadAvatar(compressed, spawter.id)
        : compressed;
      if (!url) {
        Alert.alert(t("profile.avatar_upload_failed"));
        return;
      }
      await updateAvatar(url);
      track({ name: "avatar_updated", properties: { source } });
    } catch (err) {
      // Le message générique envoyait chercher la panne du mauvais côté : un
      // module absent, une permission refusée et un envoi qui échoue n'ont ni
      // la même cause ni le même correctif. On rapporte ce qu'on sait.
      const detail = String((err as { message?: string })?.message ?? err).slice(0, 120);
      if (__DEV__) console.warn("[profile] avatar change failed", err);
      Alert.alert(t("profile.avatar_upload_failed"), detail);
    }
  };

  const onAvatarPress = () => {
    Alert.alert(t("profile.avatar_change_title"), undefined, [
      {
        text: t("profile.avatar_change_camera"),
        onPress: () => {
          void pickAvatarFrom("camera");
        },
      },
      {
        text: t("profile.avatar_change_gallery"),
        onPress: () => {
          void pickAvatarFrom("gallery");
        },
      },
      { text: t("common.cancel"), style: "cancel" },
    ]);
  };
  const displayedRow = collectionTitres.find((r) => r.is_displayed);
  const displayedTitleKey = displayedRow?.title_key ?? defaultTitleKeyForStade(spawter.stade);

  const savedPlaces = places.filter((place) => savedPlaceIds.has(place.id));
  const currentCoeur = mesCoupsDeCoeur?.find((c) => c.is_current_month) ?? null;
  const settingsButton = (
    <MotionPressable testID="palais-settings" onPress={() => router.push("/settings" as never)} accessibilityRole="button"
      accessibilityLabel={t("profile.link_settings")} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      style={{ width: 40, height: 40, borderRadius: theme.radius.full, backgroundColor: theme.colors.text.secondary,
        alignItems: "center", justifyContent: "center" }}>
      <Ico name="sliders" size={20} color={theme.colors.text.inverse} />
    </MotionPressable>
  );

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: theme.colors.surface.inverse }}>
      {/* Le Palais refait au niveau des fiches (03/12/2026) : bandeau noir, réglages en roue dentée. */}
      <Masthead city={getActiveCity().name} trailing={betaBug ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.base }}>
          <BugReportButton variant="icon" testID="palais-bug" />
          {settingsButton}
        </View>
      ) : settingsButton} />
      <ScrollView style={{ backgroundColor: theme.colors.surface.base }} contentContainerStyle={{ padding: theme.spacing.base, gap: theme.spacing.base }}>
        {/* Chantier 13 archétypes — constat de mue NEUTRE (PRD §5.5) : une
            bulle de Chat sobre + acquittement. Pas d'overlay, pas de fête. */}
        {pendingMue && !mueSilent
          ? (() => {
              const mueKey = chatKey("archetype_mue", spawter.stade);
              const text = t(mueKey, {
                archetype: t(ARCHETYPES[pendingMue.to].nameKey),
              });
              if (!text || text === mueKey) return null;
              return (
                <View style={{ gap: theme.spacing.sm }}>
                  <ChatBubble
                    stade={spawter.stade}
                    moment="archetype_mue"
                    overrideText={text}
                  />
                  <MotionPressable
                    onPress={() => void consumePendingMue()}
                    accessibilityRole="button"
                    accessibilityLabel={t("profile.mue_ack")}
                    style={({ pressed }) => ({
                      alignSelf: "flex-end",
                      paddingVertical: theme.spacing.xs,
                      paddingHorizontal: theme.spacing.sm,
                      opacity: pressed ? 0.6 : 1,
                    })}
                  >
                    <Text
                      style={{
                        ...theme.typography.preset.caption,
                        color: theme.colors.text.tertiary,
                      }}
                    >
                      {t("profile.mue_ack")}
                    </Text>
                  </MotionPressable>
                </View>
              );
            })()
          : null}

        <PalaisHero
          name={spawter.display_name}
          stade={spawter.stade}
          neighborhood={spawter.neighborhood ?? null}
          avatarUrl={spawter.avatar_url}
          onAvatarPress={onAvatarPress}
          counts={[
            { key: "spawts", value: spawtedPlacesCount, onPress: () => router.push((betaProgression ? "/palais/stade" : "/spawts") as never) },
            { key: "envies", value: savedPlaceIds.size, onPress: () => router.push((betaProgression ? "/palais/envies" : "/saved") as never) },
            // Pas de chiffre tant que la liste n'est pas revenue : « 0 » avant de savoir serait faux.
            { key: "coeurs", value: mesCoupsDeCoeur ? mesCoupsDeCoeur.length : null, onPress: () => router.push((betaProgression ? "/palais/envies" : "/coups-de-coeur") as never) },
          ]}
        />

            <MokaGuide profile />
            {betaGout ? <PalaisGoutSection palais={palais} spawterId={spawter.id} nettete={betaJauge ? palais.confidence_score : null} /> : null}
            <TraceAdn kind="spawter" id={spawter.id}/>
        {betaJauge ? <PalaisJauge confidence={palais.confidence_score} uniqueSpots={spawter.unique_spots ?? 0} stade={spawter.stade} /> : null}

        {wrappedEnabled && isWrappedSeason() ? (
          <WrappedBanner
            testID="palais-wrapped"
            flush
            year={wrappedYearFor()}
            tables={wrappedYear.tables}
            places={wrappedYear.places}
            onPress={() => router.push("/wrapped" as never)}
          />
        ) : null}

        {betaProgression ? <MotionPressable testID="palais-stade-lien" accessibilityRole="button" accessibilityLabel={t("betaProgression.stade.title")}
          onPress={() => router.push("/palais/stade" as never)}>
          <PalaisStade stade={spawter.stade} uniqueSpots={spawtedPlacesCount} />
        </MotionPressable> : <PalaisStade stade={spawter.stade} uniqueSpots={spawtedPlacesCount} />}

        {/* L'archétype en tirage photo. R8 : le radar reste interne, l'identité passe par cette carte. */}
        {isArchetypeKey(spawter.quiz_archetype) ? <PalaisArchetype archetypeKey={spawter.quiz_archetype} /> : null}

        <PalaisEnvies
          places={savedPlaces}
          onOpen={(id) => router.push({ pathname: "/place/[id]", params: { id, ref: "direct" } })}
          onAll={() => router.push("/saved" as never)}
        />

        {betaProgression ? <>
          <PalaisCoeurTuiles coeurs={mesCoupsDeCoeur} />
          <PalaisRaccourcis />
        </> : <PalaisCoeur
          current={currentCoeur}
          onOpen={(id) => router.push({ pathname: "/place/[id]", params: { id, ref: "direct" } })}
          onAll={() => router.push("/coups-de-coeur" as never)}
        />}

        <PalaisTitres
          stade={spawter.stade}
          displayedTitleKey={displayedTitleKey}
          onSetDisplayed={(key) => {
            if (key === defaultTitleKeyForStade(spawter.stade)) void clearDisplayedTitle();
            else void setDisplayedTitle(key);
          }}
        />

        {/* Progression — teaser compact : badges affichés (max 3, invariant
            DB) + compteur + lien vers l'écran dédié. S'intègre SANS toucher
            archétype/Pionnier — flags OFF par défaut = bloc absent. */}
        {progressionEnabled ? (
          <View testID="profile-progression-teaser" style={{ gap: theme.spacing.sm }}>
            <Text
              style={{
                ...theme.typography.preset.caption,
                color: theme.colors.text.tertiary,
              }}
            >
              {t("progression.profile_teaser_title")}
            </Text>
            {(() => {
              const unlocked = progressionBadges?.unlocked ?? [];
              const displayed = unlocked.filter((b) => b.is_displayed).slice(0, 3);
              return displayed.length > 0 ? (
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    gap: theme.spacing.sm,
                  }}
                >
                  {displayed.map((b) => (
                    <View
                      key={b.badge_code}
                      testID={`profile-displayed-badge-${b.badge_code}`}
                      style={{
                        paddingVertical: theme.spacing.xs,
                        paddingHorizontal: theme.spacing.base,
                        borderRadius: theme.radius.full,
                        borderWidth: 1,
                        borderColor: theme.colors.brand.primary,
                      }}
                    >
                      <Text
                        style={{
                          ...theme.typography.preset.caption,
                          color: theme.colors.brand.primary,
                        }}
                      >
                        {t(`badge.${b.badge_code}.title`)}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null;
            })()}
            <QuickLink
              label={t("progression.profile_teaser_cta")}
              count={progressionBadges?.unlocked.length ?? 0}
              onPress={() => router.push("/progression" as never)}
            />
          </View>
        ) : null}

        {queueSize > 0 ? (
          <MotionPressable
            onPress={() => setInspectorVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={t("offline_queue.open_button")}
            style={({ pressed }) => ({
              padding: theme.spacing.base,
              backgroundColor: theme.colors.surface.subtle,
              borderRadius: theme.radius.lg,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text
              style={{
                ...theme.typography.preset.body,
                color: theme.colors.text.primary,
              }}
            >
              {t("offline_queue.open_button")} · {queueSize}
            </Text>
          </MotionPressable>
        ) : null}

        <MotionPressable
          onPress={async () => {
            await resetAll();
            reset();
          }}
          style={({ pressed }) => ({
            paddingVertical: theme.spacing.sm,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Text
            style={{
              color: theme.colors.state.danger,
              ...theme.typography.preset.small,
              textAlign: "center",
            }}
          >
            {t("profile.reset_demo")}
          </Text>
        </MotionPressable>

        {/* Story 7.1 — surface in-app du build (À propos) pour bug reports. */}
        <BuildBadge />
      </ScrollView>
      <OfflineQueueInspector
        visible={inspectorVisible}
        onClose={() => {
          setInspectorVisible(false);
          void refreshQueueSize();
        }}
      />
    </SafeAreaView>
  );
}

function QuickLink({
  label,
  count,
  onPress,
}: {
  label: string;
  count?: number;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <MotionPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingVertical: theme.spacing.base,
        paddingHorizontal: theme.spacing.lg,
        backgroundColor: theme.colors.surface.raised,
        borderRadius: theme.radius.lg,
        borderWidth: 1,
        borderColor: theme.colors.border.subtle,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Text style={{ ...theme.typography.preset.body, color: theme.colors.text.primary }}>
        {label}
      </Text>
      {typeof count === "number" ? (
        <Text style={{ ...theme.typography.preset.data, color: theme.colors.brand.primary }}>
          {count}
        </Text>
      ) : null}
    </MotionPressable>
  );
}
