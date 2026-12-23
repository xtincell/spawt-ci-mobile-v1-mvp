// L'onglet La Bande de la bêta 2 (drapeau `beta-social`), maquette `bande-fil` et `bande-fil-fin`.
//
// Reprend le fil de la 63 (`useCommunityFeed` : avis réels et coups de cœur publics, pagination,
// relecture après un avis publié) et ses filtres Tout / Avis / Coups de cœur. Ajoute :
//   - quatre tuiles : Décider ensemble, Choix du Chat, Ta commune, Inviter (en pointillé) ;
//   - la carte nominative sans compteur (BandeFilCard), un seul avis par auteur et par lieu ;
//   - la fin du fil : « C'est tout pour le moment », puis Inviter et Spawter.
// Un lien d'invitation au Crew (`?crewCode=`) ou un vote en cours garde le bloc du Crew de la 63.

import { MotionPressable, MotionView, motion, useReducedMotion } from "../../motion";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { Animated, Easing, FlatList, Platform, RefreshControl, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";

import { useTheme } from "../../theme/ThemeProvider";
import { DataSourceBanner } from "../DataSourceBanner";
import { DataLoadNotice } from "../DataLoadNotice";
import { EmptyState } from "../EmptyState";
import { CatMark } from "../brand/CatMark";
import { Ico } from "../primitives/Ico";
import { CrewBlock } from "../crew/CrewBlock";
import { useCommunityFeed } from "../../lib/use-community-feed";
import type { CommunityFilter } from "../../lib/community";
import { normalizeCrewInviteCode } from "../../lib/share-links";
import { orderFil } from "../../lib/bande-social";
import { track } from "../../lib/analytics";
import { useFlag } from "../../store/feature-flags";
import { useCrewStore } from "../../store/crew-store";
import { useSpawterStore } from "../../store/spawter-store";
import { BandeFilCard } from "./BandeFilCard";
import { BandeTile, useDateWords } from "./BandeParts";
import { useSaveGesture, useUseful } from "./useBandeGestures";

const FILTERS: readonly CommunityFilter[] = ["all", "review", "coup"];

export function BandeSocialScreen() {
  const theme = useTheme();
  const { colors, spacing, radius, typography: { preset } } = theme;
  const router = useRouter();
  const { t } = useTranslation();
  const words = useDateWords();
  const crewEnabled = useFlag("mode-crew");
  const exploreEnabled = useFlag("mode-explore");
  const { crewCode } = useLocalSearchParams<{ crewCode?: string | string[] }>();
  const inviteCode = normalizeCrewInviteCode(crewCode);
  const persistedRef = useCrewStore((s) => s.persistedRef);
  const me = useSpawterStore((s) => s.spawter?.id ?? null);
  const feed = useCommunityFeed();
  const items = useMemo(() => orderFil(feed.items, feed.filter), [feed.items, feed.filter]);
  const useful = useUseful(items.filter((i) => i.kind === "review").map((i) => i.id));
  const { isSaved, save } = useSaveGesture();
  const [fade] = useState(() => new Animated.Value(1));
  const reduced = useReducedMotion();
  const hasResults = items.length > 0;

  useEffect(() => {
    track({ name: "feed_viewed", properties: { surface: "meute" } });
  }, []);
  useEffect(() => {
    void useCrewStore.getState().hydrateFromStorage?.();
  }, []);
  // Un seul fondu pour les cartes visibles. Une page ajoutée au défilement ne le relance pas.
  useLayoutEffect(() => {
    if (reduced || !hasResults) { fade.setValue(1); return; }
    fade.setValue(0.65);
    const transition = Animated.timing(fade, {
      toValue: 1, duration: motion.fade, easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web", isInteraction: false,
    });
    transition.start();
    return () => transition.stop();
  }, [feed.filter, hasResults, fade, reduced]);

  const showCrew = crewEnabled && Boolean(inviteCode || persistedRef);
  const empty = !feed.loading && !feed.failed && items.length === 0;

  const header = (
    <View style={{ gap: spacing.base, marginBottom: spacing.md }}>
      <View style={{ gap: spacing.xs }}>
        <Text accessibilityRole="header" style={{ ...preset.h1, color: colors.text.primary }}>{t("betaSocial.fil.title")}</Text>
        <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("betaSocial.fil.subtitle")}</Text>
      </View>
      <View accessibilityRole="menu" style={{ flexDirection: "row", gap: spacing.sm }}>
        {crewEnabled ? <BandeTile testID="bande-tile-decider" icon={{ ico: "users" }} label={t("betaSocial.tiles.decider")}
          accessibilityLabel={t("betaSocial.tiles.decider_aria")} onPress={() => router.push("/bande/decider")} /> : null}
        {exploreEnabled ? <BandeTile testID="bande-tile-chat" icon={{ bande: "book" }} label={t("betaSocial.tiles.chat")}
          onPress={() => router.push("/bande/choix-du-chat")} /> : null}
        <BandeTile testID="bande-tile-commune" icon={{ ico: "pin" }} label={t("betaSocial.tiles.commune")}
          accessibilityLabel={t("betaSocial.tiles.commune_aria")} onPress={() => router.push("/bande/commune")} />
        <BandeTile testID="bande-tile-inviter" icon={{ ico: "send" }} label={t("betaSocial.tiles.inviter")} invite
          accessibilityLabel={t("betaSocial.tiles.inviter_aria")} onPress={() => router.push("/bande/inviter")} />
      </View>
      {showCrew ? <CrewBlock joinOnly /> : null}
      <View accessibilityRole="radiogroup" testID="community-filters" style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        {FILTERS.map((value) => {
          const on = feed.filter === value;
          return (
            <MotionPressable
              key={value}
              testID={`community-filter-${value}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => feed.selectFilter(value)}
              style={({ pressed }) => ({
                minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingHorizontal: spacing.base,
                borderRadius: radius.full, borderWidth: on ? 2 : 1,
                borderColor: on ? colors.brand.primary : colors.border.strong,
                backgroundColor: on ? colors.surface.inverse : colors.surface.raised,
                opacity: pressed ? 0.88 : 1,
              })}
            >
              {on ? <MotionView preset="pop"><Ico name="check" size={16} color={colors.text.inverse} /></MotionView> : null}
              <Text style={{ ...preset.body, fontFamily: "Gotham-Medium", color: on ? colors.text.inverse : colors.text.primary }}>{t(`meute.filter_${value}`)}</Text>
            </MotionPressable>
          );
        })}
      </View>
      <DataLoadNotice loading={feed.loading} failed={feed.failed} onRetry={feed.refresh} />
    </View>
  );

  const fin = (
    <View testID="bande-fin" style={{ alignItems: "center", gap: spacing.md, marginTop: spacing.lg, marginBottom: spacing.lg }}>
      <CatMark pose="dodo" size={72} />
      <Text accessibilityRole="header" style={{ ...preset.h2, color: colors.brand.deep, textAlign: "center" }}>{t("betaSocial.fil.end")}</Text>
      <View style={{ flexDirection: "row", gap: spacing.sm, alignSelf: "stretch" }}>
        <BandeTile testID="bande-fin-inviter" icon={{ ico: "send" }} label={t("betaSocial.tiles.inviter")} invite
          accessibilityLabel={t("betaSocial.tiles.inviter_aria")} onPress={() => router.push("/bande/inviter")} />
        <BandeTile testID="bande-fin-spawter" icon={{ ico: "paw" }} label={t("betaSocial.tiles.spawter")} invite
          accessibilityLabel={t("betaSocial.tiles.spawter_aria")} onPress={() => router.push("/(tabs)/spawter")} />
      </View>
    </View>
  );

  const footer = feed.hasMore ? (
    <View>
      {feed.moreFailed ? <DataLoadNotice failed loading={false} onRetry={feed.loadMore} /> : null}
      <MotionPressable
        accessibilityRole="button"
        testID="community-load-more"
        disabled={feed.loading || feed.more}
        accessibilityState={{ disabled: feed.loading || feed.more }}
        onPress={feed.loadMore}
        style={{ minHeight: 48, justifyContent: "center", alignItems: "center", padding: spacing.sm }}
      >
        <Text style={{ ...preset.body, color: colors.text.primary }}>{t(feed.more ? "meute.loading_more" : "meute.load_more")}</Text>
      </MotionPressable>
    </View>
  ) : items.length > 0 ? fin : null;

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.surface.base }}>
      <DataSourceBanner />
      <FlatList
          testID="community-feed"
          data={items}
          keyExtractor={(item) => `${item.kind}-${item.id}`}
          contentContainerStyle={{ padding: spacing.base }}
          refreshControl={<RefreshControl refreshing={feed.loading && items.length > 0} onRefresh={feed.refresh} />}
          ListHeaderComponent={header}
          ListEmptyComponent={empty ? (
            <EmptyState icon="compass" title={t("empty_state.meute_title")} body={t("meute.empty_body")}
              cta={{ label: t("meute.contribute"), onPress: () => router.push("/(tabs)/spawter") }} />
          ) : null}
          ListFooterComponent={footer}
          renderItem={({ item }) => (
            <Animated.View style={{ opacity: reduced ? 1 : fade }}>
            <BandeFilCard
              item={item}
              words={words}
              own={Boolean(me && item.spawter_id === me)}
              saved={isSaved(item.place_id)}
              onSave={() => save(item.place_id)}
              useful={{
                available: useful.available,
                on: useful.isOn(item.id),
                onToggle: () => useful.toggle(item.id, item.spawter_display_name),
              }}
            />
            </Animated.View>
          )}
        />
    </SafeAreaView>
  );
}
