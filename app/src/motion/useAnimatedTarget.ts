import { useLayoutEffect, useRef, useState } from "react";
import { Animated, Easing, Platform } from "react-native";
import { motion, useReducedMotion } from "./index";

/** Garde la première valeur au montage et accompagne les changements sans remonter la vue. */
export function useAnimatedTarget(target: number, duration: number = motion.tab) {
  const reduced = useReducedMotion();
  const [value] = useState(() => new Animated.Value(target));
  const previous = useRef(target);
  useLayoutEffect(() => {
    const unchanged = previous.current === target;
    previous.current = target;
    if (reduced || unchanged) {
      value.setValue(target);
      return;
    }
    const run = Animated.timing(value, {
      toValue: target,
      duration,
      easing: Easing.bezier(0.2, 0.75, 0.22, 1),
      isInteraction: false,
      useNativeDriver: Platform.OS !== "web",
    });
    run.start();
    return () => run.stop();
  }, [duration, reduced, target, value]);
  return value;
}
