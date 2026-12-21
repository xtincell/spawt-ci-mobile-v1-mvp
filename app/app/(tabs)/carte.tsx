import { SpotsMap } from "../../src/components/SpotsMap";
import { PlaceItinerary } from "../../src/components/place/PlaceItinerary";
import { BETA_FICHE_FLAG } from "../../src/lib/fiche-fraiche";
import { useFlag } from "../../src/store/feature-flags";

import { useLocalSearchParams } from "expo-router";
import type { MapSearchParams } from "../../src/lib/spots-map";

export default function CarteScreen() {
  const { lieu, mode, ...search } = useLocalSearchParams<MapSearchParams & { lieu?: string; mode?: string }>();
  // Bêta 1 (fiche fraîche) : « Itinéraire » de la fiche ouvre la Carte en mode itinéraire.
  const itinerary = useFlag(BETA_FICHE_FLAG);
  if (itinerary && mode === "itineraire" && lieu) return <PlaceItinerary key={lieu} placeId={lieu} />;
  const key = JSON.stringify([lieu, search.q, search.filters, search.places, search.dishIds, search.specialty, search.commune]);
  return <SpotsMap key={key} focusId={lieu} initialSearch={search} />;
}
