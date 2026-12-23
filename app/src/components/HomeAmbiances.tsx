import { editorialColors } from "../theme/tokens";
// Bêta 1 (drapeau `beta-ambiances`) : la rangée de puces de l'accueil et son état zéro.
//
// Maquette validée : captures accueil-393 et accueil-ouvert-393 ; état zéro dans l'esprit de
// carte-zero-393 (le Chat dit pourquoi, des sorties en tuiles, aucun rouge).
// - Puce au repos : contour, texte noir ; « Ouvert maintenant » porte son point vert.
// - Puce allumée : fond noir, liseré or, coche (la seule forme de sélection, grammaire §3).
// - Mouvement (grammaire §3 bis) : la puce s'allume en fondu (geste, 160 ms) et la coche entre en
//   glissant de 4 px ; la liste se recalcule en fondu (transition, 220 ms), sans glisser.
//   Mouvement réduit : fondus courts (120 ms), rien ne glisse ni ne rétrécit.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Svg, { Path } from "react-native-svg";
import { miniShadow } from "../theme/cardShadow";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { useReducedMotion } from "../motion";
import { CatMark } from "./brand/CatMark";
import { Ico } from "./primitives/Ico";
import {
  OPEN_NOW,
  joinList,
  zeroTiles,
  type HomeChip,
  type ZeroAnalysis,
} from "../lib/ambiance-filters";

/** Les durées de la grammaire (§3 bis). Elles n'existent pas encore dans tokens.ts. */
const MOTION = { appui: 120, geste: 160, transition: 220 } as const;
const EASE = Easing.bezier(0.4, 0.2, 0.2, 1);

/** Libellé d'une puce : « Ouvert maintenant », ou le libellé commun de l'ambiance. */
export function useChipLabel(): (chip: HomeChip, short?: boolean) => string {
  const { t } = useTranslation();
  return (chip, short = false) =>
    chip === OPEN_NOW ? t(short ? "betaAmbiances.open_short" : "betaAmbiances.open_now") : t(`ambiances.${chip}`);
}

function AmbianceChip({ chip, label, selected, onPress }: {
  chip: HomeChip;
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  const [on] = useState(() => new Animated.Value(selected ? 1 : 0));
  const narrow=useWindowDimensions().width<360;
  const lastSelected = useRef(selected);
  useEffect(() => {
    const target = selected ? 1 : 0;
    if (lastSelected.current === selected) { on.setValue(target); return; }
    lastSelected.current = selected;
    const transition = Animated.timing(on, {
      toValue: target,
      duration: reduce ? MOTION.appui : MOTION.geste,
      easing: EASE,
      useNativeDriver: Platform.OS !== "web",
      isInteraction: false,
    });
    transition.start();
    return () => transition.stop();
  }, [selected, reduce, on]);
  const rest = on.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const shift = reduce ? 0 : on.interpolate({ inputRange: [0, 1], outputRange: [-4, 0] });
  const layer = { ...StyleSheet.absoluteFillObject, borderRadius: radius.full };
  return (
    <Pressable
      testID={`home-chip-${chip}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={t("betaAmbiances.chip_hint")}
      accessibilityState={{ selected }}
      style={({ pressed }) => ({minHeight:44,justifyContent:"center",opacity:pressed?.78:1})}
    >
      <View
        style={{
          ...miniShadow,
          minHeight: 37,
          backgroundColor:editorialColors.white,
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          paddingHorizontal: narrow?10:14,
          borderRadius: radius.full,
        }}
      >
        <Animated.View pointerEvents="none" style={[layer, { borderWidth: 1, borderColor:editorialColors.chipLine, opacity: rest }]} />
        <Animated.View
          pointerEvents="none"
          testID={selected ? `home-chip-${chip}-selected` : undefined}
          style={[layer, {backgroundColor:editorialColors.forest,opacity:on}]}
        />
        {selected ? (
          <Animated.View testID={`home-chip-${chip}-check`} style={{ opacity: on, transform: [{ translateX: shift }] }}>
            <Ico name="check" size={15} color={editorialColors.sun} />
          </Animated.View>
        ) : chip === OPEN_NOW ? (
          <View
            testID="home-chip-open-dot"
            style={{width:11,height:11,borderRadius:radius.full,borderWidth:2,borderColor:editorialColors.mint,backgroundColor:editorialColors.open}}
          />
        ) : chip==="ferme-tard" ? <Svg width={15} height={15} viewBox="0 0 20 20" accessible={false}>
          <Path d="M9 2A8 8 0 1 0 18 12A7.1 7.1 0 0 1 9 2Z" fill={editorialColors.chipText}/>
          <Path d="M14 1L15 4L18 5L15 6L14 9L13 6L10 5L13 4Z" fill={editorialColors.moon}/>
        </Svg> : null}
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={1.3}
          style={{...preset.body,fontFamily:"Gotham-Medium",letterSpacing:-.3,fontSize:narrow?12:13,lineHeight:18,color:selected?colors.text.inverse:editorialColors.coverTitle}}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

/** La rangée de puces, au-dessus des suggestions du jour. Elle défile ; la suivante dépasse. */
export function AmbianceChipRow({ chips, active, onToggle }: {
  chips: readonly HomeChip[];
  active: readonly HomeChip[];
  onToggle: (chip: HomeChip) => void;
}) {
  const { colors, spacing } = useTheme();
  const { t } = useTranslation();
  const label = useChipLabel();
  return (
    <ScrollView
      testID="home-ambiance-chips"
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={t("betaAmbiances.row_label")}
      style={{ flexGrow: 0, backgroundColor:editorialColors.paper }}
      contentContainerStyle={{
        gap: spacing.sm,
        paddingHorizontal: spacing.base,
        paddingTop: 2,
        paddingBottom: 2,
      }}
    >
      {chips.map((chip) => (
        <AmbianceChip
          key={chip}
          chip={chip}
          label={label(chip)}
          selected={active.includes(chip)}
          onPress={() => onToggle(chip)}
        />
      ))}
    </ScrollView>
  );
}

/** Quand une combinaison ne donne rien : le Chat dit pourquoi, puis des sorties en tuiles. Aucun rouge. */
export function AmbianceZeroState({ analysis, activeCount, onRemove, onClear }: {
  analysis: ZeroAnalysis;
  activeCount: number;
  onRemove: (chip: HomeChip) => void;
  onClear: () => void;
}) {
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  const label = useChipLabel();
  const list = joinList(
    analysis.wishes.map((chip) => t("betaAmbiances.quoted", { label: label(chip) })),
    t("betaAmbiances.and"),
  );
  const said = t(`betaAmbiances.zero_${analysis.reason}`, { list });
  const tiles = zeroTiles(analysis, activeCount);
  return (
    <View
      testID="home-ambiance-zero"
      style={{
        marginHorizontal: spacing.base,
        marginBottom: spacing.lg,
        padding: spacing.base,
        gap: spacing.md,
        borderRadius: radius.lg,
        backgroundColor: colors.surface.raised,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: radius.full,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.surface.subtle,
          }}
        >
          <CatMark pose="cherche" size={36} testID="home-ambiance-zero-moka" />
        </View>
        <Text
          testID="home-ambiance-zero-said"
          accessibilityLiveRegion="polite"
          style={{ ...preset.body, flex: 1, minWidth: 0, fontStyle: "italic", color: colors.brand.accent }}
        >
          {said}
        </Text>
      </View>
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        {tiles.map((tile) => {
          const all = tile === "all";
          const text = all ? t("betaAmbiances.remove_all") : t("betaAmbiances.remove", { label: label(tile, true) });
          const a11y = all ? t("betaAmbiances.remove_all_a11y") : t("betaAmbiances.remove_a11y", { label: label(tile) });
          return (
            <Pressable
              key={tile}
              testID={`home-ambiance-exit-${tile}`}
              accessibilityRole="button"
              accessibilityLabel={a11y}
              onPress={() => (all ? onClear() : onRemove(tile))}
              style={({ pressed }) => ({
                flex: 1,
                minWidth: 0,
                minHeight: 52,
                alignItems: "center",
                justifyContent: "center",
                gap: spacing.xs,
                paddingVertical: spacing.xs,
                paddingHorizontal: spacing.sm,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: colors.border.hairline,
                backgroundColor: colors.surface.raised,
                opacity: pressed ? 0.78 : 1,
              })}
            >
              <Ico name="close" size={24} color={colors.brand.deep} />
              <Text
                maxFontSizeMultiplier={1.3}
                style={{ ...preset.small, fontFamily: "Gotham-Bold", textAlign: "center", color: colors.brand.deep }}
              >
                {text}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Le contenu qui suit les puces se recalcule en fondu, sans glisser, à chaque changement de `token`. */
export function RecalcFade({ token, children }: { token: string; children: ReactNode }) {
  const reduce = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(1));
  const lastToken = useRef(token);
  useEffect(() => {
    if (token === lastToken.current || reduce) {
      lastToken.current = token;
      opacity.setValue(1);
      return;
    }
    lastToken.current = token;
    // Les changements rapides ne font jamais disparaître les résultats.
    opacity.setValue(0.65);
    const transition = Animated.timing(opacity, {
      toValue: 1, duration: MOTION.transition, easing: EASE,
      useNativeDriver: Platform.OS !== "web", isInteraction: false,
    });
    transition.start();
    return () => transition.stop();
  }, [token, reduce, opacity]);
  return <Animated.View style={{ opacity }}>{children}</Animated.View>;
}
