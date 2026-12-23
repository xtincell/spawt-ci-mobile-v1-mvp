import { Text, useWindowDimensions, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import type { Place } from "../../types/place";
import type { PlacePractical } from "../../lib/place-practical";
import review from "../../data/le-cha-review.json";
import { placeDisplayName } from "../../lib/place-name";
import { MacaronHeart, PlaceMacaron } from "./PlaceMacaron";

/** Le macaron empiète sur la photo. Le nom reste à sa droite même sur un petit écran. */
export function PlaceIdentity({ place, practical, detailsOnly = false }: {
  place: Place;
  practical: PlacePractical | null;
  detailsOnly?: boolean;
}) {
  const {t} = useTranslation();
  const {spacing, colors, typography:{preset}} = useTheme();
  const compact = useWindowDimensions().width < 375;
  if (detailsOnly) {
    const description = place.editorial_profile?.identity || practical?.official_description;
    const specialties = place.editorial_profile?.specialties;
    if (!description && !specialties) return null;
    return <View testID="place-description" style={{gap:spacing.sm}}>
      {description ? <Text style={{...preset.body,fontSize:15,lineHeight:23,color:colors.text.primary}}>{description}</Text> : null}
      {specialties ? <Text style={{...preset.body,color:colors.text.secondary}}><Text style={{fontFamily:"Gotham-Bold",color:colors.text.primary}}>{t("editorial.specialties")} · </Text>{specialties}</Text> : null}
    </View>;
  }
  const name = placeDisplayName(place);
  const cuisine = place.cuisine.filter(c => c !== "autre").map(c => t("cuisine." + c, {defaultValue:c})).join(" · ");
  const size = compact ? 60 : 68;
  return <View style={{flexDirection:"row",alignItems:"flex-start",gap:spacing.md,minHeight:48}}>
    <View style={{width:size+14,height:size+8,marginTop:-24}}>
      <PlaceMacaron place={place} size={size}/>
      <View style={{position:"absolute",right:0,bottom:0}}><MacaronHeart placeId={place.id} name={name}/></View>
    </View>
    <View style={{flex:1,minWidth:0,paddingTop:spacing.sm,gap:spacing.xs}}>
      <Text accessibilityRole="header" testID="place-identity-name" style={{...preset.display,fontSize:compact ? 23 : 28,lineHeight:compact ? 26 : 32,letterSpacing:-0.6,color:colors.brand.deep}}>{name}</Text>
      {cuisine ? <Text style={{...preset.overline,fontSize:12,lineHeight:16,letterSpacing:0.6,color:colors.brand.accent}}>{cuisine}</Text> : null}
    </View>
  </View>;
}

/** Ce que l'avis d'Alexandre retient de Le Chā, en étiquettes : après le bloc de note, comme dans la maquette. */
export function PlaceChips({ place }: { place:Place }) {
  const {t} = useTranslation();
  const {spacing, colors, radius, typography:{preset}} = useTheme();
  if (place.id !== review.placeId) return null;
  return <View style={{flexDirection:"row",flexWrap:"wrap",gap:spacing.xs}}>{(["taste","service","decor"] as const).map((key,i) =>
    <Text key={key} accessibilityLabel={t("place.alexandre_observation", {tag:t("place.lecha_"+key)})} style={{...preset.caption,backgroundColor:i===1?colors.surface.subtle:colors.surface.editorial,color:colors.text.primary,paddingHorizontal:spacing.sm,paddingVertical:spacing.xs,borderRadius:radius.md}}>{t("place.lecha_"+key)}</Text>)}</View>;
}
