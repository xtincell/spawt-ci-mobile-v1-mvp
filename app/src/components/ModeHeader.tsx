import type { ReactNode } from "react";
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
};

/**
 * En-tête d'un mode de l'accueil : titre vert à point doré, phrase d'accompagnement,
 * Moka à droite. Un titre qui est déjà une question garde son point d'interrogation seul.
 */
export function ModeHeader({ mode, title, subtitle, tight = false, trailing }: {
  mode: ModeKey;
  title: string;
  subtitle?: string | undefined;
  /** Le contenu qui suit porte sa propre ligne d'introduction : l'en-tête se resserre dessus. */
  tight?: boolean;
  trailing?: ReactNode;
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
        alignItems: tight ? "center" : "flex-end",
        gap: trailing ? spacing.sm : spacing.md,
        paddingHorizontal: spacing.base,
        minHeight: trailing ? 44 : undefined,
        paddingTop: trailing ? 0 : tight ? spacing.sm : spacing.base,
        paddingBottom: trailing ? 0 : tight ? spacing.xs : spacing.md,
        backgroundColor: colors.surface.subtle,
      }}
    >
      <View style={{ flex: 1, minWidth: 0, gap: spacing.xs }}>
        <Text
          accessibilityRole="header"
          style={{
            ...preset.display,
            fontSize: trailing ? 18 : tight ? 25 : narrow ? 28 : 34,
            lineHeight: trailing ? 21 : tight ? 28 : narrow ? 32 : 38,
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
      <CatMark pose={MODE_POSES[mode]} size={trailing ? 32 : tight ? 44 : narrow ? 52 : 64} testID={`home-mode-moka-${mode}`} />
      {trailing}
    </View>
  );
}
