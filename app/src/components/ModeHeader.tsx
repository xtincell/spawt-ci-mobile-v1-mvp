import { Text, View, useWindowDimensions } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { CatMark, type MokaPose } from "./brand/CatMark";
import type { ModeKey } from "./ModeStories";

/** La pose de Moka dit le mode : une par en-tête, comme dans la maquette validée. */
export const MODE_POSES: Record<ModeKey, MokaPose> = {
  suggestions: "recommande",
  rapide: "curieux",
  selections: "menu",
  duo: "ambiance",
  spots: "carte",
  spawters: "ambiance",
};

/**
 * En-tête d'un mode de l'accueil : titre vert à point doré, phrase d'accompagnement,
 * Moka à droite. Un titre qui est déjà une question garde son point d'interrogation seul.
 */
export function ModeHeader({ mode, title, subtitle, tight = false }: {
  mode: ModeKey;
  title: string;
  subtitle?: string | undefined;
  /** Le contenu qui suit porte sa propre ligne d'introduction : l'en-tête se resserre dessus. */
  tight?: boolean;
}) {
  const { colors, spacing, typography: { preset } } = useTheme();
  const { width } = useWindowDimensions();
  const narrow = width < 360;
  const dotted = !/[?!.…]$/.test(title.trim());
  return (
    <View
      testID={`home-mode-header-${mode}`}
      style={{
        flexDirection: "row",
        alignItems: "flex-end",
        gap: spacing.md,
        paddingHorizontal: spacing.base,
        paddingTop: spacing.base,
        paddingBottom: tight ? spacing.xs : spacing.md,
        backgroundColor: colors.surface.subtle,
      }}
    >
      <View style={{ flex: 1, minWidth: 0, gap: spacing.xs }}>
        <Text
          accessibilityRole="header"
          style={{
            ...preset.display,
            fontSize: narrow ? 28 : 34,
            lineHeight: narrow ? 32 : 38,
            letterSpacing: -0.7,
            color: colors.brand.deep,
          }}
        >
          {title}
          {dotted ? <Text testID="home-mode-dot" accessible={false} style={{ color: colors.brand.primary }}>.</Text> : null}
        </Text>
        {subtitle ? (
          <Text style={{ ...preset.body, fontSize: 15, lineHeight: 22, color: colors.text.secondary }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <CatMark pose={MODE_POSES[mode]} size={narrow ? 52 : 64} testID={`home-mode-moka-${mode}`} />
    </View>
  );
}
