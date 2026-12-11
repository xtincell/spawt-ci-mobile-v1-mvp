// Les morceaux communs aux écrans de la Bande (bêta 2, drapeau `beta-social`), repris de la maquette
// validée (ecrans-bande.js / .css) avec les mesures de l'app : pas 4/8/12/16/24, coins 16 (cartes),
// 8 (photos, tuiles), plein (boutons) ; Klinsman pour nommer (16 au moins), Gotham pour dire (12 au
// moins). Pression : voile de 6 % sur une surface touchable, 0,98 sur un bouton, 0,92 sur un bouton rond.

import type { ReactNode } from "react";
import { Image, Pressable, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico, type IconName } from "../primitives/Ico";
import { BandeIco, type BandeIconName } from "./BandeIco";
import type { DateWords } from "../../lib/bande-social";

export type AnyIcon = { ico: IconName } | { bande: BandeIconName };

export function AnyIco({ icon, size, color, filled }: { icon: AnyIcon; size: number; color: string; filled?: boolean }) {
  return "ico" in icon
    ? <Ico name={icon.ico} size={size} color={color} filled={filled ?? false} />
    : <BandeIco name={icon.bande} size={size} color={color} filled={filled ?? false} />;
}

/** Le voile de pression d'une surface touchable (6 %), posé par-dessus, sans échelle. */
export function PressVeil({ pressed, radius = 0 }: { pressed: boolean; radius?: number }) {
  const { colors } = useTheme();
  if (!pressed) return null;
  return <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: radius, backgroundColor: colors.text.primary, opacity: 0.06 }} />;
}

/** Retour (bouton rond de 48) et titre de l'écran. */
export function BandeTop({ title, testID }: { title: string; testID?: string }) {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  return (
    <View testID={testID} style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.base, paddingTop: spacing.sm }}>
      <Pressable
        testID="bande-back"
        accessibilityRole="button"
        accessibilityLabel={t("common.back")}
        onPress={() => (router.canGoBack?.() === false ? router.replace("/(tabs)/meute") : router.back())}
        style={({ pressed }) => ({
          width: 48, height: 48, borderRadius: radius.full, alignItems: "center", justifyContent: "center",
          borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.raised,
          transform: [{ scale: pressed ? 0.92 : 1 }],
        })}
      >
        <Ico name="arrow-left" size={24} color={colors.text.primary} />
      </Pressable>
      <Text accessibilityRole="header" style={{ ...preset.h1, flex: 1, color: colors.text.primary }}>{title}</Text>
    </View>
  );
}

/** Tuile : un picto de 24, un ou deux mots en 12 ; pointillé vert quand c'est une invitation. */
export function BandeTile({ icon, label, onPress, invite = false, accessibilityLabel, testID, style }: {
  icon: AnyIcon; label: string; onPress: () => void; invite?: boolean; accessibilityLabel?: string; testID?: string; style?: StyleProp<ViewStyle>;
}) {
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      style={({ pressed }) => [{
        flex: 1, minHeight: 72, paddingVertical: spacing.sm, paddingHorizontal: spacing.xs, borderRadius: radius.md,
        alignItems: "center", justifyContent: "center", gap: spacing.xs,
        borderWidth: 1, borderStyle: invite ? "dashed" : "solid",
        borderColor: invite ? colors.brand.deep : colors.border.hairline,
        backgroundColor: invite ? colors.surface.raised : colors.surface.paper,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      }, style]}
    >
      <AnyIco icon={icon} size={24} color={colors.brand.deep} />
      <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", textAlign: "center", color: colors.brand.deep }}>{label}</Text>
    </Pressable>
  );
}

/** Un fait en picto, non touchable : picto de 16 et deux mots. */
export function BandePicto({ icon, label, testID }: { icon: AnyIcon; label: string; testID?: string }) {
  const { colors, spacing, typography: { preset } } = useTheme();
  return (
    <View testID={testID} style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
      <AnyIco icon={icon} size={16} color={colors.brand.deep} />
      <Text style={{ ...preset.small, fontFamily: "Gotham-Medium", color: colors.text.primary }}>{label}</Text>
    </View>
  );
}

/** La seule forme de sélection : fond noir, liseré or, la coche blanche. */
export function BandeCheck({ on }: { on: boolean }) {
  const { colors, radius } = useTheme();
  return (
    <View
      accessible={false}
      style={{
        width: 24, height: 24, borderRadius: radius.full, borderWidth: 2, alignItems: "center", justifyContent: "center",
        borderColor: on ? colors.brand.primary : colors.text.secondary,
        backgroundColor: on ? colors.surface.inverse : colors.surface.raised,
      }}
    >
      {on ? <Ico name="check" size={16} color={colors.text.inverse} /> : null}
    </View>
  );
}

/** « ★ 3,7 » : l'étoile et le chiffre en or profond, Gotham gras (la virgule de Klinsman se lit mal). */
export function BandeNote({ value, big = false, label }: { value: string; big?: boolean; label: string }) {
  const { colors, spacing, typography } = useTheme();
  return (
    <View accessible accessibilityLabel={label} style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
      <Ico name="star" size={big ? 20 : 16} color={colors.text.score} filled />
      <Text style={{ fontFamily: "Gotham-Bold", fontSize: big ? typography.size.xl - 2 : typography.size.base, lineHeight: big ? 25 : 20, color: colors.text.primary }}>{value}</Text>
    </View>
  );
}

/** Vignette d'un lieu (coins de 8) ; sans photo, la surface crème et l'appareil photo. */
export function PlaceThumb({ uri, size = 48 }: { uri: string | null | undefined; size?: number }) {
  const { colors, radius } = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: radius.md, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: colors.surface.subtle }}>
      {uri ? <Image accessible={false} source={{ uri }} resizeMode="cover" style={{ width: size, height: size }} /> : <Ico name="camera" size={20} color={colors.text.secondary} />}
    </View>
  );
}

/** Titre de section en vert (Klinsman 20). */
export function BandeH2({ children }: { children: ReactNode }) {
  const { colors, spacing, typography: { preset } } = useTheme();
  return <Text accessibilityRole="header" style={{ ...preset.h2, color: colors.brand.deep, marginTop: spacing.lg, marginBottom: spacing.sm, marginHorizontal: spacing.base }}>{children}</Text>;
}

/** Les mots des dates, lus dans fr.json. */
export function useDateWords(): DateWords {
  const { t } = useTranslation();
  return {
    first: t("betaSocial.date_first"),
    months: Array.from({ length: 12 }, (_, i) => t(`betaSocial.month_short.${i}`)),
  };
}
