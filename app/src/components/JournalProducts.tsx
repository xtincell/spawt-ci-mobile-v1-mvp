import { MotionPressable } from "../motion";
import { editorialColors } from "../theme/tokens";
import { useCallback, useMemo, useState } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import type { SpawtCheckin } from "../types/spawt";
import type { MenuItem } from "../lib/outings";
import { isSupabaseConfigured } from "../lib/data-source";
import { cleanDishName, formatXof, type ReviewDish } from "../lib/review-structured";
import { isStarRating } from "../lib/review-ratings";
import { confirmedProducts, productKey } from "../lib/tasting";
import { placeDishes, type CatalogDish } from "../lib/place-menu-catalog";
import { dishVisual } from "../lib/dish-visual";
import { ProductArt } from "./review/VisitProducts";
import { Ico } from "./primitives/Ico";

// Un produit du relevé local n'a pas d'identifiant partagé. Ne réutiliser
// son image que pour un nom unique de cette adresse, jamais hors carte.
function menuEntry(product: ReviewDish, dishes: CatalogDish[]) {
  if (product.offMenu) return;
  const matches = dishes.filter(dish => cleanDishName(dish.name) === product.name &&
    (product.id ? dish.published?.id === product.id : !dish.published));
  return matches.length === 1 ? matches[0] : undefined;
}

function useVisitPhotos(item: SpawtCheckin) {
  const [state, setState] = useState<{ item: SpawtCheckin; images: Map<string,string> }>();
  useFocusEffect(useCallback(() => {
    if (!isSupabaseConfigured) return;
    const prefix = item.spawter_id + "/" + item.id + "/";
    const paths = item.photos?.filter(p => typeof p === "string" && p.startsWith(prefix));
    if (!paths?.length) return;
    let live = true;
    void import("../lib/storage-photos").then(lib => lib.resolveReviewPhotoUrls(paths))
      .then(images => { if (live) setState({item, images}); })
      .catch(() => { /* L'historique reste lisible sans accès aux photos. */ });
    return () => { live = false; };
  }, [item]));
  return state?.item === item ? state.images : undefined;
}

export function JournalProducts({ item, menu, canOpen }: {
  item: SpawtCheckin; menu: MenuItem[]; canOpen: boolean;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const {width, fontScale} = useWindowDimensions();
  const photos = useVisitPhotos(item);
  const dishes = useMemo(() => placeDishes(item.place_id, menu), [item.place_id,menu]);
  const products = confirmedProducts(item.consumed_products);
  const reviews = Array.isArray(item.review_products) ? item.review_products : [];
  const entries = products.map(product => {
    const entry = menuEntry(product,dishes);
    const visual = dishVisual(item.place_id, entry ?? {key:"",name:product.name});
    const matches = reviews.filter(p => p.id === product.id && p.name === product.name);
    const review = matches.length === 1 ? matches[0] : undefined;
    // Les indices sont ceux du tableau d'origine, même en cas de signature partielle.
    const uri = review?.photo_indexes?.flatMap(i => {
      if (!Number.isInteger(i) || i < 0 || reviews.filter(p => p.photo_indexes?.includes(i)).length !== 1) return [];
      const path = item.photos?.[i];
      if (!path || typeof path !== "string") return [];
      const source = /^https?:\/\//i.test(path) ? path : photos?.get(path);
      return source ? [source] : [];
    })[0];
    return {product,entry,visual,uri,review};
  });

  if (entries.every(e => !e.uri && !e.visual && !e.review && !e.entry)) {
    return <View style={{backgroundColor:editorialColors.journalPlaceholder,flexDirection:"row",alignItems:"center",padding:16,gap:12}}>
      <Ico name="bowl" size={24} color={editorialColors.forest}/>
      <Text style={{flex:1,fontFamily:"KlinsmanTypefaceBold",fontSize:18,lineHeight:23,color:editorialColors.forest}}>
        {products.map(product => product.name).join(" · ")}
      </Text>
    </View>;
  }

  const duo = entries.length === 2 && width >= 320 && fontScale < 1.2 &&
    products.every(product => product.name.length <= 29);
  return <View style={{flexDirection:duo?"row":"column",gap:4,padding:5}}>
    {entries.map(({product,entry,visual,uri,review},index) => {
      const rating = review?.rating;
      const paid = review?.price_paid_xof;
      const price = paid != null && Number.isInteger(paid) && paid >= 0 ?
        t("reviewProducts.paidAmount",{price:formatXof(paid)}) : null;
      const link = canOpen && entry?.key;
      const contents = <>
        {isStarRating(rating) ? <View style={{flexDirection:"row",gap:4,alignItems:"center"}}>
          <Ico name="star" size={15} color={editorialColors.sun} filled/>
          <Text style={{fontFamily:"Gotham-Bold",fontSize:12,color:editorialColors.white}}>{rating}/5</Text>
        </View> : null}
        <Text style={{fontFamily:"KlinsmanTypefaceBold",fontSize:18,lineHeight:22,color:editorialColors.white}}>{product.name}</Text>
        {price ? <Text style={{fontFamily:"Gotham-Bold",fontSize:12,lineHeight:17,color:editorialColors.sun}}>{price}</Text> : null}
      </>;
      return <MotionPressable key={productKey(product)} disabled={!link} accessibilityRole={link?"button":undefined}
        testID={"journal-product-"+item.id+"-"+index}
        onPress={() => { if (link) router.push({pathname:"/place/[id]",params:{id:item.place_id,tab:"menu",dish:link}}); }}
        style={({pressed})=>({...(duo?{flex:1,minWidth:0}:{}),opacity:pressed?.86:1})}>
        <ProductArt visual={visual} uri={uri} height={duo?158:entries.length===1?151:106}
          badge={link?<Ico name="arrow-right" size={17} color={editorialColors.white}/>:null}>
          {contents}
        </ProductArt>
      </MotionPressable>;
    })}
  </View>;
}
