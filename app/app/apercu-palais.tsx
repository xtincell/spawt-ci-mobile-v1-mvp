// Écran de capture, branche d'aperçu seulement (jamais livré) : le Palais refait, sans compte.
// Le Palais exige un compte (route-guard) ; cet écran montre les mêmes sections (PalaisSections)
// pour un spawter d'exemple, avec les vrais lieux de la base pour ses envies et son coup de cœur.

import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../src/theme/ThemeProvider";
import { Masthead } from "../src/components/Masthead";
import { Ico } from "../src/components/primitives/Ico";
import { PalaisArchetype, PalaisCoeur, PalaisEnvies, PalaisHero, PalaisStade, PalaisTitres } from "../src/components/profile/PalaisSections";
import { usePlaces } from "../src/lib/use-places";

const LE_CHA = "ef8f3289-a9ca-56f0-899c-f95f93ee9c75";
const KAITEN = "a1000000-0000-4000-8000-000000000001";

export default function ApercuPalais() {
  const { colors, spacing, radius } = useTheme();
  const { places } = usePlaces();
  const envies = [LE_CHA, KAITEN].flatMap(id => places.filter(p => p.id === id));
  const noop = () => undefined;
  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.surface.inverse }}>
      <Masthead city="Abidjan" trailing={<View style={{ width: 40, height: 40, borderRadius: radius.full, backgroundColor: colors.text.secondary,
        alignItems: "center", justifyContent: "center" }}><Ico name="sliders" size={20} color={colors.text.inverse} /></View>} />
      <ScrollView style={{ backgroundColor: colors.surface.base }} contentContainerStyle={{ padding: spacing.base, gap: spacing.base }}>
        <PalaisHero name="Awa K." stade="touriste" neighborhood="Marcory" avatarUrl={null} onAvatarPress={noop}
          counts={[{ key: "spawts", value: 3, onPress: noop }, { key: "envies", value: envies.length, onPress: noop }, { key: "coeurs", value: 1, onPress: noop }]} />
        <PalaisStade stade="touriste" uniqueSpots={3} />
        <PalaisArchetype archetypeKey="gardien" />
        <PalaisEnvies places={envies} onOpen={noop} onAll={noop} />
        <PalaisCoeur current={{ place_id: LE_CHA, place_name: "Le Chā" }} onOpen={noop} onAll={noop} />
        <PalaisTitres stade="touriste" displayedTitleKey="title.touriste" onSetDisplayed={noop} />
      </ScrollView>
    </SafeAreaView>
  );
}
