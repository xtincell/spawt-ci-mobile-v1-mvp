import { useEffect, useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { useTranslation } from "react-i18next";
import { getPublicReviewAuthors, type ReviewAuthorSummary } from "../../lib/place-practical";
import { useTheme } from "../../theme/ThemeProvider";
import { SpawterAvatar } from "../SpawterAvatar";
import { PlaceRatingBadge } from "./PlaceRatingBadge";

export function PlaceReviewAttribution({ placeId, score, compact=false, reviewCount, onPress, revision }: {
  placeId:string; score:number; compact?:boolean; reviewCount:number; onPress:()=>void; revision:string;
}) {
  const { t } = useTranslation();
  const {fontScale} = useWindowDimensions();
  const { colors, radius, typography:{preset} } = useTheme();
  const [result, setResult] = useState<{key:string; authors:ReviewAuthorSummary} | null>(null);
  const key = [placeId,reviewCount,revision].join("|");
  useEffect(() => {
    if (!reviewCount) return;
    let active = true;
    void getPublicReviewAuthors(placeId).then(authors => {
      if (active && authors) setResult({key, authors});
    }).catch(() => undefined);
    return () => { active = false; };
  }, [key, placeId, reviewCount]);
  if (!reviewCount) return null;
  const authors = result?.key === key ? result.authors : null;
  const label = authors?.count ? t("place.rating_authors", {count:authors.count}) : t("place.rating_reviews", {count:reviewCount});
  const visibleLabel = compact && fontScale >= 1.4
    ? t(authors?.count ? "place.rating_authors_short" : "place.rating_reviews_short", {count:authors?.count || reviewCount})
    : label;
  const remaining = authors?.reviewCount != null ? Math.max(0, authors.reviewCount - authors.portraits.length) : 0;
  const hasScore = Number.isFinite(score) && score > 0 && score <= 5;
  const attribution = authors?.reviewCount && authors.reviewCount !== authors.count
    ? t("place.rating_repeat_visits", {attribution:label, count:authors.reviewCount}) : label;
  const spoken = hasScore ? t("place.rating_attribution", {score:score.toLocaleString("fr-FR", {maximumFractionDigits:1}), attribution}) : attribution;
  return <Pressable accessible accessibilityRole="button" accessibilityLabel={spoken} onPress={onPress} testID="place-rating-authors"
    style={{minHeight:44,minWidth:128,maxWidth:"100%",alignSelf:"flex-start",borderRadius:radius.md,
      borderWidth:1,borderColor:colors.brand.primary,backgroundColor:colors.surface.recommendation,paddingVertical:8,paddingHorizontal:10}}>
    <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden pointerEvents="none" style={{gap:3}}>
      {hasScore ? <View testID="place-identity-score"><PlaceRatingBadge score={score} compact inline/></View> : null}
      {authors?.portraits.length ? <View testID="place-author-portraits" style={{flexDirection:"row",alignItems:"center"}}>
      {authors.portraits.map((author, index) => <View key={author.id}
        style={{padding:1,marginLeft:index ? -6 : 0,borderRadius:16,backgroundColor:colors.surface.base}}>
        <SpawterAvatar url={author.avatarUrl} size={compact ? 18 : 20} testID={`place-author-${author.id}`}/>
      </View>)}
      {remaining > 0 ? <Text style={{...preset.caption,color:colors.text.primary,marginLeft:4}}>+{remaining}</Text> : null}
      </View> : null}
      <Text testID="place-author-attribution" style={{...preset.small,color:colors.text.onBrand}}>{visibleLabel}</Text>
    </View>
  </Pressable>;
}
