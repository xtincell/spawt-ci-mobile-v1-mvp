import { useEffect, useRef, useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import type { Place } from "../../types/place";
import { isSupabaseConfigured } from "../../lib/data-source";
import { mokaSays } from "../../lib/moka-says";
import review from "../../data/le-cha-review.json";
import { usePlaceCoupDeCoeur } from "../CoupDeCoeurButton";
import { Ico } from "../primitives/Ico";

/** L'initiale d'un lieu, sans son article : « Le Chā » → C, « L’Atelier » → A. */
export function placeInitial(name: string): string {
  return name.trim().replace(/^(?:les|le|la)\s+|^l[’']\s*/i, "").charAt(0).toUpperCase();
}

/**
 * Le macaron rond de l'enseigne : logo du lieu, à défaut son enseigne, à défaut son initiale.
 * Même gabarit pour tous les lieux, sur la carte de l'accueil comme sur la fiche.
 */
export function PlaceMacaron({ place, size = 72 }: { place: Pick<Place, "id" | "name" | "logo_url" | "signage_url">; size?: number }) {
  const { colors, elevation, typography: { preset } } = useTheme();
  const [attempt, setAttempt] = useState(0);
  const known = place.id === review.placeId;
  const sources = [
    place.logo_url ? { source: { uri: place.logo_url }, sign: false } : null,
    known ? { source: require("../../../assets/editorial/le-cha-logo-profil.webp"), sign: false } : null,
    place.signage_url ? { source: { uri: place.signage_url }, sign: true } : null,
  ].filter((item) => item != null);
  const photo = sources[attempt];
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      testID="place-macaron"
      style={{
        width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor: colors.surface.paper,
        backgroundColor: photo ? colors.surface.raised : colors.brand.deep, ...elevation.sm,
      }}
    >
      <View style={{ flex: 1, borderRadius: size / 2, overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
        {photo ? (
          <Image
            accessible={false}
            source={photo.source}
            resizeMode="cover"
            onError={() => setAttempt((n) => n + 1)}
            style={{ width: "100%", height: "100%", transform: [{ scale: photo.sign ? 1.55 : 1 }] }}
          />
        ) : (
          <Text testID="place-macaron-initial" style={{ ...preset.h1, fontSize: Math.round(size * 0.42), lineHeight: Math.round(size * 0.5), color: colors.brand.honey }}>
            {placeInitial(place.name)}
          </Text>
        )}
      </View>
    </View>
  );
}

/**
 * Le coup de cœur du mois, en pastille sur le bord du macaron. Même quota et mêmes appels
 * que le bouton d'origine (`usePlaceCoupDeCoeur`) ; chaque toucher reçoit une réponse de Moka.
 */
export function MacaronHeart({ placeId, name }: { placeId: string; name: string }) {
  const { t } = useTranslation();
  const { colors, elevation } = useTheme();
  const heart = usePlaceCoupDeCoeur(placeId);
  const asked = useRef<{ given: boolean } | null>(null);
  useEffect(() => {
    const before = asked.current;
    if (!before || heart.busy) return;
    asked.current = null;
    if (heart.given !== before.given) {
      mokaSays(heart.given ? t("moka.heart_given", { name }) : t("moka.heart_removed"), heart.given ? "coupdecoeur" : "curieux");
    } else if (heart.feedback) {
      // Quota du mois épuisé, erreur réseau : la raison telle que le serveur l'a donnée.
      mokaSays(heart.feedback, "bof");
    }
  }, [heart.busy, heart.given, heart.feedback, name, t]);
  if (!isSupabaseConfigured) return null;
  const ready = heart.connu && !heart.busy;
  return (
    <Pressable
      testID="macaron-heart"
      accessibilityRole="button"
      accessibilityLabel={t(heart.given ? "place.macaron_heart_remove" : "place.macaron_heart_give", { name })}
      accessibilityState={{ selected: heart.given, busy: heart.busy, disabled: !ready }}
      disabled={!ready}
      hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
      onPress={() => {
        asked.current = { given: heart.given };
        void heart.onPress();
      }}
      style={({ pressed }) => ({
        width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center",
        borderWidth: 2, borderColor: colors.surface.paper,
        backgroundColor: heart.given ? colors.state.danger : colors.surface.editorial,
        opacity: !heart.connu ? 0.55 : pressed ? 0.8 : 1,
        ...elevation.sm,
      })}
    >
      <Ico name="heart" size={18} filled={heart.given} color={heart.given ? colors.text.inverse : colors.state.danger} />
    </Pressable>
  );
}
