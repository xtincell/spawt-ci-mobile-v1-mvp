// TabBar 5 onglets — Accueil · Carte · [Spawter] · La bande · Palais.
// Cf. midfi-kit.jsx ligne 120 + ux-design-spec § "Navigation patterns".
// Hauteur minimale 78pt, extensible avec le texte + safe-area home indicator.
// Bouton central : pastille dorée à patte (maquette validée le 27/11/2026),
// 56 px de doré dans un anneau de 4 px, débord de 24 px au-dessus de la barre.

import { MotionPressable } from "../../motion";
import { useAnimatedTarget } from "../../motion/useAnimatedTarget";
import { Animated, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { Ico, type IconName } from "./Ico";
import { useTheme } from "../../theme/ThemeProvider";
import fr from "../../i18n/fr.json";

export type TabId = "home" | "map" | "fab" | "tribu" | "profile";
export type ActiveId = Exclude<TabId, "fab">;

interface Props {
  /** L'onglet affiché ; `null` sur un écran hors onglets (la fiche d'un lieu) : aucun n'est mis en avant. */
  active: ActiveId | null;
  onTabPress: (id: TabId) => void;
  /** Sur la fiche d'un lieu, la patte dorée est le « Spawt le ! » de ce lieu : son libellé s'écrit dessous. */
  fabLabel?: string | undefined;
}

interface TabSpec {
  id: TabId;
  labelKey: "feed" | "map" | "fab" | "meute" | "palais";
  icon: IconName;
}

interface TabSpecWithFallback extends TabSpec {
  fallback: string;
}

const TABS: readonly TabSpecWithFallback[] = [
  { id: "home", labelKey: "feed", icon: "home", fallback: fr.nav.feed },
  { id: "map", labelKey: "map", icon: "map", fallback: fr.nav.map },
  { id: "fab", labelKey: "fab", icon: "plus", fallback: fr.nav.fab },
  { id: "tribu", labelKey: "meute", icon: "compass", fallback: fr.nav.meute },
  { id: "profile", labelKey: "palais", icon: "user", fallback: fr.nav.palais },
];

function TabIcon({ icon, selected }: { icon: IconName; selected: boolean }) {
  const { colors } = useTheme();
  const active = useAnimatedTarget(selected ? 1 : 0);
  // Le libellé reste aligné sur ses voisins pendant le changement d’onglet.
  return (
    <Animated.View style={{ transform: [
      { translateY: active.interpolate({ inputRange: [0, 1], outputRange: [0, -1.5] }) },
      { scale: active.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) },
    ] }}>
      <Ico name={icon} size={22} filled={selected} color={selected ? colors.text.primary : colors.text.tertiary} />
    </Animated.View>
  );
}

export function TabBar({ active, onTabPress, fabLabel }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  // Écran étroit (320 px) : la pastille centrale passe de 64 à 56 px pour laisser respirer ses voisins.
  const fab = useWindowDimensions().width < 360 ? 56 : 64;

  return (
    <View
      style={{
        minHeight: 78 + insets.bottom,
        paddingTop: 12,
        paddingBottom: Math.max(12, insets.bottom),
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: theme.colors.surface.base,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border.subtle,
      }}
    >
      {TABS.map((tab) => {
        // defaultValue garantit que si la clé i18n manque (locale future EN,
        // i18next ramène la clé brute par défaut), on rend un label humain
        // au lieu de "nav.feed" affiché à l'utilisateur.
        const label = t(`nav.${tab.labelKey}`, { defaultValue: tab.fallback });
        if (tab.id === "fab") {
          return (
            <MotionPressable
              key={tab.id}
              scaleTo={0.92}
              onPress={() => onTabPress("fab")}
              accessibilityRole="button"
              accessibilityLabel={fabLabel ?? label}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={({ pressed }) => ({
                flex: fabLabel ? 1.1 : 0.8, minHeight: 48, alignItems: "center", justifyContent: "center",
                opacity: pressed ? 0.84 : 1,
              })}
            >
              {/* Pastille dorée à patte de la maquette : le même « Spawt le ! » que sur la fiche,
                  détouré de la couleur de la barre pour se lire au-dessus de son filet. */}
              <View
                testID="tabbar-spawt"
                style={{
                  width: fab,
                  height: fab,
                  borderRadius: fab / 2,
                  backgroundColor: theme.colors.brand.honey,
                  borderWidth: 4,
                  borderColor: theme.colors.surface.base,
                  alignItems: "center",
                  justifyContent: "center",
                  marginTop: -24,
                  ...theme.elevation.md,
                }}
              >
                <Ico name="paw" size={fab === 64 ? 28 : 24} filled color={theme.colors.text.onBrand} />
              </View>
              {fabLabel ? (
                <Text numberOfLines={1} style={{ ...theme.typography.preset.overline, letterSpacing: 0, marginTop: 2, color: theme.colors.text.score }}>
                  {fabLabel}
                </Text>
              ) : null}
            </MotionPressable>
          );
        }
        const isActive = active === tab.id;
        return (
          <MotionPressable
            key={tab.id}
            scaleTo={0.96}
            onPress={() => onTabPress(tab.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={label}
            hitSlop={{ top: 8, bottom: 8 }}
            style={({ pressed }) => ({
              flex: tab.id === "home" ? 1.2 : 1,
              alignItems: "center",
              justifyContent: "center",
              gap: 2,
              minHeight: 44,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <TabIcon icon={tab.icon} selected={isActive} />
            <Text
              style={{
                ...theme.typography.preset.overline,
                color: isActive ? theme.colors.text.primary : theme.colors.text.tertiary,
                width: "100%",
                letterSpacing: 0,
                textAlign: "center",
              }}
            >
              {label}
            </Text>
          </MotionPressable>
        );
      })}
    </View>
  );
}
