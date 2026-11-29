// Bandeau du haut de l'app, tel que la maquette validée le montre : fond noir, logo clair,
// ville, et sur l'accueil « ÉDITION DU JOUR » en doré avec la date.
// Il se pose sous la barre d'état, que l'écran peint en noir lui aussi (SafeAreaView) :
// les pictos d'état y sont clairs (voir la règle dans app/_layout.tsx).

import type { ReactNode } from "react";
import { Image, Text, View, useWindowDimensions } from "react-native";
import { useTheme } from "../theme/ThemeProvider";

interface Props {
  /** Override (testing). Défaut: now(). */
  date?: Date;
  /** Mention dorée au-dessus de la date. Sans elle, le bandeau ne porte pas de date (fiche d'un lieu). */
  kicker?: string;
  /** La ville, après le logo. */
  city?: string | undefined;
  /** Commande à droite du bandeau (la recherche, sur l'accueil). */
  trailing?: ReactNode;
}

const FR_DATE_FORMATTER = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
});
const FR_COMPACT_DATE = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });

export const MASTHEAD_HEIGHT = 52;

export function Masthead({ date, kicker, city, trailing }: Props) {
  const { colors, spacing, typography: { preset } } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const room = width / Math.max(1, fontScale);
  const dated = Boolean(kicker);
  const shortDate = room < 360;
  // La ville cède la place à la date quand l'écran est étroit.
  const showCity = Boolean(city) && (!dated || room >= 380);
  const editionDate = date ?? new Date();
  const formatted = FR_DATE_FORMATTER.format(editionDate);
  return (
    <View
      testID="masthead"
      style={{
        minHeight: MASTHEAD_HEIGHT,
        paddingHorizontal: spacing.base,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: spacing.md,
        backgroundColor: colors.surface.inverse,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 0 }}>
        <Image
          accessibilityRole="header"
          accessibilityLabel="Spawt"
          source={require("../../assets/brand/logo-horizontal-dark.webp")}
          resizeMode="contain"
          style={{ width: 92, height: 38 }}
        />
        {showCity ? (
          <>
            <View style={{ width: 1, height: 17, backgroundColor: colors.text.tertiary }} />
            <Text numberOfLines={1} style={{ ...preset.small, fontFamily: "Gotham-Medium", fontSize: 13, lineHeight: 16, color: colors.text.inverse }}>
              {city}
            </Text>
          </>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, flexShrink: 1 }}>
        {dated ? (
          <View style={{ alignItems: "flex-end", flexShrink: 1, gap: 2 }}>
            {!shortDate ? (
              <Text numberOfLines={1} style={{ ...preset.overline, lineHeight: 12, color: colors.brand.honey }}>
                {kicker}
              </Text>
            ) : null}
            <Text
              numberOfLines={1}
              accessibilityLabel={formatted}
              style={{ ...preset.small, fontFamily: "Gotham-Medium", lineHeight: 15, color: colors.text.inverse, opacity: 0.85 }}
            >
              {shortDate ? FR_COMPACT_DATE.format(editionDate) : formatted}
            </Text>
          </View>
        ) : null}
        {trailing}
      </View>
    </View>
  );
}
