import { useReducedMotion, MotionPressable } from "../../motion";
import { useRef, useState } from "react";
import { Image, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "../primitives/Ico";
import { SpawterAvatar } from "../SpawterAvatar";
import { BudgetBills } from "../BudgetBills";
import { CarouselNav } from "../CarouselNav";
import { PlaceMacaron } from "../place/PlaceMacaron";
import { OverviewCard, PlaceButton } from "../place/PlaceOverview";
import { ARCHETYPES } from "../../data/archetypes";
import { ARCHETYPE_ASSETS } from "../../data/archetype-assets";
import { getPlaceBudgetTier, budgetLevelName } from "../../lib/format-price";
import { placeDisplayName } from "../../lib/place-name";
import { STADE_DESCRIPTORS, STADES, type Stade } from "../../types/stade";
import type { ArchetypeKey } from "../../lib/archetype-engine";
import type { PlaceWithAdn } from "../../lib/data-source";

/*
 * Le Palais refait au niveau des fiches (validé par Alexandre le 03/12/2026) : une carte verte
 * d'identité avec ses chiffres, l'échelle des stades, l'archétype en tirage photo, les envies en
 * carrousel, le coup de cœur du mois, les titres en autocollants. Les réglages sont dans le bandeau.
 */

const MOKA_CARTE = require("../../../assets/mascots/moka-carte.png");
/** Premier lieu de chaque stade (getStade, PRD §5.2). */
const STADE_START: Record<Stade, number> = { touriste: 0, explorateur: 11, detective: 21, djidji: 31, guide: 51 };

/** La carte verte d'identité : avatar cerclé d'or, nom, stade, et trois chiffres qui mènent à leur liste. */
export function PalaisHero({ name, stade, neighborhood, avatarUrl, onAvatarPress, counts }: {
  name: string; stade: Stade; neighborhood: string | null; avatarUrl: string | null | undefined; onAvatarPress: () => void;
  counts: { key: "spawts" | "envies" | "coeurs"; value: number | null; onPress: () => void }[];
}) {
  const { t } = useTranslation();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  return <View testID="palais-hero" style={{ padding: spacing.base, gap: spacing.base, borderRadius: radius.lg, backgroundColor: colors.brand.deep, overflow: "hidden" }}>
    <Text style={{ ...preset.overline, color: colors.brand.primary }}>{t("palais.eyebrow")}{neighborhood ? " · " + neighborhood : ""}</Text>
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.base }}>
      <MotionPressable accessibilityRole="button" accessibilityLabel={t("profile.avatar_change_title")} onPress={onAvatarPress}
        style={{ width: 88, height: 88, borderRadius: radius.full, padding: 4, backgroundColor: colors.brand.primary }}>
        <SpawterAvatar url={avatarUrl} size={80} />
        <View style={{ position: "absolute", right: -2, bottom: -2, width: 30, height: 30, borderRadius: radius.full, alignItems: "center",
          justifyContent: "center", backgroundColor: colors.surface.raised }}>
          <Ico name="camera" size={16} color={colors.brand.deep} />
        </View>
      </MotionPressable>
      <View style={{ flex: 1, gap: spacing.xs }}>
        <Text accessibilityRole="header" numberOfLines={2} style={{ ...preset.display, fontSize: 32, lineHeight: 34, color: colors.text.inverse }}>{name}</Text>
        <Text style={{ ...preset.overline, alignSelf: "flex-start", paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.full,
          overflow: "hidden", backgroundColor: colors.brand.primary, color: colors.text.onBrand }}>{STADE_DESCRIPTORS[stade].label}</Text>
      </View>
    </View>
    <View style={{ flexDirection: "row", borderRadius: radius.md, backgroundColor: colors.chat.djidji, overflow: "hidden" }}>
      {counts.map((c, i) => <MotionPressable key={c.key} testID={`palais-count-${c.key}`} accessibilityRole="button" onPress={c.onPress}
        accessibilityLabel={`${c.value ?? ""} ${t("palais.kpi_" + c.key)}`}
        style={({ pressed }) => ({ flex: 1, minHeight: 64, alignItems: "center", justifyContent: "center", paddingVertical: spacing.sm,
          borderLeftWidth: i ? 1 : 0, borderLeftColor: colors.brand.deep, opacity: pressed ? 0.8 : 1 })}>
        <Text style={{ ...preset.display, fontSize: 26, lineHeight: 28, color: colors.brand.primary }}>{c.value ?? "–"}</Text>
        <Text style={{ ...preset.small, color: colors.text.inverseSecondary }}>{t("palais.kpi_" + c.key)}</Text>
      </MotionPressable>)}
    </View>
  </View>;
}

/** « Ton stade » : l'échelle des cinq stades, la jauge du stade en cours, ce qu'il reste à faire. */
export function PalaisStade({ stade, uniqueSpots }: { stade: Stade; uniqueSpots: number }) {
  const { t } = useTranslation();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const index = STADES.indexOf(stade);
  const next = STADES[index + 1];
  const start = STADE_START[stade];
  const progress = next ? Math.max(0, Math.min(1, (uniqueSpots - start) / (STADE_START[next] - start))) : 1;
  const remaining = next ? Math.max(1, STADE_START[next] - uniqueSpots) : 0;
  return <OverviewCard testID="palais-stade" title={t("palais.stade_title")}>
    <View accessible accessibilityLabel={STADES.map(s => STADE_DESCRIPTORS[s].label).join(", ")} style={{ gap: spacing.xs }}>
      <View style={{ flexDirection: "row", gap: 4 }}>
        {STADES.map((s, i) => <View key={s} style={{ flex: 1, height: 8, borderRadius: 4, overflow: "hidden", backgroundColor: colors.surface.subtle }}>
          {i < index || (i === index) ? <View style={{ width: i < index ? "100%" : `${Math.max(6, progress * 100)}%`, height: 8, borderRadius: 4, backgroundColor: colors.brand.deep }} /> : null}
        </View>)}
      </View>
      <View style={{ flexDirection: "row", gap: 4 }}>
        {STADES.map((s, i) => <Text key={s} numberOfLines={1} adjustsFontSizeToFit style={{ ...preset.caption, flex: 1, fontSize: 10,
          fontFamily: "Gotham-Bold", color: i === index ? colors.brand.deep : colors.text.tertiary }}>{STADE_DESCRIPTORS[s].label}</Text>)}
      </View>
    </View>
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
      <Text style={{ ...preset.body, flex: 1, color: colors.text.primary }}>
        {next ? t("palais.stade_next", { count: remaining, next: STADE_DESCRIPTORS[next].label }) : t("palais.stade_top")}
      </Text>
      <Image source={MOKA_CARTE} accessible={false} resizeMode="contain" style={{ width: 64, height: 64 }} />
    </View>
  </OverviewCard>;
}

/** L'archétype en tirage photo : bord blanc, ruban, légère inclinaison ; rareté, nom, trait, devise. */
export function PalaisArchetype({ archetypeKey }: { archetypeKey: ArchetypeKey }) {
  const { t } = useTranslation();
  const { colors, radius, spacing, elevation, typography: { preset } } = useTheme();
  const archetype = ARCHETYPES[archetypeKey];
  const [failed, setFailed] = useState(false);
  return <View testID="palais-archetype" style={{ paddingHorizontal: spacing.sm, paddingTop: spacing.base }}>
    <View style={{ padding: spacing.sm, paddingBottom: spacing.base, backgroundColor: colors.surface.raised, transform: [{ rotate: "-1.2deg" }], ...elevation.md }}>
      <View style={{ position: "absolute", top: -12, alignSelf: "center", width: 92, height: 24, backgroundColor: colors.surface.recommendation,
        opacity: 0.9, transform: [{ rotate: "2deg" }], zIndex: 1 }} />
      {failed ? <View style={{ height: 170, backgroundColor: colors.brand.deep }} /> :
        <Image source={ARCHETYPE_ASSETS[archetypeKey]} accessible={false} resizeMode="cover" onError={() => setFailed(true)} style={{ width: "100%", height: 170 }} />}
      <Text style={{ ...preset.overline, position: "absolute", right: spacing.base, top: spacing.base, paddingHorizontal: spacing.sm, paddingVertical: 3,
        borderRadius: radius.full, overflow: "hidden", backgroundColor: colors.surface.inverse, color: colors.brand.primary }}>
        {t(`archetype.rarity.${archetype.rarity}`)} · {archetype.code}
      </Text>
      <View style={{ paddingTop: spacing.md, paddingHorizontal: spacing.xs, gap: 2 }}>
        <Text style={{ ...preset.overline, color: colors.text.score }}>{t("palais.archetype_eyebrow")}</Text>
        <Text accessibilityRole="header" style={{ ...preset.display, fontSize: 24, lineHeight: 28, color: colors.brand.deep }}>{t(archetype.nameKey)}</Text>
        <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color: colors.text.secondary }}>{t(archetype.epithetKey)}</Text>
        <Text style={{ ...preset.small, fontStyle: "italic", marginTop: spacing.xs, color: colors.text.secondary }}>« {t(archetype.mottoKey)} »</Text>
      </View>
    </View>
  </View>;
}

/** « Tes envies » : les lieux enregistrés, en carrousel de cartes à photo, comme l'accueil. */
export function PalaisEnvies({ places, onOpen, onAll }: { places: PlaceWithAdn[]; onOpen: (id: string) => void; onAll: () => void }) {
  const reduced = useReducedMotion();
  const { t } = useTranslation();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(Math.round(width * 0.58), 232);
  const step = cardWidth + spacing.md;
  const rail = useRef<ScrollView>(null);
  const [slide, setSlide] = useState(0);
  const go = (delta: number) => {
    const next = Math.min(places.length - 1, Math.max(0, slide + delta));
    rail.current?.scrollTo({ x: next * step, animated: !reduced });
    setSlide(next);
  };
  return <OverviewCard testID="palais-envies" title={t("palais.envies_title")}
    right={places.length > 1 ? <CarouselNav index={slide} count={places.length} onPrevious={() => go(-1)} onNext={() => go(1)}
      previousLabel={t("home.carousel_previous")} nextLabel={t("home.carousel_next")} /> : undefined}>
    {places.length ? <ScrollView ref={rail} horizontal showsHorizontalScrollIndicator={false} snapToInterval={step} decelerationRate="fast"
      scrollEventThrottle={32} onScroll={e => setSlide(Math.max(0, Math.min(places.length - 1, Math.round(e.nativeEvent.contentOffset.x / step))))}
      style={{ marginRight: -spacing.base }} contentContainerStyle={{ gap: spacing.md, paddingRight: spacing.base }}>
      {places.map(place => {
        const tier = getPlaceBudgetTier(place.price);
        return <MotionPressable key={place.id} accessibilityRole="button" accessibilityLabel={placeDisplayName(place)} onPress={() => onOpen(place.id)}
          style={({ pressed }) => ({ width: cardWidth, borderRadius: radius.lg, overflow: "hidden", borderWidth: 1, borderColor: colors.border.subtle,
            backgroundColor: colors.surface.editorial, opacity: pressed ? 0.9 : 1 })}>
          {place.cover_photo_url ? <Image source={{ uri: place.cover_photo_url }} accessible={false} resizeMode="cover" style={{ width: "100%", height: 120 }} />
            : <View style={{ height: 120, backgroundColor: colors.brand.deep }} />}
          <View style={{ padding: spacing.md, paddingTop: 30, gap: spacing.xs }}>
            <View style={{ position: "absolute", left: spacing.sm, top: -24 }}><PlaceMacaron place={place} size={48} /></View>
            <Text numberOfLines={1} style={{ ...preset.h3, textTransform: "none", letterSpacing: 0, color: colors.text.primary }}>{placeDisplayName(place)}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
              <BudgetBills level={tier} height={16} />
              <Text numberOfLines={1} style={{ ...preset.small, flex: 1, color: colors.text.secondary }}>
                {tier ? budgetLevelName(tier, t) : t("place.budget_soon_amount")}{place.location.neighborhood ? " · " + place.location.neighborhood : ""}
              </Text>
            </View>
          </View>
        </MotionPressable>;
      })}
    </ScrollView> : <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("palais.envies_empty")}</Text>}
    <PlaceButton testID="palais-envies-all" label={t("palais.envies_all")} onPress={onAll} />
  </OverviewCard>;
}

/** « Ton coup de cœur du mois », montré pour de vrai, avec la règle des stades. */
export function PalaisCoeur({ current, onOpen, onAll }: {
  current: { place_id: string; place_name: string } | null; onOpen: (id: string) => void; onAll: () => void;
}) {
  const { t } = useTranslation();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  return <OverviewCard testID="palais-coeur" title={t("palais.coeur_title")}>
    {current ? <MotionPressable accessibilityRole="button" accessibilityLabel={current.place_name} onPress={() => onOpen(current.place_id)}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: spacing.md, opacity: pressed ? 0.8 : 1 })}>
      <View style={{ width: 56, height: 56, borderRadius: radius.full, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface.recommendation }}>
        <Ico name="heart" size={26} filled color={colors.state.danger} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ ...preset.h3, textTransform: "none", letterSpacing: 0, color: colors.text.primary }}>{current.place_name}</Text>
        <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("palais.coeur_rule")}</Text>
      </View>
      <Ico name="chevron-right" size={18} color={colors.brand.deep} />
    </MotionPressable> : <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("palais.coeur_empty")}</Text>}
    <PlaceButton testID="palais-coeur-all" label={t("palais.coeur_all")} onPress={onAll} />
  </OverviewCard>;
}

/** « Tes titres » en autocollants : ceux gagnés en couleur (le porté penché), les suivants en pointillé. */
export function PalaisTitres({ stade, displayedTitleKey, onSetDisplayed }: { stade: Stade; displayedTitleKey: string; onSetDisplayed: (key: string) => void }) {
  const { t } = useTranslation();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const reached = STADES.indexOf(stade);
  return <OverviewCard testID="palais-titres" title={t("palais.titres_title")}
    right={<Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{reached + 1} / {STADES.length}</Text>}>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
      {STADES.map((s, i) => {
        const key = "title." + s;
        const won = i <= reached;
        const worn = won && displayedTitleKey === key;
        return <MotionPressable key={s} accessibilityRole="button" disabled={!won || worn} accessibilityState={{ selected: worn, disabled: !won }}
          accessibilityLabel={t(key, { defaultValue: STADE_DESCRIPTORS[s].label })} onPress={() => onSetDisplayed(key)}
          style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1.5,
            borderStyle: won ? "solid" : "dashed", borderColor: won ? colors.brand.deep : colors.border.strong,
            backgroundColor: worn ? colors.brand.deep : won ? colors.surface.editorial : colors.surface.subtle,
            transform: worn ? [{ rotate: "-2deg" }] : [] }}>
          <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color: worn ? colors.brand.primary : won ? colors.brand.deep : colors.text.tertiary }}>
            {t(key, { defaultValue: STADE_DESCRIPTORS[s].label })}
          </Text>
        </MotionPressable>;
      })}
    </View>
  </OverviewCard>;
}
