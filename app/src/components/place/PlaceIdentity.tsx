import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import type { Place } from "../../types/place";
import type { PlacePractical } from "../../lib/place-practical";
import review from "../../data/le-cha-review.json";
import { Ico } from "../primitives/Ico";
import { MacaronHeart, PlaceMacaron } from "./PlaceMacaron";
import { PlaceReviewAttribution } from "./PlaceReviewAttribution";

const MACARON = 76;
/** Le macaron mord de 44 px sur la photo de la fiche (maquette validée). */
export const MACARON_OVERLAP = 44;

/**
 * Tête de la fiche : le macaron rond de l'enseigne à cheval sur la photo, le coup de cœur
 * sur son bord, la note de la Bande à droite, puis le nom, le type et la présentation.
 */
export function PlaceIdentity({ place, practical, score, reviewCount, onReviews, revision, onFirstReview }: {
  place:Place; practical:PlacePractical|null; score:number; reviewCount:number; onReviews:()=>void; revision:string;
  /** Lieu sans avis public : l'invitation à donner le premier ouvre le spawt. */
  onFirstReview?: (() => void) | undefined;
}) {
  const {t} = useTranslation();
  const {spacing, colors, radius, typography:{preset}} = useTheme();
  const compact = useWindowDimensions().width < 375;
  const known = place.id === review.placeId;
  const description = place.editorial_profile?.identity || practical?.official_description;
  const specialties = place.editorial_profile?.specialties;
  const cuisine = place.cuisine.filter(c => c !== "autre").map(c => t("cuisine." + c, {defaultValue:c})).join(" · ");
  return <View style={{gap:spacing.sm}}>
    <View style={{flexDirection:"row",alignItems:"flex-start",justifyContent:"space-between",gap:spacing.md,minHeight:MACARON - MACARON_OVERLAP + spacing.sm}}>
      <View style={{width:MACARON,height:MACARON,marginTop:-MACARON_OVERLAP}}>
        <PlaceMacaron place={place} size={MACARON}/>
        <View style={{position:"absolute",right:-20,bottom:-2}}><MacaronHeart placeId={place.id} name={place.name}/></View>
      </View>
      {reviewCount > 0 ? <View style={{marginTop:spacing.sm}}>
        <PlaceReviewAttribution score={score} compact={compact} placeId={place.id} reviewCount={reviewCount} onPress={onReviews} revision={revision}/>
      </View> : onFirstReview ? <Pressable testID="place-first-review" accessibilityRole="button" onPress={onFirstReview}
        style={{marginTop:spacing.sm,minHeight:44,flexDirection:"row",alignItems:"center",gap:spacing.xs,paddingHorizontal:spacing.md,borderRadius:radius.md,borderWidth:1,borderColor:colors.border.hairline}}>
        <Ico name="star" size={16} color={colors.text.tertiary}/>
        <Text style={{...preset.small,fontFamily:"Gotham-Bold",fontSize:13,lineHeight:16,color:colors.brand.accent}}>{t("home.card_first_review")}</Text>
      </Pressable> : null}
    </View>
    <View style={{gap:6}}>
      <Text accessibilityRole="header" testID="place-identity-name" style={{...preset.display,fontSize:compact ? 30 : 38,lineHeight:compact ? 34 : 42,letterSpacing:-0.8,color:colors.brand.deep}}>{place.name}</Text>
      {cuisine ? <Text style={{...preset.overline,fontSize:12,lineHeight:16,letterSpacing:0.96,color:colors.brand.accent}}>{cuisine}</Text> : null}
    </View>
    {description ? <Text style={{...preset.body,fontSize:15,lineHeight:23,marginTop:spacing.sm,color:colors.text.primary}}>{description}</Text> : null}
    {specialties ? <Text style={{...preset.body,color:colors.text.secondary}}><Text style={{fontFamily:"Gotham-Bold",color:colors.text.primary}}>{t("editorial.specialties")} · </Text>{specialties}</Text> : null}
    {known ? <View style={{flexDirection:"row",flexWrap:"wrap",gap:spacing.xs}}>{(["taste","service","decor"] as const).map((key,i) =>
      <Text key={key} accessibilityLabel={t("place.alexandre_observation", {tag:t("place.lecha_"+key)})} style={{...preset.caption,backgroundColor:i===1?colors.surface.subtle:colors.surface.editorial,color:colors.text.primary,paddingHorizontal:spacing.sm,paddingVertical:spacing.xs,borderRadius:radius.md}}>{t("place.lecha_"+key)}</Text>)}</View> : null}
  </View>;
}
