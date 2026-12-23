// WrappedBanner — l'annonce du SPAWT Wrapped, en noir et or comme sa carte de partage.
// Rendue UNIQUEMENT si flag `wrapped` actif ET saison Wrapped (1er décembre → 15 janvier,
// lib/wrapped.ts) — hors fenêtre, rien ne change (non-régression stricte).
//
// Refaite le 07/12/2026 sur le relevé d'Alexandre : « le wrapped n'a pas un design engageant
// et on ne peut pas le fermer, on ne peut pas le retrouver dans la page personnalisée ».
//   - Elle montre l'année de la personne (ses spawts vérifiés, ses adresses) au lieu d'une phrase.
//   - Sur l'accueil, elle se ferme ; le choix tient jusqu'à l'an prochain.
//   - Le Palais la garde toute la saison (variante sans bouton de fermeture).
//   - Sur l'accueil, elle vient APRÈS les suggestions du jour : au-dessus, elle obligeait la carte
//     du jour à rétrécir pour tenir à l'écran (photo au plancher, carte coupée par la barre).

import { MotionPressable } from "../../motion";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../theme/ThemeProvider";
import { gradient } from "../../theme/tokens";
import { Ico } from "../primitives/Ico";
import { CatMark } from "../brand/CatMark";
import { wrappedHiddenKey } from "../../lib/wrapped";

const MOKA = 112;

interface Props {
  year: number;
  /** Spawts vérifiés de l'année et adresses distinctes (lib/wrapped `wrappedTeaser`). */
  tables: number;
  places: number;
  onPress: () => void;
  /** Accueil seulement : masque le bandeau jusqu'à l'an prochain. Le Palais n'en a pas. */
  onClose?: () => void;
  /** Dans une page déjà bordée de marges (Palais) : pas de marge latérale propre. */
  flush?: boolean;
  testID?: string;
}

export function WrappedBanner({ year, tables, places, onPress, onClose, flush = false, testID = "wrapped-banner" }: Props) {
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const told = tables > 0;
  const title = told ? t("wrapped.banner_title") : t("wrapped.banner_empty_title");

  return (
    <MotionPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={told
        ? `${t("wrapped.banner_kicker", { year })}. ${t("wrapped.banner_tables", { count: tables })}, ${t("wrapped.banner_places", { count: places })}. ${title}. ${t("wrapped.banner_cta")}`
        : `${t("wrapped.banner_kicker", { year })}. ${title}. ${t("wrapped.banner_empty_body", { year })}`}
      testID={testID}
      style={({ pressed }) => ({
        marginHorizontal: flush ? 0 : spacing.base,
        borderRadius: radius.lg,
        overflow: "hidden",
        backgroundColor: colors.surface.inverse,
        opacity: pressed ? 0.9 : 1,
      })}
    >
      <LinearGradient colors={gradient.night} style={StyleSheet.absoluteFill} />
      <CatMark pose="celebration" size={MOKA} style={{ position: "absolute", right: spacing.xs, bottom: -spacing.xs }} />

      <View style={{ padding: spacing.base, paddingRight: onClose ? 52 : spacing.base, gap: spacing.sm }}>
        <Text style={{ ...preset.overline, fontSize: 11, letterSpacing: 1.2, color: colors.brand.honey }}>
          {t("wrapped.banner_kicker", { year }).toUpperCase()}
        </Text>
        {told ? (
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: spacing.sm, paddingRight: MOKA - 24 }}>
            <Text style={{ fontFamily: "KlinsmanTypefaceBold", fontSize: 60, lineHeight: 64, color: colors.brand.honey }}>
              {tables}
            </Text>
            <View style={{ flexShrink: 1, paddingBottom: spacing.sm }}>
              <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", lineHeight: 18, color: colors.text.inverse }}>
                {t("wrapped.banner_tables", { count: tables })}
              </Text>
              <Text style={{ ...preset.small, fontSize: 13, lineHeight: 17, color: colors.text.inverseSecondary }}>
                {t("wrapped.banner_places", { count: places })}
              </Text>
            </View>
          </View>
        ) : null}
        <Text style={{ ...preset.h1, fontSize: 24, lineHeight: 28, letterSpacing: -0.4, color: colors.text.inverse, paddingRight: MOKA - 32 }}>
          {title}
          <Text accessible={false} style={{ color: colors.brand.honey }}>.</Text>
        </Text>
        {told ? null : (
          <Text style={{ ...preset.small, fontSize: 13, lineHeight: 18, color: colors.text.inverseSecondary, paddingRight: MOKA - 32 }}>
            {t("wrapped.banner_empty_body", { year })}
          </Text>
        )}
        <View style={{
          flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: spacing.xs,
          minHeight: 44, marginTop: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radius.full,
          backgroundColor: colors.brand.honey,
        }}>
          <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", lineHeight: 18, color: colors.text.onBrand }}>
            {t("wrapped.banner_cta")}
          </Text>
          <Ico name="arrow-right" size={16} color={colors.text.onBrand} />
        </View>
      </View>

      {onClose ? (
        <MotionPressable
          testID={`${testID}-close`}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t("wrapped.banner_close")}
          hitSlop={4}
          style={({ pressed }) => ({
            position: "absolute", top: spacing.xs, right: spacing.xs, width: 44, height: 44,
            alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1,
          })}
        >
          <View style={{ width: 32, height: 32, borderRadius: radius.full, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.14)" }}>
            <Ico name="close" size={16} color={colors.text.inverse} />
          </View>
        </MotionPressable>
      ) : null}
    </MotionPressable>
  );
}

/**
 * Le bandeau de l'accueil est-il masqué cette année ? `null` tant que la réponse n'est pas lue :
 * rien ne s'affiche avant, pour ne pas le faire apparaître puis disparaître.
 */
export function useWrappedHidden(year: number): [boolean | null, () => void] {
  const [hidden, setHidden] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(wrappedHiddenKey(year))
      .then(value => { if (active) setHidden(value === "1"); })
      .catch(() => { if (active) setHidden(false); });
    return () => { active = false; };
  }, [year]);
  const hide = () => {
    setHidden(true);
    void AsyncStorage.setItem(wrappedHiddenKey(year), "1").catch(() => {});
  };
  return [hidden, hide];
}
