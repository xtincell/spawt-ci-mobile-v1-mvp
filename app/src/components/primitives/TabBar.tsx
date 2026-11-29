// TabBar 5 onglets — Accueil · Carte · [FAB +] · La bande · Palais.
// Cf. midfi-kit.jsx ligne 120 + ux-design-spec § "Navigation patterns".
// Hauteur minimale 78pt, extensible avec le texte + safe-area home indicator.
// FAB central 48px débord -22, bg noir, Ico plus or, elevation md.

import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { Ico, type IconName } from "./Ico";
import { useTheme } from "../../theme/ThemeProvider";
import fr from "../../i18n/fr.json";

type TabId = "home" | "map" | "fab" | "tribu" | "profile";
type ActiveId = Exclude<TabId, "fab">;

interface Props {
  /** L'onglet affiché ; `null` sur un écran hors onglets (la fiche d'un lieu) : aucun n'est mis en avant. */
  active: ActiveId | null;
  onTabPress: (id: TabId) => void;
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

export function TabBar({ active, onTabPress }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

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
            <Pressable
              key={tab.id}
              onPress={() => onTabPress("fab")}
              accessibilityRole="button"
              accessibilityLabel={label}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{ flex: 0.8, minHeight: 48, alignItems: "center", justifyContent: "center" }}
            >
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  backgroundColor: theme.colors.surface.inverse,
                  alignItems: "center",
                  justifyContent: "center",
                  marginTop: -22,
                  ...theme.elevation.md,
                }}
              >
                <Ico name="plus" size={22} color={theme.colors.brand.primary} />
              </View>
            </Pressable>
          );
        }
        const isActive = active === tab.id;
        return (
          <Pressable
            key={tab.id}
            onPress={() => onTabPress(tab.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={label}
            hitSlop={{ top: 8, bottom: 8 }}
            style={{
              flex: tab.id === "home" ? 1.2 : 1,
              alignItems: "center",
              justifyContent: "center",
              gap: 2,
              minHeight: 44,
            }}
          >
            <Ico
              name={tab.icon}
              size={22}
              filled={isActive}
              color={isActive ? theme.colors.text.primary : theme.colors.text.tertiary}
            />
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
          </Pressable>
        );
      })}
    </View>
  );
}
