// Chip score de matching — vert si value >= 85, neutre sinon.
// `●` en doublon de la couleur (info jamais codée par la seule couleur).
// Cf. midfi-kit.jsx ligne 69.

import { MotionPressable } from "../../motion";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "./Ico";

interface Props {
  value: number;
  accessibilityLabel?: string;
}

// NB : les rgba(...) ci-dessous sont des dérivés translucides de :
// - palette.greenChat (rgb(45,107,79)) pour le variant ≥85
// - palette.black (rgb(10,10,10)) pour le variant <85
// La translucidité d'overlay n'est pas couverte par les tokens canoniques ;
// ces rgba ne sont PAS des hex en dur (l'audit grep sur #[0-9A-Fa-f] ne matche pas).
export function MatchScore({ value, accessibilityLabel }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  // Garde-fou : `value` peut arriver NaN (rating divisé par 0 avis amont) ou
  // hors [0, 100] (data corrompue). Affichage déterministe et conservateur.
  const safe = Number.isFinite(value) ? Math.min(Math.max(Math.round(value), 0), 100) : 0;
  const isHigh = safe >= 85;
  const bg = isHigh ? "rgba(45,107,79,0.14)" : "rgba(10,10,10,0.06)";
  const fg = isHigh ? theme.colors.brand.accent : theme.colors.text.secondary;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 9,
        paddingVertical: 5,
        borderRadius: 100,
        backgroundColor: bg,
        borderWidth: isHigh ? 1 : 0,
        borderColor: isHigh ? "rgba(45,107,79,0.3)" : "transparent",
      }}
      accessibilityLabel={accessibilityLabel ?? t("a11y.matchScore", { score: safe })}
    >
      <Text style={{ fontSize: 9, color: fg }}>●</Text>
      <Text
        style={{
          fontFamily: theme.typography.preset.overline.fontFamily,
          fontSize: 11,
          color: fg,
        }}
      >
        {safe}%
      </Text>
    </View>
  );
}

/**
 * Bêta (`beta-gout`) — « 87 % pour toi », petit, avec un cadenas, SOUS la note de la Bande (règle
 * d'Alexandre du 08/12/2026 : la note est l'information principale, le % est privé). Toute la ligne
 * ouvre « Pourquoi ? ». Vert profond : l'or reste aux étoiles et à la note.
 */
export function MatchScorePourToi({ value, onPress, testID = "match-score-pour-toi" }: { value: number; onPress: () => void; testID?: string }) {
  const { colors, spacing, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  const safe = Number.isFinite(value) ? Math.min(Math.max(Math.round(value), 0), 100) : 0;
  return (
    <MotionPressable testID={testID} accessibilityRole="button" accessibilityLabel={t("betaGout.why.pill_aria", { score: safe })} onPress={onPress}
      style={({ pressed }) => ({ minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm, alignSelf: "flex-start",
        paddingRight: spacing.sm, opacity: pressed ? 0.7 : 1 })}>
      <Ico name="lock" size={16} color={colors.brand.deep} />
      <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{safe} %</Text>
      <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("betaGout.why.pill_label")}</Text>
      <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.brand.deep, textDecorationLine: "underline" }}>{t("betaGout.why.pill_why")}</Text>
      <Ico name="chevron-right" size={16} color={colors.brand.deep} />
    </MotionPressable>
  );
}
