import { useEffect, useRef } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { MotionView, useReducedMotion } from "../motion";
import { HomeModeIcon } from "./HomeModeIcon";

export type ModeKey = "suggestions" | "rapide" | "selections" | "duo" | "spots" | "spawters";
export const HOME_MODES = [
  "suggestions",
  "rapide",
  "selections",
  "duo",
  "spots",
] as const;

export const BETA_HOME_MODES = ["suggestions", "rapide", "selections", "spawters"] as const;

/** One discreet row; enlarged text can scroll horizontally instead of being clipped. */
export function ModeStories({
  selectedMode,
  onModePress,
  compact = false,
}: {
  selectedMode: ModeKey;
  onModePress: (mode: ModeKey) => void;
  compact?: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { width, height, fontScale } = useWindowDimensions();
  const short = compact && height < 760;
  const inset = width < 360 ? theme.spacing.sm : theme.spacing.base;
  const modes = compact ? BETA_HOME_MODES : HOME_MODES;
  const minWidth = compact ? (fontScale > 1 ? 90 * fontScale : 68) : fontScale > 1 ? 72 * fontScale : 58;
  const itemWidth = Math.max(minWidth, (width - 2 * inset) / modes.length);
  const row = useRef<ScrollView>(null);
  const previous = useRef(selectedMode);
  const reduced = useReducedMotion();
  useEffect(() => {
    const index = (modes as readonly ModeKey[]).indexOf(selectedMode);
    const changed = previous.current !== selectedMode;
    previous.current = selectedMode;
    if (index < 0) return;
    row.current?.scrollTo({
      x: Math.max(0, inset + index * itemWidth - (width - itemWidth) / 2),
      animated: changed && !reduced,
    });
  }, [selectedMode, itemWidth, width, inset, modes, reduced]);
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={t("home.selector_label")}
    >
      <ScrollView
        ref={row}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: inset, alignItems: "stretch" }}
      >
        {modes.map((mode) => {
          const active = selectedMode === mode;
          const title = compact ? t("betaHome.modes." + mode) : t(`home.selector.${mode}.title`);
          const subtitle = compact ? null : t(`home.selector.${mode}.subtitle`);
          return (
            <Pressable
              key={mode}
              testID={`home-mode-${mode}`}
              accessibilityRole="radio"
              aria-checked={active}
              accessibilityState={{ selected: active, checked: active }}
              accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
              onPress={() => {
                if (!active) onModePress(mode);
              }}
              style={({ pressed }) => ({
                width: itemWidth,
                minHeight: 44,
                alignItems: "center",
                gap: short ? 2 : 6,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              {/* Mode actif : disque vert dans un anneau doré, séparés par un filet clair (maquette).
                  L'anneau fait partie de la rangée : la liste défilante ne le rogne pas. */}
              <View
                testID={`home-mode-ring-${mode}`}
                style={{
                  width: short ? 34 : compact ? 40 : 52,
                  height: short ? 34 : compact ? 40 : 52,
                  padding: 2,
                  borderRadius: theme.radius.full,
                  borderWidth: 2,
                  borderColor: active ? theme.colors.brand.honey : "transparent",
                }}
              >
                <View
                  testID={`home-mode-disc-${mode}`}
                  style={{
                    flex: 1,
                    borderRadius: theme.radius.full,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: active
                      ? theme.colors.brand.deep
                      : theme.colors.surface.subtle,
                  }}
                >
                  {active ? (
                    <MotionView preset="pop"><HomeModeIcon mode={mode} active /></MotionView>
                  ) : <HomeModeIcon mode={mode} active={false} />}
                </View>
              </View>
              <View style={{ alignSelf: "stretch", alignItems: "center", gap: 2 }}>
                <Text
                  numberOfLines={compact ? 1 : undefined}
                  style={{
                    ...theme.typography.preset.caption,
                    textTransform: "none",
                    letterSpacing: 0,
                    ...(compact ? { fontSize: 11 } : {}),
                    fontFamily: theme.typography.preset.overline.fontFamily,
                    color: active ? theme.colors.brand.accent : theme.colors.text.primary,
                    textAlign: "center",
                  }}
                >
                  {compact && mode === "selections" && itemWidth < 88 * fontScale ? t("betaHome.shortSelections") : title}
                </Text>
                {subtitle ? <Text
                  style={{
                    ...theme.typography.preset.caption,
                    textTransform: "none",
                    letterSpacing: 0,
                    fontFamily: theme.typography.family.body,
                    color: theme.colors.text.secondary,
                    textAlign: "center",
                    maxWidth: itemWidth,
                  }}
                >
                  {subtitle}
                </Text> : null}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
