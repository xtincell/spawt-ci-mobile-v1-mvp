// « C'était plutôt… » : trois ambiances au plus, cochées dans l'avis (drapeau `beta-ambiances`).
// Vocabulaire commun : src/lib/ambiances.ts. Sélection = fond noir, liseré or, coche.

import { MotionPressable } from "../../motion";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "../primitives/Ico";
import { AMBIANCES_MAX_PAR_AVIS, AMBIANCES_VOTABLES, ambianceLabelKey, type AmbianceCode } from "../../lib/ambiances";

interface Props {
  /** Largeur disponible : trois colonnes. */
  width: number;
  value: readonly AmbianceCode[];
  disabled: boolean;
  onToggle: (code: AmbianceCode) => void;
}

export function AmbiancePicker({ width, value, disabled, onToggle }: Props) {
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const cell = Math.floor((width - 2 * spacing.sm) / 3);
  const full = value.length >= AMBIANCES_MAX_PAR_AVIS;
  return <View testID="review-ambiances" style={{ gap: spacing.sm }}>
    <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: spacing.sm }}>
      <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{t("betaAvis.ambiance_title")}</Text>
      <Text testID="review-ambiance-count" style={{ ...preset.small, color: colors.text.secondary }}>
        {t("betaAvis.ambiance_count", { count: value.length, max: AMBIANCES_MAX_PAR_AVIS })}
      </Text>
    </View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, paddingTop: spacing.xs }}>
      {AMBIANCES_VOTABLES.map(code => {
        const selected = value.includes(code);
        const blocked = disabled || (full && !selected);
        return <MotionPressable key={code} testID={`review-ambiance-${code}`} disabled={blocked} onPress={() => onToggle(code)}
          accessibilityRole="checkbox" accessibilityState={{ checked: selected, disabled: blocked }} accessibilityLabel={t(ambianceLabelKey(code))}
          style={({ pressed }) => ({ width: cell, minHeight: 52, paddingHorizontal: spacing.xs, paddingVertical: spacing.sm, borderRadius: radius.md,
            alignItems: "center", justifyContent: "center", borderWidth: selected ? 2 : 1,
            borderColor: selected ? colors.brand.primary : colors.border.hairline,
            backgroundColor: selected ? colors.surface.inverse : colors.surface.paper,
            opacity: blocked && !selected ? 0.5 : pressed ? 0.8 : 1 })}>
          <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", textAlign: "center", color: selected ? colors.text.inverse : colors.text.primary }}>
            {t(ambianceLabelKey(code))}
          </Text>
          {selected ? <View style={{ position: "absolute", top: -spacing.sm, right: -spacing.xs, width: 20, height: 20, borderRadius: radius.full,
            backgroundColor: colors.brand.primary, alignItems: "center", justifyContent: "center" }}>
            <Ico name="check" size={14} color={colors.text.onBrand} />
          </View> : null}
        </MotionPressable>;
      })}
    </View>
  </View>;
}
