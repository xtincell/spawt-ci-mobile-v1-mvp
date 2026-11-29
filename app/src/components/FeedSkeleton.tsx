import { useEffect, useRef } from "react";
import { Animated, Platform, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";

/**
 * Gabarits d'attente de l'accueil : la forme des cartes s'affiche tout de suite,
 * le contenu arrive ensuite sans faire sauter la page.
 */
export function FeedSkeleton({ count = 3 }: { count?: number }) {
  const theme = useTheme();
  const pulse = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(pulse, { toValue: 0.55, duration: 650, useNativeDriver: Platform.OS !== "web" }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  const block = theme.colors.surface.subtle;
  return (
    <Animated.View
      testID="feed-skeleton"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ opacity: pulse, padding: theme.spacing.base, gap: theme.spacing.base }}
    >
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={{
            borderRadius: theme.radius.card,
            borderWidth: 1,
            borderColor: theme.colors.border.subtle,
            overflow: "hidden",
          }}
        >
          <View style={{ width: "100%", aspectRatio: 1.7, backgroundColor: block }} />
          <View style={{ padding: theme.spacing.base, gap: theme.spacing.sm }}>
            <View style={{ width: "35%", height: 12, borderRadius: 6, backgroundColor: block }} />
            <View style={{ width: "70%", height: 22, borderRadius: 8, backgroundColor: block }} />
            <View style={{ width: "50%", height: 14, borderRadius: 6, backgroundColor: block }} />
          </View>
        </View>
      ))}
    </Animated.View>
  );
}
