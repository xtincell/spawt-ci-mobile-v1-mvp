import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/ThemeProvider";
import { CatMark } from "./brand/CatMark";
import { useReducedMotion } from "./GoutSheet";
import { currentMokaDock, onMokaDock, onMokaSays, type MokaLine } from "../lib/moka-says";

/** Temps de lecture d'une phrase courte, repris de la maquette validée. */
const VISIBLE_MS = 3400;

/**
 * La bulle de Moka : il apparaît au-dessus de la barre du bas, dit une phrase, puis s'efface.
 * Monté une seule fois à la racine ; ne capte aucun toucher.
 */
export function MokaSays() {
  const reduced = useReducedMotion();
  const { colors, spacing, radius, elevation, typography: { preset } } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [line, setLine] = useState<MokaLine | null>(null);
  const [dock, setDock] = useState(currentMokaDock);
  const shown = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => onMokaDock(setDock), []);
  useEffect(() => {
    const stop = onMokaSays((next) => {
      setLine(next);
      AccessibilityInfo.announceForAccessibility(next.text);
    });
    return () => {
      stop();
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  useEffect(() => {
    if (!line) return;
    if (timer.current) clearTimeout(timer.current);
    shown.setValue(reduced ? 1 : 0);
    if(!reduced) Animated.spring(shown, { toValue: 1, useNativeDriver: true, friction: 7, tension: 90 }).start();
    timer.current = setTimeout(() => {
      Animated.timing(shown, { toValue: 0, duration: reduced ? 0 : 180, useNativeDriver: true }).start(({ finished }) => {
        if (finished) setLine((current) => (current?.id === line.id ? null : current));
      });
    }, VISIBLE_MS);
    return ()=>{if(timer.current)clearTimeout(timer.current);shown.stopAnimation();};
  }, [line, shown, reduced]);

  if (!line) return null;
  return (
    <View
      pointerEvents="none"
      testID="moka-says"
      style={{
        position: "absolute",
        left: spacing.base,
        right: spacing.base,
        bottom: dock + insets.bottom + 2,
        alignItems: "center",
      }}
    >
      <Animated.View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          gap: spacing.sm,
          maxWidth: Math.min(380, width - spacing.base * 2),
          opacity: shown,
          transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
        }}
      >
        <CatMark pose={line.pose} size={72} />
        <View
          style={{
            flexShrink: 1,
            marginBottom: spacing.sm,
            paddingVertical: spacing.md,
            paddingHorizontal: spacing.base,
            borderRadius: radius.lg,
            borderBottomLeftRadius: radius.sm,
            backgroundColor: colors.brand.deep,
            ...elevation.md,
          }}
        >
          <Text style={{ ...preset.body, fontFamily: "Gotham-Medium", lineHeight: 20, color: colors.text.inverse }}>
            {line.text}
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}
