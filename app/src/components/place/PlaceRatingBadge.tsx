import { Text, View } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "../primitives/Ico";

/** Une décimale, virgule française : Hermes (Android) ne fait pas toujours « fr-FR » et affichait « 3.7 ». */
export const formatRating = (score: number) => String(Math.round(score * 10) / 10).replace(".", ",");

/** `fill` : le bloc prend la largeur de sa colonne, chiffre centré (listes où les notes s'alignent). */
export function PlaceRatingBadge({ score, compact = false, inline = false, fill = false }: { score: number; compact?: boolean; inline?: boolean; fill?: boolean }) {
  const { colors, radius, typography: { preset } } = useTheme();
  if (!Number.isFinite(score) || score <= 0 || score > 5) return null;
  const value = formatRating(score);
  return <View accessible accessibilityLabel={value + " sur 5"} style={{
    flexDirection:"row", alignItems:"center", alignSelf:fill ? "stretch" : "flex-start", justifyContent:"center", flexShrink:0,
    paddingVertical:inline ? 0 : compact ? 4 : 5, paddingHorizontal:inline ? 0 : compact ? 7 : 9,
    gap:inline ? 2 : 4, borderRadius:radius.md, backgroundColor:inline ? undefined : colors.surface.recommendation,
  }}>
    <Ico name="star" filled size={compact ? 13 : 16} color={colors.text.onBrand}/>
    <Text style={{...preset.h3,fontSize:compact ? 16 : 20,lineHeight:compact ? 21 : 25,color:colors.text.onBrand}}>
      {value}<Text style={{...preset.caption,color:colors.text.onBrand}}>/5</Text>
    </Text>
  </View>;
}
