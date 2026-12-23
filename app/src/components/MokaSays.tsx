import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Platform, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/ThemeProvider";
import { CatMark } from "./brand/CatMark";
import { useReducedMotion } from "../motion";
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
  const [shown] = useState(() => new Animated.Value(0));
  const deadline = useRef(0);
  const previous = useRef<MokaLine | null>(null);

  useEffect(() => onMokaDock(setDock), []);
  useEffect(() => {
    const stop = onMokaSays((next) => {
      deadline.current = Date.now() + VISIBLE_MS;
      setLine(next);
      AccessibilityInfo.announceForAccessibility(next.text);
    });
    return stop;
  }, []);
  useEffect(() => {
    if (!line) return;
    const driver = { useNativeDriver: Platform.OS !== "web", isInteraction: false };
    const hide = () => setLine(current => current?.id === line.id ? null : current);
    const remaining = deadline.current - Date.now();
    // Un changement de préférence conserve la durée de lecture restante.
    const replay = previous.current !== line;
    previous.current = line;
    if (reduced || !replay || remaining <= 0) shown.setValue(1);
    else {
      shown.setValue(0);
      Animated.spring(shown, { ...driver, toValue: 1, damping: 23, stiffness: 340, mass: .85 }).start();
    }
    const timer = setTimeout(() => {
      if (reduced) { hide(); return; }
      Animated.timing(shown, { ...driver, toValue: 0, duration: 155 }).start(({ finished }) => {
        if (finished) hide();
      });
    }, Math.max(0, remaining));
    return () => { clearTimeout(timer); shown.stopAnimation(); };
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
          transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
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
