// Briques de l'onboarding v2, aux mesures de la grammaire de l'app 63 :
// marges 16, coins 16 (blocs) / pleins (boutons, pastilles), cibles ≥ 44, Klinsman ≥ 16, Gotham ≥ 12,
// une seule sélection (fond noir, liseré or), voix du Chat en vert chat italique, icônes du jeu de l'app.
import { motion, MotionPressable, MotionView } from "../../motion";
import { useAnimatedTarget } from "../../motion/useAnimatedTarget";
import type { ReactNode } from "react";
import { ActivityIndicator, Animated, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { palette } from "../../theme/tokens";
import { Ico, type IconName } from "../primitives/Ico";

/** En-tête : retour, compteur « 2 sur 4 » (ou nom de l'écran parent), barre d'avancée si `avancee` est donnée. */
export function EnteteV2({ compteur, avancee, retour = true }: { compteur: string; avancee?: number; retour?: boolean }) {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const progress = useAnimatedTarget(avancee ?? 0, motion.rise);
  return (
    <View style={{ gap: theme.spacing.sm }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 44 }}>
        {retour ? (
          <MotionPressable accessibilityRole="button" accessibilityLabel={t("onboardingV2.retour")} onPress={() => router.back()} hitSlop={8} style={{ width: 44, height: 44, justifyContent: "center" }}>
            <Ico name="arrow-left" size={24} />
          </MotionPressable>
        ) : <View />}
        <Text style={{ ...theme.typography.preset.small, fontFamily: "Gotham-Medium", color: theme.colors.text.secondary }}>{compteur}</Text>
      </View>
      {avancee === undefined ? null : (
        <View style={{ height: 4, borderRadius: theme.radius.full, backgroundColor: theme.colors.border.hairline, overflow: "hidden" }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(avancee * 100) }}>
          <Animated.View style={{
            height: 4, backgroundColor: theme.colors.brand.accent, borderRadius: theme.radius.full,
            transformOrigin: "left center", transform: [{ scaleX: progress }],
          }} />
        </View>
      )}
    </View>
  );
}

/** Bouton plein (vert de l'action principale), 48 de haut, coins pleins ; grisé tant qu'il n'est pas prêt. */
export function BoutonV2({ label, onPress, disabled, busy, testID, variante = "plein" }: { label: string; onPress: () => void; disabled?: boolean; busy?: boolean; testID?: string; variante?: "plein" | "contour" | "clair" }) {
  const theme = useTheme();
  const off = disabled || busy;
  const fond = variante === "plein" ? (off ? theme.colors.border.hairline : theme.colors.brand.deep) : variante === "clair" ? theme.colors.text.inverse : theme.colors.surface.base;
  const encre = variante === "plein" ? (off ? theme.colors.text.secondary : theme.colors.text.inverse) : theme.colors.text.primary;
  return (
    <MotionPressable
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [{
        minHeight: 48, borderRadius: theme.radius.full, backgroundColor: fond, alignItems: "center", justifyContent: "center",
        flexDirection: "row", gap: theme.spacing.sm, paddingHorizontal: theme.spacing.lg,
        borderWidth: variante === "contour" ? 2 : 0, borderColor: theme.colors.border.strong,
        opacity: pressed && !off ? 0.88 : 1,
      }]}
    >
      {busy ? <ActivityIndicator color={encre} /> : null}
      <Text style={{ fontFamily: "Gotham-Bold", fontSize: 14, lineHeight: 18, color: encre }}>{label}</Text>
    </MotionPressable>
  );
}

/** La voix du Chat : vert chat, italique, guillemets. */
export function VoixDuChat({ texte }: { texte: string }) {
  const theme = useTheme();
  return (
    <MotionView preset="fade" replayKey={texte} style={{ borderRadius: theme.radius.lg, borderWidth: 1, borderColor: theme.colors.border.hairline, padding: theme.spacing.md }}>
      <Text style={{ ...theme.typography.preset.body, fontStyle: "italic", color: theme.colors.brand.accent }}>« {texte} »</Text>
    </MotionView>
  );
}

/** Tuile d'accord : picto, titre, phrase, lien « Lire en entier », case à cocher (sélection noire, liseré or). */
export function TuileAccord({ icone, titre, texte, lire, coche, onToggle, onLire, testID }: { icone: IconName; titre: string; texte: string; lire: string; coche: boolean; onToggle: () => void; onLire: () => void; testID?: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={{ borderRadius: theme.radius.lg, borderWidth: 1, borderColor: theme.colors.border.hairline, padding: theme.spacing.md, flexDirection: "row", gap: theme.spacing.md, alignItems: "flex-start" }}>
      <View style={{ width: 40, height: 40, borderRadius: theme.radius.full, backgroundColor: theme.colors.surface.subtle, alignItems: "center", justifyContent: "center" }}>
        <Ico name={icone} size={24} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: "Gotham-Medium", fontSize: 14, lineHeight: 21, color: theme.colors.text.primary }}>{titre}</Text>
        <Text style={{ ...theme.typography.preset.small, color: theme.colors.text.secondary }}>{texte}</Text>
        <MotionPressable accessibilityRole="link" onPress={onLire} hitSlop={8} style={{ minHeight: 32, justifyContent: "center" }}>
          <Text style={{ fontFamily: "Gotham-Medium", fontSize: 12, lineHeight: 16.8, color: theme.colors.brand.deep, textDecorationLine: "underline" }}>{lire}</Text>
        </MotionPressable>
      </View>
      <MotionPressable
        scaleTo={0.92}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: coche }}
        accessibilityLabel={t("onboardingV2.accord_coche", { titre })}
        onPress={onToggle}
        testID={testID}
        hitSlop={10}
        style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
      >
        <View style={{
          width: 28, height: 28, borderRadius: theme.radius.md, alignItems: "center", justifyContent: "center",
          backgroundColor: coche ? theme.colors.surface.inverse : theme.colors.surface.base,
          borderWidth: 2, borderColor: coche ? theme.colors.brand.primary : theme.colors.border.strong,
        }}>
          {coche ? <MotionView preset="pop"><Ico name="check" size={20} color={theme.colors.text.inverseSecondary} /></MotionView> : null}
        </View>
      </MotionPressable>
    </View>
  );
}

/** Grande tuile de choix (Palais) : picto, titre, phrase. Sélectionnée : fond noir, liseré or. */
export function TuileChoix({ icone, titre, texte, choisie, onPress, testID }: { icone: IconName; titre: string; texte: string; choisie: boolean; onPress: () => void; testID?: string }) {
  const theme = useTheme();
  return (
    <MotionPressable
      scaleTo={0.984}
      accessibilityRole="radio"
      accessibilityState={{ selected: choisie }}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [{
        borderRadius: theme.radius.lg, padding: theme.spacing.base - (choisie ? 1 : 0), minHeight: 96, flexDirection: "row", alignItems: "center", gap: theme.spacing.md,
        backgroundColor: choisie ? theme.colors.surface.inverse : theme.colors.surface.base,
        borderWidth: choisie ? 2 : 1, borderColor: choisie ? theme.colors.brand.primary : theme.colors.border.hairline,
        opacity: pressed ? 0.94 : 1,
      }]}
    >
      <View style={{ width: 48, height: 48, borderRadius: theme.radius.full, alignItems: "center", justifyContent: "center", backgroundColor: choisie ? theme.colors.brand.deep : theme.colors.surface.subtle }}>
        <Ico name={icone} size={24} color={choisie ? theme.colors.text.inverseSecondary : theme.colors.text.primary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: "Gotham-Medium", fontSize: 14, lineHeight: 21, color: choisie ? theme.colors.text.inverse : theme.colors.text.primary }}>{titre}</Text>
        <Text style={{ ...theme.typography.preset.small, color: choisie ? theme.colors.text.inverseSecondary : theme.colors.text.secondary }}>{texte}</Text>
      </View>
    </MotionPressable>
  );
}

/** Pastille de choix (commune, genre) : sélection noire au liseré or. */
export function PastilleV2({ label, choisie, onPress, testID }: { label: string; choisie: boolean; onPress: () => void; testID?: string }) {
  const theme = useTheme();
  return (
    <MotionPressable
      scaleTo={0.95}
      accessibilityRole="radio"
      accessibilityState={{ selected: choisie }}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => ({
        minHeight: 44, borderRadius: theme.radius.full, paddingHorizontal: theme.spacing.base - (choisie ? 0.5 : 0), justifyContent: "center",
        backgroundColor: choisie ? theme.colors.surface.inverse : theme.colors.surface.base,
        borderWidth: choisie ? 1.5 : 1, borderColor: choisie ? theme.colors.brand.primary : theme.colors.border.strong,
        opacity: pressed ? 0.86 : 1,
      })}
    >
      <Text style={{ fontFamily: "Gotham-Medium", fontSize: 14, lineHeight: 18, color: choisie ? theme.colors.text.inverse : theme.colors.text.primary }}>{label}</Text>
    </MotionPressable>
  );
}

/** La carte de Spawter qui se remplit : avatar (Moka), « SPAWTER », prénom, commune · stade. */
export function CarteV2({ prenom, commune, avatar }: { prenom: string; commune: string; avatar: ReactNode }) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <MotionView preset="rise" style={{ borderRadius: theme.radius.lg, backgroundColor: theme.colors.brand.deep, padding: theme.spacing.md, flexDirection: "row", alignItems: "center", gap: theme.spacing.md }}>
      <View style={{ width: 56, height: 56, borderRadius: theme.radius.full, backgroundColor: palette.goldLight, borderWidth: 2, borderColor: theme.colors.brand.primary, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
        {avatar}
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ fontFamily: "Gotham-Bold", fontSize: 12, letterSpacing: 1, color: theme.colors.text.inverseSecondary }}>{t("onboardingV2.carte_spawter")}</Text>
        <Text style={{ ...theme.typography.preset.h2, color: theme.colors.text.inverse }} numberOfLines={1}>{prenom || " "}</Text>
        <Text style={{ ...theme.typography.preset.small, color: theme.colors.text.inverseSecondary }} numberOfLines={1}>
          {commune || t("onboardingV2.carte_commune_vide")} · {t("onboardingV2.carte_stade")}
        </Text>
      </View>
    </MotionView>
  );
}
