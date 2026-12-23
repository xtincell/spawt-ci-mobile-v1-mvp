// Morceaux communs des écrans de progression (bêta 2, `beta-progression`), repris de la maquette
// `ecrans-palais.js` avec les tokens de l'app : la question en petit et la réponse en gros, la
// tuile picto (icône de 24, un ou deux mots ; pointillé quand elle invite), la barre, la vignette.
// Cibles de 44 au moins, coins de 16 pour les blocs et 8 pour les photos, rien sur une photo.

import { ProgressFill } from "./ProgressFill";
import { MotionPressable } from "../../motion";
import type { ReactNode } from "react";
import { Image, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import Svg, { Path, Rect } from "react-native-svg";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico, type IconName } from "../primitives/Ico";
import { Masthead } from "../Masthead";
import { getActiveCity } from "../../lib/city";

/** Le picto « calendrier » de la maquette (A_AJOUTER), même grille de 24, trait de 1,6. */
export function IcoCalendrier({ size = 24, color }: { size?: number; color: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24">
    <Rect x={4} y={5.5} width={16} height={14.5} rx={2} stroke={color} strokeWidth={1.6} fill="none" />
    <Path d="M4 10 H20 M8.5 3.5 V7.5 M15.5 3.5 V7.5" stroke={color} strokeWidth={1.6} strokeLinecap="round" fill="none" />
  </Svg>;
}

export type ProgressIcon = IconName | "calendrier";

export function PIcon({ name, size = 24, color, filled }: { name: ProgressIcon; size?: number; color: string; filled?: boolean }) {
  return name === "calendrier" ? <IcoCalendrier size={size} color={color} /> : <Ico name={name} size={size} color={color} filled={filled ?? false} />;
}

/** L'écran : bandeau de l'app, retour rond de 48, titre, chapeau. */
export function ProgressionScreen({ title, lead, children, testID }: { title: string; lead?: string | null; children: ReactNode; testID: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const back = () => { if (router.canGoBack()) router.back(); else router.replace("/(tabs)/profile" as never); };
  return <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.surface.inverse }}>
    <Masthead city={getActiveCity().name} />
    <ScrollView testID={testID} style={{ backgroundColor: colors.surface.base }}
      contentContainerStyle={{ padding: spacing.base, paddingBottom: spacing.xl, gap: spacing.lg }}>
      <View style={{ gap: spacing.md }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
          <MotionPressable testID={`${testID}-back`} accessibilityRole="button" accessibilityLabel={t("betaProgression.back")} onPress={back}
            style={({ pressed }) => ({ width: 48, height: 48, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border.subtle,
              alignItems: "center", justifyContent: "center", backgroundColor: pressed ? colors.surface.subtle : colors.surface.raised,
              opacity: pressed ? 0.88 : 1 })}>
            <Ico name="arrow-left" size={24} color={colors.text.primary} />
          </MotionPressable>
          <Text accessibilityRole="header" style={{ ...preset.h1, flex: 1, color: colors.brand.deep }}>{title}</Text>
        </View>
        {lead ? <Text style={{ ...preset.body, fontSize: 16, lineHeight: 20, color: colors.text.secondary }}>{lead}</Text> : null}
      </View>
      {children}
    </ScrollView>
  </SafeAreaView>;
}

/** La question en petit au-dessus, la réponse en gros dessous (grammaire, §2). */
export function QR({ q, a, inverse = false, big = false }: { q: string; a: string; inverse?: boolean; big?: boolean }) {
  const { colors, typography: { preset } } = useTheme();
  return <View style={{ flexShrink: 1, gap: 2 }}>
    <Text style={{ ...preset.body, color: inverse ? colors.text.inverseSecondary : colors.text.secondary }}>{q}</Text>
    <Text style={big ? { ...preset.h1, color: inverse ? colors.text.inverse : colors.brand.deep }
      : { ...preset.body, fontSize: 16, lineHeight: 20, fontFamily: "Gotham-Bold", color: inverse ? colors.text.inverse : colors.brand.deep }}>{a}</Text>
  </View>;
}

/** Titre de bloc ; touchable quand il mène au détail (le chevron le dit). */
export function BlockTitle({ title, meta, onPress, testID }: { title: string; meta?: string | null; onPress?: () => void; testID?: string }) {
  const { colors, spacing, typography: { preset } } = useTheme();
  const body = <>
    <Text accessibilityRole="header" style={{ ...preset.h2, flex: 1, color: colors.brand.deep }}>{title}</Text>
    {meta ? <Text style={{ ...preset.body, color: colors.text.secondary }}>{meta}</Text> : null}
    {onPress ? <Ico name="chevron-right" size={20} color={colors.brand.deep} /> : null}
  </>;
  const style = { flexDirection: "row" as const, alignItems: "center" as const, gap: spacing.sm, minHeight: 44 };
  return onPress ? <MotionPressable scaleTo={0.988} testID={testID} accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={style}>{body}</MotionPressable>
    : <View testID={testID} style={style}>{body}</View>;
}

/** Tuile picto : icône de 24, un ou deux mots, la valeur dessous. Pointillé quand elle invite. */
export function Tile({ icon, label, value, invite = false, color, onPress, testID, accessibilityLabel, filled }: {
  icon: ProgressIcon | ReactNode; label: string; value?: string | null; invite?: boolean; color?: string; onPress?: () => void;
  testID?: string; accessibilityLabel?: string; filled?: boolean;
}) {
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const tint = color ?? colors.brand.deep;
  const inner = <>
    {typeof icon === "string" ? <PIcon name={icon as ProgressIcon} size={24} color={tint} filled={filled ?? false} /> : icon}
    <Text numberOfLines={2} style={{ ...preset.small, fontFamily: "Gotham-Bold", textAlign: "center", color: colors.text.primary }}>{label}</Text>
    {value ? <Text numberOfLines={2} style={{ ...preset.body, fontFamily: "Gotham-Bold", textAlign: "center", color: colors.brand.deep }}>{value}</Text> : null}
  </>;
  const style = (pressed = false) => ({ flex: 1, minHeight: 88, alignItems: "center" as const, justifyContent: "center" as const, gap: spacing.xs,
    padding: spacing.md, borderRadius: radius.lg, borderWidth: invite ? 1.5 : 1, borderStyle: invite ? "dashed" as const : "solid" as const,
    borderColor: invite ? colors.brand.deep : colors.border.subtle, backgroundColor: invite ? colors.surface.raised : colors.surface.subtle,
    opacity: pressed ? 0.94 : 1 });
  return onPress ? <MotionPressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? [label, value].filter(Boolean).join(", ")}
    onPress={onPress} style={({ pressed }) => style(pressed)}>{inner}</MotionPressable>
    : <View testID={testID} accessible accessibilityLabel={accessibilityLabel ?? [label, value].filter(Boolean).join(", ")} style={style()}>{inner}</View>;
}

export function TileRow({ children }: { children: ReactNode }) {
  const { spacing } = useTheme();
  return <View style={{ flexDirection: "row", gap: spacing.sm }}>{children}</View>;
}

/** Une barre fine : où tu en es. */
export function Bar({ current, total, label }: { current: number; total: number; label: string }) {
  const { colors, radius } = useTheme();
  const pct = total > 0 ? Math.max(4, Math.min(100, Math.round((current / total) * 100))) : 4;
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: total, now: current }}
    style={{ height: 8, borderRadius: radius.full, backgroundColor: colors.surface.subtle, overflow: "hidden" }}>
    <ProgressFill ratio={pct / 100} color={colors.brand.deep} />
  </View>;
}

/** Vignette de lieu : la photo, ou la surface crème et l'appareil photo. */
export function Vignette({ uri, size = 48 }: { uri: string | null | undefined; size?: number }) {
  const { colors, radius } = useTheme();
  if (uri) return <Image source={{ uri }} accessible={false} style={{ width: size, height: size, borderRadius: radius.md, backgroundColor: colors.surface.subtle }} />;
  return <View style={{ width: size, height: size, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface.subtle }}>
    <Ico name="camera" size={20} color={colors.text.secondary} />
  </View>;
}

/** Les cœurs d'un stade : un cœur rouge par coup de cœur du mois. */
export function Hearts({ count, suffix, label }: { count: number; suffix?: string; label: string }) {
  const { colors, spacing, typography: { preset } } = useTheme();
  return <View accessible accessibilityLabel={label} style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
    {Array.from({ length: count }, (_, i) => <Ico key={i} name="heart" size={16} filled color={colors.state.danger} />)}
    {suffix ? <Text style={{ ...preset.small, color: colors.text.secondary }}>{suffix}</Text> : null}
  </View>;
}

/** Un manque est une invitation : contour pointillé vert, picto, quelques mots. */
export function Invite({ text, icon = "paw", onPress, testID }: { text: string; icon?: IconName; onPress?: () => void; testID?: string }) {
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const inner = <>
    <Ico name={icon} size={20} color={colors.brand.deep} />
    <Text style={{ ...preset.body, flex: 1, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{text}</Text>
    {onPress ? <Ico name="chevron-right" size={20} color={colors.brand.deep} /> : null}
  </>;
  const style = { flexDirection: "row" as const, alignItems: "center" as const, gap: spacing.sm, minHeight: 56, padding: spacing.md,
    borderRadius: radius.lg, borderWidth: 1.5, borderStyle: "dashed" as const, borderColor: colors.brand.deep };
  return onPress ? <MotionPressable testID={testID} accessibilityRole="button" accessibilityLabel={text} onPress={onPress} style={style}>{inner}</MotionPressable>
    : <View testID={testID} style={style}>{inner}</View>;
}

/** Une ligne de lieu touchable en entier : vignette de 48, textes, chevron. */
export function PlaceLine({ uri, title, lines, onPress, testID, leading }: {
  uri: string | null | undefined; title: string; lines: (string | ReactNode)[]; onPress?: () => void; testID?: string; leading?: ReactNode;
}) {
  const { colors, spacing, typography: { preset } } = useTheme();
  const inner = <>
    {leading}
    <Vignette uri={uri} size={48} />
    <View style={{ flex: 1, gap: 2 }}>
      <Text numberOfLines={1} style={{ ...preset.body, fontSize: 16, lineHeight: 20, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{title}</Text>
      {lines.map((l, i) => typeof l === "string" ? <Text key={i} numberOfLines={1} style={{ ...preset.body, color: colors.text.secondary }}>{l}</Text> : <View key={i}>{l}</View>)}
    </View>
    {onPress ? <Ico name="chevron-right" size={20} color={colors.brand.deep} /> : null}
  </>;
  const style = (pressed: boolean) => ({ flexDirection: "row" as const, alignItems: "center" as const, gap: spacing.md, minHeight: 64,
    paddingVertical: spacing.sm, backgroundColor: pressed ? colors.surface.subtle : "transparent" });
  return onPress ? <MotionPressable testID={testID} accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => style(pressed)}>{inner}</MotionPressable>
    : <View testID={testID} style={style(false)}>{inner}</View>;
}
