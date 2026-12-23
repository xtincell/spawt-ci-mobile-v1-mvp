// Story 4.1 — GuetIndicator (visibilité du mécanisme Le Guet).
// PRD §7.1 + UX spec §1304-1310 — "Le Chat fait le guet chez X…"
// Voix neutre complice (pas calibré stade — c'est un feedback fonctionnel, pas narratif).

import { Animated, Text } from "react-native";
import { useTranslation } from "react-i18next";

import { MotionView } from "../motion";
import { useTheme } from "../theme/ThemeProvider";
import { useIndicatorPulse } from "./useIndicatorPulse";

export interface GuetIndicatorPlace {
  id: string;
  name: string;
}

interface Props {
  place: GuetIndicatorPlace | null;
  position?: "top" | "bottom";
}

export function GuetIndicator({ place, position = "bottom" }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const pulse = useIndicatorPulse(place?.id);

  if (!place) return null;

  const label = t("guet.indicator_label", { place_name: place.name });

  return (
    <MotionView
      preset="fade"
      replayKey={place.id}
      accessibilityRole="text"
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
      pointerEvents="none"
      style={{
        position: "absolute",
        left: theme.spacing.base,
        right: theme.spacing.base,
        [position]: theme.spacing.lg,
        flexDirection: "row",
        alignItems: "center",
        gap: theme.spacing.sm,
        paddingHorizontal: theme.spacing.base,
        paddingVertical: theme.spacing.sm,
        borderRadius: theme.radius.md,
        backgroundColor: theme.colors.surface.inverse,
        ...theme.elevation.md,
      }}
    >
      <Animated.View
        style={[
          {
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: theme.colors.state.success,
          },
          { opacity: pulse, transform: [{ scale: pulse.interpolate({ inputRange: [0.68, 1], outputRange: [0.85, 1] }) }] },
        ]}
      />
      <Text
        numberOfLines={1}
        ellipsizeMode="tail"
        style={{
          ...theme.typography.preset.small,
          color: theme.colors.text.inverse,
          flex: 1,
        }}
      >
        {label}
      </Text>
    </MotionView>
  );
}
