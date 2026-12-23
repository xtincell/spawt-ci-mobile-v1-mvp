import { editorialColors } from "../../theme/tokens";
import { Text, View } from "react-native";
import { MotionPressable } from "../../motion";
import { useTranslation } from "react-i18next";
import type { PlaceReview } from "../../lib/data-source";
import { reviewAuthor } from "../../lib/review-author";
import type { CatalogDish } from "../../lib/place-menu-catalog";
import { OutingActions } from "../OutingActions";
import { Ico } from "../primitives/Ico";
import { InkPrice, print } from "./EditorialPlace";

/** Les avis sont déjà filtrés par lieu. Seul le commentaire propre au produit est admissible. */
export function productExcerpt(dish: CatalogDish, reviews: readonly PlaceReview[]) {
  if (!dish.published?.is_published || dish.published.id !== dish.key || dish.published.place_id !== dish.placeId) return;
  for (const review of reviews) {
    if (review.is_seed || !review.spawter_display_name?.trim()) continue;
    const text = review.review_products?.find(product => product.id === dish.published?.id)?.comment?.trim();
    if (text) return { text, name: review.spawter_display_name,
      spawter_is_team: review.spawter_is_team, spawter_stage: review.spawter_stage, spawter_title_key: review.spawter_title_key };
  }
}

export function FeaturedDish({dish, reviews, open, onReviews}:{
  dish:CatalogDish; reviews:readonly PlaceReview[]; open:()=>void; onReviews:()=>void;
}) {
  const {t} = useTranslation();
  const quote = productExcerpt(dish,reviews);
  const author = quote ? reviewAuthor({
    ...(quote.spawter_is_team && {spawter_is_team:true}),
    ...(quote.spawter_stage && {spawter_stage:quote.spawter_stage}),
    ...(quote.spawter_title_key && {spawter_title_key:quote.spawter_title_key}),
  }, t) : null;
  const item = dish.published;
  return <View style={{backgroundColor:editorialColors.white}}>
    <View style={{paddingHorizontal:16,paddingVertical:12,flexDirection:"row",alignItems:"center",gap:12}}>
      <MotionPressable accessibilityRole="button" testID="open-featured-dish" onPress={open}
        style={({pressed})=>({flex:1,minHeight:44,flexDirection:"row",alignItems:"center",flexWrap:"wrap",gap:10,opacity:pressed?.7:1})}>
        <Text accessibilityRole="header" style={{fontFamily:"KlinsmanTypefaceBold",fontSize:25,lineHeight:27,letterSpacing:-.4,flexBasis:130,flexGrow:1,color:print.ink}}>{dish.name}</Text>
        <InkPrice amount={dish.price}/>
      </MotionPressable>
      {item?.is_published ? <OutingActions key={item.id} placeId={item.place_id} dish={item} name={item.name} onHomeCard/> : null}
    </View>
    <MotionPressable accessibilityRole="button" testID="featured-dish-reviews" onPress={onReviews}
      style={({pressed})=>({backgroundColor:print.forest,paddingHorizontal:16,paddingVertical:13,flexDirection:"row",gap:10,alignItems:"center",minHeight:52,opacity:pressed?.85:1})}>
      <Ico name="paw" size={22} color={print.gold}/>
      <Text numberOfLines={3} style={{fontFamily:"Gotham-Medium",fontSize:13,lineHeight:18,flex:1,color:editorialColors.white}}>
        <Text style={{fontFamily:"Gotham-Bold",color:print.gold}}>{quote ? [quote.name,author?.label].filter(Boolean).join(" · ") : t("planches.fresh")} </Text>
        {quote?t("betaSocial.quote",{text:quote.text}):t("planches.review")}
      </Text>
      <Ico name="chevron-right" size={18} color={editorialColors.white}/>
    </MotionPressable>
  </View>;
}
