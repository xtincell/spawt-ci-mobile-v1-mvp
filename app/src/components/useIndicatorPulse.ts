import { useEffect, useState } from "react";
import { Animated, AppState, Easing, Platform } from "react-native";
import { useReducedMotion } from "../motion";

/** Trois respirations à l'apparition. L'indication reste lisible ensuite, même hors ligne. */
export function useIndicatorPulse(identity: string | undefined) {
  const reduced = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    opacity.setValue(1);
    if (identity === undefined || reduced || (AppState.currentState && AppState.currentState !== "active")) return;
    const phase = (toValue: number) => Animated.timing(opacity, {
      toValue,
      duration: 760,
      easing: Easing.inOut(Easing.sin),
      isInteraction: false,
      useNativeDriver: Platform.OS !== "web",
    });
    const pulse = Animated.loop(Animated.sequence([phase(0.68), phase(1)]), { iterations: 3 });
    const stop = () => {
      pulse.stop();
      opacity.setValue(1);
    };
    const subscription = AppState.addEventListener("change", state => {
      if (state !== "active") stop();
    });
    pulse.start();
    return () => {
      subscription.remove();
      pulse.stop();
    };
  }, [identity, opacity, reduced]);
  return opacity;
}
