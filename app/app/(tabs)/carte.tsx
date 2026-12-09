import { SpotsMap } from "../../src/components/SpotsMap";
import { PlaceItinerary } from "../../src/components/place/PlaceItinerary";
import { BETA_FICHE_FLAG } from "../../src/lib/fiche-fraiche";
import { useFlag } from "../../src/store/feature-flags";

import { useLocalSearchParams } from "expo-router";

export default function CarteScreen() {
  const { lieu, mode } = useLocalSearchParams<{ lieu?: string; mode?: string }>();
  // Bêta 1 (fiche fraîche) : « Itinéraire » de la fiche ouvre la Carte en mode itinéraire.
  const itinerary = useFlag(BETA_FICHE_FLAG);
  if (itinerary && mode === "itineraire" && lieu) return <PlaceItinerary key={lieu} placeId={lieu} />;
  return <SpotsMap key={lieu ?? "all"} focusId={lieu} />;
}
