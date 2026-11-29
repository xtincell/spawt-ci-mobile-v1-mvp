import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { Ico } from "./primitives/Ico";

interface Props {
  /** Rang de l'élément affiché, à partir de 0. */
  index: number;
  count: number;
  onPrevious: () => void;
  onNext: () => void;
  previousLabel: string;
  nextLabel: string;
}

/** La commande « 1 / 3 ‹ › » : la même pour tous les carrousels (maquette validée). */
export function CarouselNav({ index, count, onPrevious, onNext, previousLabel, nextLabel }: Props) {
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  if (count < 2) return null;
  const current = Math.min(count - 1, Math.max(0, index));
  const arrow = (direction: "previous" | "next") => {
    const disabled = direction === "previous" ? current === 0 : current === count - 1;
    return (
      <Pressable
        testID={`carousel-${direction}`}
        accessibilityRole="button"
        accessibilityLabel={direction === "previous" ? previousLabel : nextLabel}
        accessibilityState={{ disabled }}
        disabled={disabled}
        hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
        onPress={direction === "previous" ? onPrevious : onNext}
        style={({ pressed }) => ({
          width: 36, height: 36, borderRadius: radius.full, alignItems: "center", justifyContent: "center",
          borderWidth: 1.5, borderColor: disabled ? colors.border.strong : colors.brand.deep,
          opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
        })}
      >
        <Ico name={direction === "previous" ? "arrow-left" : "arrow-right"} size={18} color={colors.brand.deep} />
      </Pressable>
    );
  };
  return (
    <View testID="carousel-nav" style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexShrink: 0 }}>
      <Text
        accessibilityLiveRegion="polite"
        style={{ ...preset.data, fontFamily: "Gotham-Bold", fontSize: 13, lineHeight: 18, letterSpacing: 1, marginRight: spacing.xs, color: colors.brand.deep }}
      >
        {t("home.carousel_position", { index: current + 1, total: count })}
      </Text>
      {arrow("previous")}
      {arrow("next")}
    </View>
  );
}
