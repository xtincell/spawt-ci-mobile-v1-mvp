import { useEffect, useState } from "react";
import { Animated, Easing, Platform } from "react-native";
import { useReducedMotion } from "../../motion";

// Le tracé se remplit depuis la gauche sans recalcul de largeur à chaque image.
// Le conteneur conserve son rôle et la valeur exacte annoncée au lecteur d’écran.
export function ProgressFill({ ratio, color, testID }: { ratio: number; color: string; testID?: string }) {
  const reduced = useReducedMotion();
  const target = Math.min(1, Math.max(0, ratio));
  const [progress] = useState(() => new Animated.Value(reduced ? target : 0));
  useEffect(() => {
    if (reduced) { progress.setValue(target); return; }
    const animation = Animated.timing(progress, {
      toValue: target, duration: 280, easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web", isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, reduced, target]);
  return <Animated.View testID={testID} style={{ height: "100%", backgroundColor: color,
    transformOrigin: "left center", transform: [{ scaleX: reduced ? target : progress }],
  }} />;
}
