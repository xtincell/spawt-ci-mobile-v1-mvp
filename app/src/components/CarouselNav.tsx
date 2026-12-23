import { MotionPressable } from "../motion";
import { editorialColors } from "../theme/tokens";
import { Text, View } from "react-native";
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
  editorial?: boolean;
}

/** La commande « 1 / 3 ‹ › » : la même pour tous les carrousels (maquette validée). */
export function CarouselNav({ index, count, onPrevious, onNext, previousLabel, nextLabel, editorial=false }: Props) {
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  if (count < 2) return null;
  const current = Math.min(count - 1, Math.max(0, index));
  const arrow = (direction: "previous" | "next") => {
    const disabled = direction === "previous" ? current === 0 : current === count - 1;
    return (
      <MotionPressable
        testID={`carousel-${direction}`}
        accessibilityRole="button"
        accessibilityLabel={direction === "previous" ? previousLabel : nextLabel}
        accessibilityState={{ disabled }}
        disabled={disabled}
        hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
        onPress={direction === "previous" ? onPrevious : onNext}
        style={({ pressed }) => ({
          width: 36, height: 36, borderRadius: radius.full, alignItems: "center", justifyContent: "center",
          borderWidth: editorial ? 0 : 1.5, borderColor: disabled ? colors.border.strong : colors.brand.deep,
          backgroundColor:editorial?(disabled?editorialColors.divider:editorialColors.forest):"transparent",
          opacity: disabled ? 0.6 : pressed ? 0.72 : 1,
        })}
      >
        <Ico name={direction === "previous" ? "arrow-left" : "arrow-right"} size={18} color={editorial&&!disabled?editorialColors.white:colors.brand.deep} />
      </MotionPressable>
    );
  };
  return (
    <View testID="carousel-nav" style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexShrink: 0 }}>
      {editorial?<View accessible accessibilityRole="text" accessibilityLiveRegion="polite"
        accessibilityLabel={t("home.carousel_position", { index: current + 1, total: count })}
        style={{flexDirection:"row",gap:4,alignItems:"center",marginRight:3}}>
        {Array.from({length:count},(_,i)=><View key={i} style={{height:6,width:i===current?17:6,borderRadius:4,backgroundColor:i===current?editorialColors.forest:editorialColors.inactive}}/>)}
      </View>:<Text
        accessibilityLiveRegion="polite"
        style={{ ...preset.data, fontFamily: "Gotham-Bold", fontSize: 13, lineHeight: 18, letterSpacing: 1, marginRight: spacing.xs, color: colors.brand.deep }}
      >
        {t("home.carousel_position", { index: current + 1, total: count })}
      </Text>}
      {arrow("previous")}
      {arrow("next")}
    </View>
  );
}
