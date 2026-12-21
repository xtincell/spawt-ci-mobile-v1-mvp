import { useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, Animated, Image, Linking, Platform, Pressable, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";
import type { PlaceWithAdn } from "../lib/data-source";
import type { DishPin } from "../lib/spots-map";
import { hasPlaceCoordinates } from "../lib/place-discovery";
import { placeDisplayName } from "../lib/place-name";
import { portalSelection } from "../data/portal-selection";
import { openingStatus, formatHour } from "../lib/opening-status";
import { getBudgetTierLabel, getPlaceBudgetTier, formatXofAmount } from "../lib/format-price";
import { directionsUrl } from "../lib/fiche-fraiche";
import { travelEstimate } from "../lib/travel-estimate";
import { haversineKm } from "../lib/matching";
import type { SpawterPosition } from "../lib/use-spawter-position";
import { useTheme } from "../theme/ThemeProvider";
import { OutingActions } from "./OutingActions";
import { BudgetBills } from "./BudgetBills";
import { Ico, type IconName } from "./primitives/Ico";
import { useReducedMotion } from "./GoutSheet";
import { DishVisualImage } from "./DishVisual";
import { dishVisual } from "../lib/dish-visual";

export function MapReveal({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) { progress.setValue(1); return; }
    const animation = Animated.timing(progress, { toValue: 1, duration: 180, useNativeDriver: Platform.OS !== "web" });
    animation.start();
    return () => animation.stop();
  }, [progress, reduced]);
  return <Animated.View style={{ opacity: progress, transform: [{ translateY: progress.interpolate({
    inputRange: [0, 1], outputRange: [12, 0],
  }) }] }}>{children}</Animated.View>;
}

interface CardProps {
  place: PlaceWithAdn;
  now: Date;
  position: SpawterPosition;
  rating: string;
  explored: boolean;
  selected: boolean;
  products: DishPin[];
  productKey: string | undefined;
  onProduct: (key: string) => void;
  onOpen: (dish?: DishPin) => void;
  onPin?: () => void;
  onClose?: () => void;
  onNext?: () => void;
}

export function SpotsMapCard({ place, now, position, explored, rating, selected, products, productKey,
  onProduct, onOpen, onClose, onPin, onNext }: CardProps) {
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  const [loaded, setLoaded] = useState<string | null>(null);
  const name = placeDisplayName(place);
  const index = Math.max(0, products.findIndex(d => d.key === productKey));
  const product = products[index];
  const picture = product && dishVisual(place.id,product);
  const nextDish = products[(index + 1) % products.length];
  const local = portalSelection.find(row => row.id === place.id)?.photo;
  const photo = product?.photoUrl || (!local ? place.cover_photo_url : null);
  const price = formatXofAmount(product?.price);
  const budget = place.price ? getPlaceBudgetTier(place.price) : null;
  const status = openingStatus(place.hours, now);
  const opening = status.state === "open" ? t("cartePlus.until", { hour: formatHour(status.until) })
    : status.state === "closed" ? t("place.fact_closed") : t("cartePlus.noHours");
  const destination = hasPlaceCoordinates(place) ? place.location : null;
  const travel = destination && position.source === "gps"
    ? travelEstimate(haversineKm(position.lat, position.lng, destination.lat, destination.lng)) : null;
  const trip = travel && travel.mode !== "direct" ? t("cartePlus.minutes", { count: travel.minutes }) : t("cartePlus.go");
  const runTrip = () => {
    if (destination) void Linking.openURL(directionsUrl(destination)).catch(() => Alert.alert(t("cartePlus.tripError")));
  };
  const ink = colors.brand.deep;
  const compact = { ...preset.small, fontFamily: "Gotham-Medium", color: ink };
  const icon = (id: string, label: string, pictogram: IconName, onPress: () => void) => (
    <Pressable testID={id} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => ({ width: 44, height: 44, alignItems: "center", justifyContent: "center",
        borderRadius: radius.full, backgroundColor: pressed ? colors.surface.subtle : colors.surface.editorial })}>
      <Ico name={pictogram} color={ink} size={20} />
    </Pressable>
  );
  const caption = { ...compact, color: colors.text.inverse };
  const openDish = () => onOpen(product);
  const openVenue = () => onOpen();
  const fill = {position:"absolute" as const, top:0,bottom:0,left:0,right:0};
  return <View testID={onClose ? "carte-selected-place" : "carte-row-" + place.id}
    style={{ borderRadius: radius.card, overflow:"hidden", borderWidth: selected ? 2 : 1,
      borderColor: selected ? colors.brand.honey : colors.border.hairline, backgroundColor: colors.surface.raised }}>
    <View style={{ flexDirection: "row", minHeight:180 }}>
      <View style={{ flex:1, backgroundColor:ink, overflow:"hidden" }}>
        <Pressable testID={"carte-photo-" + place.id} onPress={openDish} accessibilityRole="button"
          accessibilityLabel={product ? t("cartePlus.openDish", {name:product.name}) : t("rapide.card_open_aria",{name})}
          style={({pressed})=>({flex:1,justifyContent:"flex-end",paddingHorizontal:12,paddingTop:64,paddingBottom:23,opacity:pressed?.78:1})}>
          {picture ? <DishVisualImage image={picture} style={fill} small/> : local ?
            <Image accessible={false} source={local} resizeMode="cover" style={fill}/> :
            <View style={{...fill,alignItems:"center",paddingTop:28}}><Ico name={product?"bowl":"pin"} color={colors.brand.honey} size={32}/></View>}
          {!picture && photo && <Image key={photo} source={{ uri: photo }} accessible={false} onLoad={() => setLoaded(photo)}
            style={{ ...fill, opacity: loaded === photo ? 1 : 0 }} resizeMode="cover" />}
          <LinearGradient colors={["transparent","rgba(2,23,15,.82)","rgba(2,23,15,.94)","transparent"]} locations={[0,.69,.91,1]} style={fill}/>
          <Text style={{...preset.h2,fontSize:18,lineHeight:21,color:colors.text.inverse}} numberOfLines={3}>{product?.name??name}</Text>
          {product?<Text style={{...caption,color:colors.brand.honey,fontFamily:"Gotham-Bold",fontSize:14,marginTop:6}}>{price ? t("outings.price", { price }) : t("outings.price_unknown")}</Text>
           : explored?<Text style={caption}>{t("carte.explored")}</Text>:null}
          {!picture && product && !product.photoUrl && (local || (photo && loaded === photo)) &&
            <Text style={{ ...caption, fontSize: 10, position: "absolute", bottom: 0, right: 0,paddingHorizontal:6,
              backgroundColor: colors.overlay.glass }}>{t("cartePlus.venue")}</Text>}
        </Pressable>
        {(!product || product.published) && <View style={{position:"absolute",top:8,right:8}}>
          <OutingActions onHomeCard placeId={place.id} name={product?.name ?? name}
            {...(product?.published ? { dish: product.published } : {})} />
        </View>}
      </View>
      <View style={{flex:1}}>
        <View style={{paddingHorizontal:10,paddingTop:6,gap:5}}>
          <View style={{flexDirection:"row",alignItems:"center"}}>
            <View style={{flex:1}}>
              {onPin ? icon("carte-pin-"+place.id,t("cartePlus.locate",{name}),"pin",onPin)
               : onNext ? icon("carte-neighbour",t("cartePlus.next"),"chevron-right",onNext)
               : <Ico name="pin" color={ink} size={18}/>}
            </View>
            {onClose && icon("carte-close-selected",t("carte.dismiss_preview"),"close",onClose)}
          </View>
          <Pressable accessibilityRole="button" testID={"carte-identity-"+place.id} onPress={openVenue} style={{minHeight:44,justifyContent:"center",gap:4}}>
            <Text style={{...preset.h3,color:ink}} numberOfLines={3}>{name}</Text>
            <Text style={{...preset.small,color:colors.text.secondary}} numberOfLines={2}>
              {[place.location?.neighborhood,!destination&&t("place.location_pending")].filter(Boolean).join(" · ")}
            </Text>
          </Pressable>
          <View style={{borderTopWidth:1,borderTopColor:colors.border.hairline,flexDirection:"row",alignItems:"center",paddingTop:8,gap:5}}>
            <Ico name="star" color={colors.text.score} size={16} filled={!!rating}/>
            <Text style={{...compact,flex:1}}>{rating||"—"}</Text>
            <View accessible accessibilityLabel={getBudgetTierLabel(budget,t)}><BudgetBills level={budget} height={17}/></View>
          </View>
          <View style={{flexDirection:"row",alignItems:"center",gap:4,paddingBottom:6}}>
            <Text style={{...preset.small,fontSize:11,flex:1,color:status.state==="closed"?colors.state.closed:ink}}>{opening}</Text>
            {destination?<Pressable testID={"carte-trip-"+place.id} accessibilityRole="button"
              accessibilityLabel={t("cartePlus.directions",{name})} onPress={runTrip}
              style={{minWidth:46,minHeight:44,alignItems:"center",justifyContent:"center"}}>
              <Ico name={travel?.mode==="walk"?"walk":"car"} color={ink} size={16}/>
              <Text style={{...compact,fontSize:11}}>{trip}</Text>
            </Pressable>:null}
          </View>
        </View>
        {products.length>1&&nextDish&&<Pressable testID={"carte-dish-next-"+place.id} accessibilityRole="button"
          onPress={()=>onProduct(nextDish.key)} style={{minHeight:44,flexDirection:"row",alignItems:"center",paddingHorizontal:10,gap:6,backgroundColor:colors.surface.subtle}}>
          <Text numberOfLines={2} style={{...compact,flex:1}}>{t("cartePlus.nextDish",{name:nextDish.name})}</Text>
          <Text style={compact}>{index+1}/{products.length}</Text>
        </Pressable>}
      </View>
    </View>
    <View style={{flexDirection:"row",alignItems:"center",padding:10,gap:6}}>
      <Pressable testID={onClose?"carte-open-selected":"carte-open-"+place.id} accessibilityRole="button"
        accessibilityLabel={t("rapide.card_open_aria",{name})} onPress={openVenue}
        style={{backgroundColor:product?colors.surface.subtle:ink,minHeight:46,borderRadius:radius.full,flex:1,alignItems:"center",justifyContent:"center"}}>
        <Text style={product?compact:caption}>{product?t("cartePlus.venue"):t("carte.open_place")}</Text>
      </Pressable>
      {!!product&&<Pressable testID={"carte-open-dish-"+place.id} accessibilityRole="button" onPress={openDish}
        accessibilityLabel={t("cartePlus.openDish",{name:product.name})}
        style={{backgroundColor:ink,minHeight:46,borderRadius:radius.full,flex:1,flexDirection:"row",gap:6,alignItems:"center",justifyContent:"center"}}>
        <Text style={caption}>{t("cartePlus.dish")}</Text><Ico name="arrow-right" color={colors.brand.honey} size={16}/>
      </Pressable>}
    </View>
  </View>;
}
