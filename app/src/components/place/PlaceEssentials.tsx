import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import type { Place } from "../../types/place";
import { budgetLevelName, type PlaceBudgetTier } from "../../lib/format-price";
import { BudgetBills } from "../BudgetBills";
import { Ico } from "../primitives/Ico";
import { usePlaceFacts, type FactTone } from "./place-facts";

interface Props {
  place: Pick<Place, "name" | "location" | "hours">;
  /** Le niveau de budget (un, deux ou trois billets) ; `null` si aucun prix n'est connu. */
  tier: PlaceBudgetTier | null;
  /** Le prix vient d'une estimation d'après la carte, pas d'un relevé. */
  estimated: boolean;
  /** Distance depuis la position GPS du spawter ; `null` sans vraie position. */
  distanceKm: number | null;
  /** Ouvre la carte SPAWT sur le lieu ; absent si le lieu n'a ni repère ni adresse. */
  onOpenMap?: (() => void) | undefined;
  onHours: () => void;
  /** Le prix manque : spawter le lieu est la façon de le renseigner. */
  onContributePrice: () => void;
}

/**
 * « L'essentiel » de la fiche (maquette validée) : le budget en billets à gauche, puis le quartier,
 * les horaires et le trajet à droite, en paires « mot fort / précision ». Chaque ligne est
 * une cible de 48 px. Une donnée absente reste à sa place et invite à spawter.
 */
export function PlaceEssentials({ place, tier, estimated, distanceKm, onOpenMap, onHours, onContributePrice }: Props) {
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  const facts = usePlaceFacts(place, distanceKm, { detailed: true });
  // Écran étroit (320 px) : le panneau du prix prend un peu plus de place, les chevrons s'effacent.
  const narrow = useWindowDimensions().width < 360;
  const tone = (kind: FactTone, part: "icon" | "main" | "sub") => {
    if (kind === "soon") return colors.text.tertiary;
    if (kind === "open" && part !== "sub") return colors.state.success;
    if (kind === "closed" && part !== "sub") return colors.state.closed;
    return part === "main" ? colors.brand.deep : part === "icon" ? colors.brand.accent : colors.text.secondary;
  };
  const muted = tier !== null ? colors.text.secondary : colors.text.tertiary;
  const level = tier !== null ? budgetLevelName(tier, t) : null;

  // Le budget se lit en billets, plus en montants : un, deux ou trois billets et leur nom.
  const pricePanel = (
    <>
      <BudgetBills level={tier} height={narrow ? 28 : 32} />
      <Text
        testID="place-essentials-level"
        accessibilityLabel={t("place.price_aria", { value: level ?? t("place.band_invite") })}
        style={{ ...preset.body, fontFamily: "Gotham-Bold", fontSize: narrow ? 14 : 15, lineHeight: 19, color: colors.brand.deep }}
      >
        {level ?? t("place.band_invite")}
      </Text>
      <Text style={{ ...preset.small, lineHeight: 17, color: muted }}>
        {level === null ? t("place.budget_soon_note") : t(estimated ? "place.budget_basis_estimated_short" : "place.budget_basis")}
      </Text>
    </>
  );
  const panelStyle = {
    maxWidth: narrow ? "48%" : "44%", flexShrink: 0, justifyContent: "center", gap: 6, paddingVertical: spacing.base, paddingHorizontal: narrow ? spacing.md : 14,
    backgroundColor: colors.surface.subtle, borderRightWidth: 1, borderRightColor: colors.border.hairline,
  } as const;

  return (
    <View
      testID="place-essentials"
      accessibilityLabel={t("place.essentials_label", { name: place.name })}
      style={{
        flexDirection: "row", alignItems: "stretch", overflow: "hidden",
        borderWidth: 1, borderColor: colors.border.hairline, borderRadius: radius.lg, backgroundColor: colors.surface.paper,
      }}
    >
      {tier !== null ? <View testID="place-essentials-price" style={panelStyle}>{pricePanel}</View> : (
        <Pressable testID="place-contribute-budget" accessibilityRole="button" onPress={onContributePrice}
          style={({ pressed }) => ({ ...panelStyle, opacity: pressed ? 0.8 : 1 })}>
          {pricePanel}
        </Pressable>
      )}

      <View style={{ flex: 1, minWidth: 0 }}>
        {facts.map((fact, index) => {
          const onPress = fact.key === "hours" ? onHours : onOpenMap;
          const row = (
            <>
              <Ico name={fact.icon} size={18} color={tone(fact.tone, "icon")} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ ...preset.body, fontFamily: "Gotham-Bold", lineHeight: 18, color: tone(fact.tone, "main") }}>{fact.main}</Text>
                {fact.sub ? <Text numberOfLines={1} style={{ ...preset.small, fontSize: 13, lineHeight: 17, color: tone(fact.tone, "sub") }}>{fact.sub}</Text> : null}
              </View>
              {onPress && !narrow ? <Ico name="chevron-right" size={16} color={colors.text.tertiary} /> : null}
            </>
          );
          const rowStyle = {
            flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 48,
            paddingVertical: 7, paddingLeft: spacing.md, paddingRight: spacing.sm,
            borderTopWidth: index ? 1 : 0, borderTopColor: colors.border.hairline,
          } as const;
          const spoken = [fact.main, fact.sub].filter(Boolean).join(" ");
          return onPress ? (
            <Pressable
              key={fact.key}
              testID={fact.key === "area" ? "place-open-internal-map" : `place-essentials-${fact.key}`}
              accessibilityRole="button"
              accessibilityLabel={fact.key === "area" ? `${spoken}. ${t("place.internal_map")}` : spoken}
              onPress={onPress}
              style={({ pressed }) => ({ ...rowStyle, opacity: pressed ? 0.7 : 1 })}
            >
              {row}
            </Pressable>
          ) : (
            <View key={fact.key} testID={`place-essentials-${fact.key}`} accessible accessibilityLabel={spoken} style={rowStyle}>{row}</View>
          );
        })}
      </View>
    </View>
  );
}
