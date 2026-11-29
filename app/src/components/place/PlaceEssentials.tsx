import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import type { Place } from "../../types/place";
import { Ico } from "../primitives/Ico";
import { usePlaceFacts, type FactTone } from "./place-facts";

interface Props {
  place: Pick<Place, "name" | "location" | "hours">;
  /** Le repère de prix en deux morceaux (« Moins de » / « 10 000 ») ; `null` si aucun prix n'est connu. */
  price: { qualifier: string; amount: string } | null;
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
 * « L'essentiel » de la fiche (maquette validée) : le prix à gauche, puis le quartier,
 * les horaires et le trajet à droite, en paires « mot fort / précision ». Chaque ligne est
 * une cible de 48 px. Une donnée absente reste à sa place et invite à spawter.
 */
export function PlaceEssentials({ place, price, estimated, distanceKm, onOpenMap, onHours, onContributePrice }: Props) {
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
  const muted = price ? colors.text.secondary : colors.text.tertiary;

  const pricePanel = (
    <>
      {/* La mention (« Moins de », « Entre 10 000 et ») tient toujours sur une ligne. */}
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} testID="place-essentials-qualifier"
        style={{ ...preset.small, fontFamily: "Gotham-Medium", fontSize: 13, lineHeight: 16, color: muted }}>
        {price ? price.qualifier : t("place.budget_title")}
      </Text>
      <View style={{ flexDirection: "row", alignItems: "flex-end", columnGap: spacing.xs }}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          accessibilityLabel={price ? t("place.price_aria", { value: `${price.qualifier} ${price.amount} ${t("place.currency_short")}` }) : undefined}
          style={{ ...preset.h1, fontSize: price ? (narrow ? 24 : 28) : (narrow ? 17 : 20), lineHeight: price ? 30 : 24, letterSpacing: -0.3, flexShrink: 1, color: price ? colors.brand.deep : colors.text.tertiary }}
        >
          {price ? price.amount : t("place.budget_soon_amount")}
        </Text>
        {price ? (
          <Text style={{ ...preset.caption, fontFamily: "Gotham-Bold", fontSize: 12, lineHeight: 16, marginBottom: 4, color: colors.brand.accent }}>
            {t("place.currency_short")}
          </Text>
        ) : null}
      </View>
      <Text style={{ ...preset.small, lineHeight: 17, color: muted }}>
        {!price ? t("place.budget_soon_note") : t(estimated ? "place.budget_basis_estimated_short" : "place.budget_basis")}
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
      {price ? <View testID="place-essentials-price" style={panelStyle}>{pricePanel}</View> : (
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
