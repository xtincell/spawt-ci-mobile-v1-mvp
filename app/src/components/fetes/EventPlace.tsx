import { MotionPressable } from "../../motion";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { bandeNote, useBandeNote } from "../../lib/bande-note";
import type { HolidayEvent } from "../../lib/holiday-season";
import { haversineKm } from "../../lib/matching";
import { usePlaces } from "../../lib/use-places";
import { useSpawterPosition } from "../../lib/use-spawter-position";
import { PlaceFacts, PlaceSignature, print } from "../place/EditorialPlace";
import { Ico } from "../primitives/Ico";
import { useTheme } from "../../theme/ThemeProvider";

// Le billet appartient à la séance. La note, les horaires et le budget décrivent uniquement le lieu.
export function EventPlace({ event, open, reviews, directions }: {
  event: HolidayEvent;
  open: () => void;
  reviews: () => void;
  directions: () => void;
}) {
  const { t } = useTranslation();
  const { typography: { preset } } = useTheme();
  const { places } = usePlaces(!!event.place_id);
  const place = places.find(p => p.id === event.place_id);
  const rating = useBandeNote(place?.adn);
  const position = useSpawterPosition();
  const address = [...new Set([event.places.neighborhood, event.commune, event.places.city].filter(Boolean))].join(" · ");
  if (!place) {
    const style = { padding: 16, gap: 10, flexDirection: "row", alignItems: "center" } as const;
    const summary = <>
      <Ico name="pin" color={print.forest} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: "Fraunces-BoldItalic", fontSize: 22, lineHeight: 27, color: print.ink }}>{event.places.name}</Text>
        {address ? <Text style={{ ...preset.small, color: print.muted }}>{address}</Text> : null}
      </View>
    </>;
    if (!event.place_id) return <View style={style}>{summary}</View>;
    return <MotionPressable accessibilityRole="button" onPress={open} accessibilityLabel={t("holidays.place") + " · " + event.places.name}
      style={({ pressed }) => [style, { opacity: pressed ? .7 : 1 }]}>
      {summary}
      <Ico name="arrow-right" color={print.forest} />
    </MotionPressable>;
  }
  const note = rating ?? bandeNote(place.adn);
  const distance = position.source === "gps" ? haversineKm(
    position.lat, position.lng, place.location.lat, place.location.lng,
  ) : null;
  return <View style={{ paddingHorizontal: 16, paddingTop: 14, gap: 12 }}>
    <PlaceSignature place={place} onOpen={open} />
    <PlaceFacts place={place} score={note.rating} count={note.count} distanceKm={distance}
      onDetails={open} onReviews={reviews} onTrip={directions} />
  </View>;
}
