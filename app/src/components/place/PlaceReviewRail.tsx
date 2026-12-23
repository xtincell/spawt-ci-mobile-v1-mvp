import { useState } from "react";
import { Image, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { MotionPressable, MotionModal } from "../../motion";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { SpawterAvatar } from "../SpawterAvatar";
import { Ico } from "../primitives/Ico";
import { useMenuItems } from "../../lib/use-menu-items";
import { PlaceReviewProductsCard } from "./PlaceReviewProductsCard";
import { ReviewCard } from "../ReviewCard";
import { PlaceRatingBadge } from "./PlaceRatingBadge";
import { reviewAuthor } from "../../lib/review-author";
import type { PlaceReview } from "../../lib/data-source";
import editorial from "../../data/le-cha-review.json";

export function PlaceReviewRail({placeId,reviews,loaded=true,onSeeAll,bare=false}:{placeId:string;reviews:PlaceReview[];
  /** Dans la carte verte de l'Aperçu : le titre et le bouton sont posés par la carte. */
  bare?:boolean;
  /** Les avis de la base sont lus : l'avis embarqué de Le Chā ne s'ajoute que si la base n'en a aucun. */
  loaded?:boolean;onSeeAll?:(()=>void)|undefined}) {
  const {t}=useTranslation();
  const theme=useTheme();
  const router=useRouter();
  const {spacing,colors,typography:{preset},radius}=theme;
  const {width}=useWindowDimensions();
  const [opened,setOpened]=useState<PlaceReview|null>(null);
  // L'avis d'Alexandre sur Le Chā est publié dans la base depuis le 30/11/2026 : la copie embarquée
  // ne sert plus que de secours, quand la base ne renvoie aucun avis pour le lieu (jamais en double).
  const editorialCard=placeId===editorial.placeId && loaded && reviews.length===0;
  if (!reviews.length && !editorialCard) return null;
  const cards=reviews.map(review=>({
    id:review.id, name:review.spawter_display_name, avatar:review.spawter_avatar_url,
    ...reviewAuthor(review,t),
    score:review.note_globale ?? review.note_etoiles,
    text:review.review_products?.length ? review.review_products.map(p => p.name + " · " + p.rating + "/5").join("   ") : review.texte_avis,
    photo:review.photos[0] ? {uri:review.photos[0]} : undefined,
    detail:()=>setOpened(review)
  }));
  if (editorialCard) cards.splice(Math.min(cards.length,2),0,{
    id:"alexandre",name:editorial.author,avatar:null,line:editorial.stage,badge:"",label:"",score:editorial.overallScore,text:editorial.quote,
    photo:require("../../../assets/editorial/le-cha.jpg"),detail:()=>router.push({pathname:"/lieu/[id]/avis/alexandre",params:{id:placeId}})
  });
  const cardWidth=Math.max(184,Math.min(344,width-84));
  return <View style={{gap:spacing.sm}}>
    {bare ? null : <Text accessibilityRole="header" style={{...preset.h3,color:colors.text.primary}}>{t("place.paroles")}</Text>}
    <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={cardWidth+spacing.sm} decelerationRate="fast" contentContainerStyle={{gap:spacing.sm}}>
      {cards.slice(0,3).map(card=><Pressable key={card.id} accessibilityRole="button" accessibilityLabel={t("place.open_review")+" · "+card.name}
        accessibilityHint={card.label || card.line} onPress={card.detail}
        style={({pressed})=>({opacity:pressed?.82:1,width:cardWidth,padding:spacing.base,gap:spacing.sm,minHeight:164,justifyContent:"space-between",backgroundColor:colors.surface.subtle,borderRadius:radius.lg})}>
        <View style={{flexDirection:"row",alignItems:"center",gap:spacing.sm}}>
          <SpawterAvatar url={card.avatar}/><View style={{flex:1}}>
            <Text numberOfLines={1} style={{...preset.h3,color:colors.text.primary}}>{card.name}</Text>
            {card.badge ? <Text style={{...preset.overline,color:colors.brand.accent}}>{card.badge}</Text> : null}
            {card.line ? <Text style={{...preset.caption,color:colors.text.secondary}}>{card.line}</Text> : null}
          </View><PlaceRatingBadge score={card.score} compact/>
        </View>
        <View style={{flexDirection:"row",alignItems:"center",gap:spacing.sm}}>
          {card.text ? <Text numberOfLines={3} style={{flex:1,...preset.body,color:colors.text.primary}}>{card.text}</Text> : null}
          {card.photo ? <Image accessible={false} source={card.photo} resizeMode="cover" style={{width:58,height:58,borderRadius:radius.md}}/>:null}
          <Ico name="chevron-right" size={16} color={colors.brand.accent}/>
        </View>
      </Pressable>)}
    </ScrollView>
    {onSeeAll && !bare ? <MotionPressable accessibilityRole="button" onPress={onSeeAll} style={{minHeight:44,justifyContent:"center"}}><Text style={{...preset.small,color:colors.brand.accent}}>{t("place.more_opinions")} →</Text></MotionPressable> : null}
    {opened ? <MotionModal transparent animationType="slide" onRequestClose={()=>setOpened(null)}>
      <View style={{flex:1,justifyContent:"flex-end",backgroundColor:colors.overlay.modal}}>
        <View accessibilityViewIsModal style={{backgroundColor:colors.surface.base,padding:spacing.lg,maxHeight:"85%",borderTopLeftRadius:radius.lg,borderTopRightRadius:radius.lg}}>
          <MotionPressable accessibilityRole="button" onPress={()=>setOpened(null)} style={{minHeight:44,alignItems:"flex-end",justifyContent:"center"}}><Text style={{...preset.body,color:colors.brand.accent}}>{t("common.close")}</Text></MotionPressable>
          <ScrollView>{opened.review_products?.length ?
            <OpenedVisit key={opened.id} review={opened} placeId={placeId} onDish={dishId => {
              setOpened(null);
              router.push({ pathname: "/place/[id]", params: { id: placeId, tab: "menu", dish: dishId } });
            }}/> : <ReviewCard key={opened.id} review={opened} theme={theme} expandedInitially/>}</ScrollView>
        </View>
      </View>
    </MotionModal> : null}
  </View>;
}

function OpenedVisit({ review, placeId, onDish }: { review: PlaceReview; placeId: string; onDish: (dishId: string) => void }) {
  const menu = useMenuItems(placeId);
  return <PlaceReviewProductsCard review={review} placeId={placeId} menu={menu.loading || menu.failed ? [] : menu.items} onDish={onDish} />;
}
