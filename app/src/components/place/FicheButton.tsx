import type { ReactNode } from "react";
import { Text } from "react-native";
import { MotionPressable } from "../../motion";
import { useTheme } from "../../theme/ThemeProvider";

/**
 * Les deux boutons de la grammaire (bêta 1) : le bouton plein (48, coins pleins, vert profond, l'action
 * principale) et le bouton à contour (bordure de 2). Un picto à gauche, un libellé, rien d'autre.
 * Pression : le bouton descend à 0,98.
 */
export function FicheButton({ label, onPress, icon, filled = false, testID, accessibilityLabel, disabled = false, compact = false, dense = false }: {
  label: string;
  onPress: () => void;
  icon?: ReactNode;
  filled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  disabled?: boolean;
  /** Bouton posé dans une ligne : hauteur 44, il garde sa largeur. */
  compact?: boolean;
  /** Deux boutons côte à côte sur un écran étroit (320) : texte de 14, marges de 12. */
  dense?: boolean;
}) {
  const { colors, radius, spacing, typography } = useTheme();
  return (
    <MotionPressable scaleTo={0.98}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: compact ? 44 : 48,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: dense ? spacing.xs : spacing.sm,
        paddingHorizontal: compact || dense ? spacing.md : spacing.base,
        borderRadius: radius.full,
        borderWidth: 2,
        borderColor: colors.brand.deep,
        backgroundColor: filled ? colors.brand.deep : colors.surface.raised,
        opacity: disabled ? 0.5 : pressed ? 0.84 : 1,
      })}
    >
      {icon}
      <Text
        numberOfLines={1}
        style={{
          fontFamily: "Gotham-Bold",
          fontSize: compact || dense ? typography.size.sm : typography.size.base,
          lineHeight: compact || dense ? 21 : 20,
          color: filled ? colors.text.inverse : colors.brand.deep,
        }}
      >
        {label}
      </Text>
    </MotionPressable>
  );
}
