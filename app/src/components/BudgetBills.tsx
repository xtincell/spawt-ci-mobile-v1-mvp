import { Image, Text, View, type ImageSourcePropType } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import type { PriceRange } from "../types/place";
import { budgetLevelName, getPlaceBudgetTier, type BudgetLevel } from "../lib/format-price";

/** Les billets d'Alexandre (30/11/2026), recadrés à 120 px de haut ; leur largeur suit leur dessin. */
const BILLS: Record<BudgetLevel | "unknown", { source: ImageSourcePropType; ratio: number }> = {
  1: { source: require("../../assets/budget/budget-1.webp"), ratio: 222 / 120 },
  2: { source: require("../../assets/budget/budget-2.webp"), ratio: 151 / 120 },
  3: { source: require("../../assets/budget/budget-3.webp"), ratio: 144 / 120 },
  4: { source: require("../../assets/budget/budget-4.webp"), ratio: 183 / 120 },
  // Budget inconnu : le billet seul, grisé, à côté de l'invitation « À toi de le dire ».
  unknown: { source: require("../../assets/budget/budget-inconnu.webp"), ratio: 222 / 120 },
};

/**
 * Le budget en billets, à la place du montant : un billet (petit budget), deux (moyen),
 * trois (gros) ; la liasse attend un quatrième niveau. `null` : un billet grisé.
 * L'image est décorative : le libellé qui l'accompagne porte le sens.
 */
export function BudgetBills({ level, height = 26 }: { level: BudgetLevel | null; height?: number }) {
  const bill = BILLS[level ?? "unknown"];
  return (
    <Image
      testID={`budget-bills-${level ?? "inconnu"}`}
      accessible={false}
      source={bill.source}
      resizeMode="contain"
      style={{ height, width: Math.round(height * bill.ratio) }}
    />
  );
}

/** Le budget d'un lieu en une ligne (listes, cartes compactes) : ses billets et leur nom, ou l'invitation. */
export function BudgetTag({ price }: { price: PriceRange }) {
  const { t } = useTranslation();
  const { colors, typography: { preset } } = useTheme();
  const tier = getPlaceBudgetTier(price);
  const label = tier !== null ? budgetLevelName(tier, t) : t("place.band_invite");
  return (
    <View testID="budget-tag" accessible accessibilityLabel={t("place.price_aria", { value: label })}
      style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 24 }}>
      <BudgetBills level={tier} height={18} />
      <Text style={{ ...preset.small, fontFamily: "Gotham-Medium", fontSize: 12, lineHeight: 16, color: tier !== null ? colors.text.secondary : colors.brand.deep }}>{label}</Text>
    </View>
  );
}
