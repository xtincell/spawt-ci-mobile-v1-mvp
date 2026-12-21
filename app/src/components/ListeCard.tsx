import { View } from "react-native";
import { useTranslation } from "react-i18next";
import type { PlaceWithAdn } from "../lib/data-source";
import type { PlaceActivityFlags } from "../lib/place-activity";
import { useBandeNote } from "../lib/bande-note";
import { PlaceListRow } from "./PlaceListRow";

interface Props {
  place: PlaceWithAdn;
  onPress: () => void;
  buttonOnly?: boolean;
  rank?: string;
  /** Si fourni, affiche un bouton "retirer des favoris" à droite. */
  onUnsave?: () => void;
  /** Pastille « Promo » / « Événement » (0049/0050) — chargée par LOT côté
   *  feed (flag `evenements-promos`). Absente → carte strictement identique. */
  activity?: PlaceActivityFlags | undefined;
}


export function ListeCard({place, rank, onPress, onUnsave, activity}:Props) {
  const {t}=useTranslation();
  const bande=useBandeNote(place.adn);
  const cuisine=place.cuisine[0];
  const detail = cuisine && cuisine!=="autre" ? t("cuisine."+cuisine,{defaultValue:cuisine.replace(/_/g," ")}) : undefined;
  return <View style={{paddingHorizontal:16,paddingVertical:6}}>
    <PlaceListRow testID={"liste-card-"+place.id} place={place} rank={rank}
      count={bande?.count??place.adn.total_reviews} score={bande?bande.rating:place.rating_display}
      detail={detail} scoreTestID={"liste-score-"+place.id} activity={activity} onPress={onPress} onUnsave={onUnsave}/>
  </View>;
}
