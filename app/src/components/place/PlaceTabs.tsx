// Refonte fiche lieu (R17 + R19) — segmented control léger et réutilisable.
// Éclate le contenu de la fiche en onglets (Média · Menu · Avis sur la fiche
// lieu). Pur RN + tokens, aucune dépendance nouvelle.
//
// Composant dumb : pas d'analytics interne — le caller émet `place_tab_viewed`
// dans son `onChange` (qui n'est déclenché QUE sur un vrai changement, jamais
// sur un re-tap de l'onglet actif).

import { Pressable, Text, View, ScrollView } from "react-native";
import { MotionView } from "../../motion";

import { useTheme } from "../../theme/ThemeProvider";

export interface PlaceTabItem<K extends string = string> {
  key: K;
  label: string;
}

interface Props<K extends string> {
  tabs: ReadonlyArray<PlaceTabItem<K>>;
  active: K;
  onChange: (key: K) => void;
}

export function PlaceTabs<K extends string>({ tabs, active, onChange }: Props<K>) {
  const theme = useTheme();

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{flexGrow:1}}><View
      accessibilityRole="tablist"
      style={{
        flexDirection: "row",
        flexGrow: 1,
        backgroundColor: theme.colors.surface.subtle,
        borderRadius: theme.radius.full,
        padding: theme.spacing.xs,
        gap: theme.spacing.xs,
      }}
    >
      {tabs.map((tab) => {
        const isActive = tab.key === active;
        return (
          <Pressable
            key={tab.key}
            testID={`place-tab-${tab.key}`}
            onPress={() => {
              if (!isActive) onChange(tab.key);
            }}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: isActive }}
            style={({ pressed }) => ({
              flexGrow: 1,
              minWidth: 44,
              opacity: pressed ? 0.8 : 1,
              minHeight: 44,
              paddingHorizontal: theme.spacing.xs,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: theme.radius.full,
              backgroundColor: "transparent",
            })}
          >
            {isActive && <MotionView preset="pop" pointerEvents="none" style={{
              position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
              borderRadius: theme.radius.full, backgroundColor: theme.colors.surface.base, ...theme.elevation.sm,
            }} />}
            <Text
              style={{
                zIndex: 1,
                ...theme.typography.preset.small,
                color: isActive
                  ? theme.colors.text.primary
                  : theme.colors.text.secondary,
                fontWeight: isActive ? "700" : "400",
              }}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View></ScrollView>
  );
}
