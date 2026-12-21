import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { portalSelection } from "../data/portal-selection";
import type { Place } from "../types/place";
import { useTheme } from "../theme/ThemeProvider";
import { EditorialArtwork } from "./EditorialArtwork";
import { menuCoverPhoto } from "./place/place-menu-photos";

interface Props {
  place: Pick<Place, "id" | "location" | "cover_photo_url" | "gallery_urls">;
  index: number;
  width: number;
  height: number;
  insetTop: number;
}

/** La photo de la fiche, sa galerie, puis les visuels locaux rattachés au même identifiant. */
export function HomePlaceCover({ place, index, width, height, insetTop }: Props) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState<string[]>([]);
  const [loadedUri, setLoadedUri] = useState<string>();
  const uri = [place.cover_photo_url, ...(place.gallery_urls ?? [])]
    .map(url => url?.trim())
    .find(url => url && /^https?:\/\//i.test(url) && !failed.includes(url));
  const local = portalSelection.find(row => row.id === place.id);
  const portal = !failed.includes("portal") && local;
  const source = uri ? { uri } : portal ? portal.photo : !failed.includes("menu") && menuCoverPhoto(place.id, []);
  const scene = { index, width, height, insetTop, location: place.location };
  if (!source) return <EditorialArtwork scene={scene} />;

  const key = uri || (portal ? "portal" : "menu");
  // L'enseigne DipnDip est un lettrage sur fond transparent.
  const sign = !uri && portal && portal.name === "DipnDip";
  return (
    <View style={sign ? {
      flex: 1, paddingTop: insetTop, paddingBottom: 26, paddingHorizontal: 24, backgroundColor: colors.surface.paper,
    } : { flex: 1 }}>
      {/* Une requête lente peut rester longtemps sans déclencher onError. */}
      {uri && loadedUri !== uri ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <EditorialArtwork scene={scene} />
        </View>
      ) : null}
      <Image key={key} testID="home-place-photo" source={source} accessible={false} resizeMode={sign ? "contain" : "cover"}
        fadeDuration={0} onLoad={() => setLoadedUri(uri)}
        onError={() => setFailed(previous => [...previous, key])} style={{ width: "100%", height: "100%" }} />
    </View>
  );
}
