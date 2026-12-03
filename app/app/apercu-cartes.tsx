// Écran de capture, branche d'aperçu seulement (jamais livré) : le carrousel de l'accueil avec
// les vrais lieux de la base, sans compte. L'accueil exige un compte (route-guard) ; cet écran
// montre les mêmes composants (ModeHeader, HomeEditorial, HomePlaceCard) pour les captures.
// `spawt://apercu-cartes?bandeau=adresse` pose le bandeau sous l'adresse ; `&lieux=<id>,<id>` choisit les cartes.
// Comme l'accueil, il donne au carrousel le bas de la zone visible : la carte entière tient à l'écran.

import { useMemo, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTheme } from "../src/theme/ThemeProvider";
import { Masthead } from "../src/components/Masthead";
import { ModeHeader } from "../src/components/ModeHeader";
import { HomeEditorial } from "../src/components/HomeEditorial";
import { DEFAULT_BAND_PLACEMENT } from "../src/components/PracticalBand";
import { usePlaces } from "../src/lib/use-places";
import { useSpawterPosition } from "../src/lib/use-spawter-position";
import { rankPlaces, toPlaceWithSignals } from "../src/lib/matching";
import { partitionOpenFirst } from "../src/lib/opening-hours";
import { EMPTY_PALAIS } from "../src/data/seed/sample-spawter";

export default function ApercuCartes() {
  const { colors } = useTheme();
  const router = useRouter();
  const { bandeau, lieux } = useLocalSearchParams<{ bandeau?: string; lieux?: string }>();
  const chosen = (lieux ?? "").split(",").map((id) => id.trim()).filter(Boolean);
  const placement = bandeau === "adresse" || bandeau === "photo" ? bandeau : DEFAULT_BAND_PLACEMENT;
  const { places } = usePlaces();
  const position = useSpawterPosition();
  const panel = useRef<View>(null);
  const [viewportBottom, setViewportBottom] = useState<number | undefined>(undefined);
  const ranked = useMemo(() => {
    const ctx = { spawter_palais: EMPTY_PALAIS, spawter_lat: position.lat, spawter_lng: position.lng,
      visited_place_ids: new Set<string>(), saved_place_ids: new Set<string>(), now: new Date() };
    const all = partitionOpenFirst(rankPlaces(ctx, places.map(toPlaceWithSignals)), (item) => item.place.hours, ctx.now);
    if (!chosen.length) return all;
    return chosen.flatMap((id) => all.filter((item) => item.place.id === id));
  }, [places, position, lieux]);
  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.surface.inverse }}>
      <Masthead kicker="ÉDITION DU JOUR" city="Abidjan" />
      <View ref={panel} collapsable={false} style={{ flex: 1 }}
        onLayout={(e) => {
          const height = e.nativeEvent.layout.height;
          panel.current?.measureInWindow((_x, y) => { if (Number.isFinite(y) && height > 0) setViewportBottom(Math.round(y + height)); });
        }}>
        <ScrollView style={{ flex: 1, backgroundColor: colors.surface.subtle }}>
          <ModeHeader mode="suggestions" title="Où manger à Abidjan ?" />
          <View>
            {ranked.length > 0 ? (
              <HomeEditorial mode="suggestions" ranked={ranked} hasGps={position.source === "gps"} placement={placement}
                viewportBottom={viewportBottom}
                onPlacePress={(item, tab) => router.push({ pathname: "/place/[id]", params: { id: item.place.id, ...(tab ? { tab } : {}) } })} />
            ) : null}
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
