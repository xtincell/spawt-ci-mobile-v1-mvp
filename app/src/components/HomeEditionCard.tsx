import { editorialColors } from "../theme/tokens";
import { useState } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { MotionView, MotionPressable } from "../motion";

import { cardShadow } from "../theme/cardShadow";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import type { HomeCardProps } from "./HomePlaceCard";
import { useFlag } from "../store/feature-flags";
import { BETA_SOCIAL_FLAG } from "../lib/bande-social";
import { useBandeNote } from "../lib/bande-note";
import { placeDisplayName } from "../lib/place-name";
import { reviewLead, usePlaceFaces } from "../lib/place-faces";
import { reviewAuthor } from "../lib/review-author";
import { HomePlaceCover } from "./HomePlaceCover";
import { DishVisualImage } from "./DishVisual";
import { OutingActions } from "./OutingActions";
import { ReviewFace, mokaPose } from "./ReviewFace";
import { PlaceActivityPill } from "./PlaceActivityPill";
import { HomeCardReason } from "./GoutReason";
import { Ico } from "./primitives/Ico";
import { InkPrice, PlaceFacts, PlaceSignature, print } from "./place/EditorialPlace";

export function HomeEditionCard({item,index,width,hasGps,activity,onPress,onOpenReviews,onOpenProduct,
  products=[],photoHeight,onRestLayout,onLegendLayout,legendHeight}:HomeCardProps) {
  const {t}=useTranslation();
  const router=useRouter();
  const social=useFlag(BETA_SOCIAL_FLAG);
  const {place,adn}=item;
  const name=placeDisplayName(place);
  const bande=useBandeNote(adn);
  const count=bande?bande.count:adn.total_reviews;
  const score=bande?bande.rating:adn.weighted_rating;
  const [selected,select]=useState<string>();
  const [broken,exclude]=useState<string[]>([]);
  const keyFor=(id:string,src:unknown)=>id+"@"+JSON.stringify(src);
  const available=products.filter(p=>p.dish.place_id===place.id&&p.dish.is_published&&!broken.includes(keyFor(p.dish.id,p.photo)));
  const current=Math.max(0,available.findIndex(p=>p.dish.id===selected));
  const product=available[current];
  const next=available.length>1?available[(current+1)%available.length]:undefined;
  const reviews=usePlaceFaces(place.id);
  const placeReview=reviews?.find(r=>!r.is_seed&&r.texte_avis?.trim()&&r.spawter_display_name?.trim());
  // Un avis de lieu ne devient jamais un avis de plat, même lorsqu'il n'y a aucun extrait.
  const quote=product?product.quote:placeReview?{id:placeReview.id,author:placeReview.spawter_display_name,
    avatar:placeReview.spawter_avatar_url,text:placeReview.texte_avis}:null;
  const author = reviewAuthor((product ? product.quote : placeReview) ?? {}, t);
  const open=product&&onOpenProduct?()=>onOpenProduct(product.dish.id):onPress;
  const opts=product?{dish:product.dish,name:product.dish.name+" · "+name}:{name};
  const flags=activity?.[place.id];
  const short=useWindowDimensions().height<760;
  const height=Math.max(70,Math.min(width*.94,photoHeight??width*.88));
  const illustrated=Boolean(product?.visual?.illustration||product?.visual?.fallback);
  const choice=product?.dish.id;
  const openQuote=()=>{
    if(social&&quote?.id)router.push({pathname:"/bande/avis/[id]",params:{id:quote.id}});
    else onOpenReviews();
  };
  return <View style={{width,alignSelf:"flex-start"}}>
    <View testID={"home-place-card-"+place.id} style={[cardShadow,s.frame]}>
    <View style={s.paper}>
    <View testID={"home-cover-frame-"+place.id} style={{height,backgroundColor:print.forest}}>
      <MotionPressable scaleTo={0.992} testID={"home-card-photo-"+place.id} accessibilityRole="button" onPress={open}
        accessibilityLabel={product?product.dish.name+" · "+name:name} style={{flex:1}}>
        <MotionView preset="fade" replayKey={choice ?? place.id} style={{ flex: 1 }}>
          {product?<DishVisualImage key={choice} image={product.visual??{source:product.photo,illustration:false}}
            onFailure={()=>exclude(list=>list.concat(keyFor(product.dish.id,product.photo)))} style={StyleSheet.absoluteFillObject}/>:
            <HomePlaceCover key={place.id} place={place} index={index} width={width} height={height} insetTop={12}/>}
        </MotionView>
      </MotionPressable>
      <View style={[s.save,height<135&&{top:6}]}><OutingActions key={choice??place.id} placeId={place.id} onHomeCard homeCardSize={44} {...opts}/></View>
      {next?<MotionPressable testID={"home-product-next-"+place.id} onPress={()=>select(next.dish.id)}
        accessibilityRole="button" accessibilityLabel={t("home.carousel_next")+" · "+next.dish.name}
        style={({pressed})=>[s.switcher,{bottom:height<135?6:illustrated?29:12,opacity:pressed?.8:1},
          height<135 ? {left:13} : {right:13}]}>
        <Text style={s.counter}>{t("home.carousel_position",{index:current+1,total:available.length})}</Text>
        <Ico name="chevron-right" color={editorialColors.white} size={16}/>
      </MotionPressable>:null}
    </View>
    <View testID={"home-card-legend-"+place.id} style={{minHeight:legendHeight}} onLayout={onLegendLayout?e=>onLegendLayout(e.nativeEvent.layout.height):undefined}>
      <View testID={"home-card-summary-"+place.id} onLayout={onRestLayout?e=>onRestLayout(e.nativeEvent.layout.height):undefined}>
      {product?<MotionView preset="slide" replayKey={choice ?? place.id}><MotionPressable testID={"home-product-"+choice} onPress={open} accessibilityRole="button" style={[s.heading,short&&{paddingVertical:4,paddingHorizontal:12}]}>
        <Text style={[s.title,short&&{fontSize:20,lineHeight:22}]} accessibilityLiveRegion="polite">{product.dish.name}</Text>
        <InkPrice amount={product.dish.price_xof} small={short}/>
      </MotionPressable></MotionView>:null}
      <View style={[s.body,short&&{paddingHorizontal:width<290?7:12,gap:3},!product&&{paddingTop:8}]}>
        <PlaceSignature dense={short} place={place} onOpen={open} testID={"home-card-open-"+place.id}/>
        <PlaceFacts dense={short} place={place} count={count} score={score} distanceKm={hasGps?item.distance_km:null}
          onReviews={onOpenReviews} onDetails={onPress}/>
      </View>
      </View>
    </View>
    </View>
    </View>
    <View testID={"home-feedback-"+place.id} style={[cardShadow,s.frame,{marginTop:22}]}>
    <View style={s.paper}>
      <MotionPressable testID={quote?"home-quote-"+quote.id:"home-card-first-review-"+place.id} accessibilityRole="button"
        onPress={openQuote} style={({pressed})=>[s.comment,{opacity:pressed?.88:1}]}>
        {quote?<><ReviewFace url={quote.avatar} pose={mokaPose(quote.author,0)} size={34}/>
          <View style={{flex:1}}>
            <Text style={s.speaker}>{quote.author}{author.badge ? " · "+author.badge : ""}</Text>
            {author.line ? <Text style={s.byline}>{author.line}</Text> : null}
            <Text style={s.excerpt} numberOfLines={2}>« {reviewLead(quote.text)} »</Text>
          </View></>:
        <><Ico name="paw" size={22} color={print.gold}/>
          <Text style={s.voice}><Text style={s.speaker}>{t(product?"planches.fresh":"planches.first")} </Text>{t("planches.review")}</Text></>}
        <Ico name="chevron-right" size={18} color={editorialColors.white}/>
      </MotionPressable>
      {flags?.has_event||flags?.has_promo||bande?<View style={{paddingHorizontal:16}}>
        {flags?.has_event||flags?.has_promo?<PlaceActivityPill activity={flags}/>:null}
        {bande?<HomeCardReason item={item} hasGps={hasGps}/>:null}
      </View>:null}
    </View>
    </View>
  </View>
}
const s=StyleSheet.create({
  frame:{borderRadius:22,backgroundColor:editorialColors.white},
  paper:{borderRadius:22,overflow:"hidden",backgroundColor:editorialColors.white},
  heading:{flexDirection:"row",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",gap:8,minHeight:44,paddingVertical:10,paddingHorizontal:16},
  title:{fontFamily:"KlinsmanTypefaceBold",fontSize:24,lineHeight:26,letterSpacing:-.5,flexGrow:1,flexBasis:138,color:print.ink},
  save:{position:"absolute",right:13,top:13},
  switcher:{position:"absolute",borderRadius:26,minHeight:44,paddingHorizontal:14,flexDirection:"row",alignItems:"center",gap:7,backgroundColor:editorialColors.labelShadow},
  counter:{fontFamily:"Gotham-Bold",fontSize:13,color:editorialColors.white},
  comment:{backgroundColor:print.forest,paddingHorizontal:15,paddingVertical:11,gap:9,flexDirection:"row",alignItems:"center",minHeight:58},
  voice:{fontFamily:"Gotham-Medium",fontSize:13,lineHeight:18,flex:1,color:editorialColors.white},
  speaker:{fontFamily:"Gotham-Bold",fontSize:13,lineHeight:18,color:print.gold},
  byline:{fontFamily:"Gotham-Book",fontSize:12,lineHeight:16,color:editorialColors.white},
  excerpt:{fontFamily:"Gotham-Medium",fontSize:13,lineHeight:18,color:editorialColors.white},
  body:{paddingHorizontal:16,gap:6}
});
