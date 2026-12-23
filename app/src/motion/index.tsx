import { forwardRef, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Animated, Easing, Modal, Platform, Pressable, StyleSheet, type ModalProps,
  type PressableProps, type View, type ViewProps,
} from "react-native";
import { useReducedMotion } from "./preference";

export { useReducedMotion, useMotionPreference } from "./preference";
export const motion = {
  press: 80, release: 155, fade: 150, rise: 220, slide: 200, pop: 245,
  maxDelay: 120, tab: 160,
} as const;
const driver = { useNativeDriver: Platform.OS !== "web", isInteraction: false };
const settle = Easing.bezier(0.2, 0.75, 0.22, 1);
type Preset = "rise" | "fade" | "pop" | "slide";
type MotionProps = ViewProps & { preset?: Preset; replayKey?: string | number; delay?: number };

// The child tree stays mounted. A tab, query or selected dish can refresh the
// emphasis without losing scroll position, keyboard focus or form contents.
export const MotionView = forwardRef<View, MotionProps>(function MotionView(
  { preset = "rise", replayKey, delay = 0, style, ...props }, ref,
) {
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const previous = useRef<{ key: typeof replayKey; preset: Preset } | null>(null);
  useLayoutEffect(() => {
    const replay = !previous.current || previous.current.key !== replayKey || previous.current.preset !== preset;
    previous.current = { key: replayKey, preset };
    if (reduced || !replay) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const run = Animated.timing(progress, {
      ...driver, toValue: 1, duration: motion[preset], easing: settle,
      delay: Math.max(0, Math.min(motion.maxDelay, delay)),
    });
    run.start();
    return () => run.stop();
  }, [delay, preset, progress, reduced, replayKey]);
  const from = (start: number, end = 0) => progress.interpolate({ inputRange: [0, 1], outputRange: [start, end] });
  const transform = preset === "rise" ? [{ translateY: from(10) }]
    : preset === "slide" ? [{ translateX: from(14) }]
    : preset === "pop" ? [{ scale: progress.interpolate({ inputRange: [0, 0.68, 1], outputRange: [0.94, 1.018, 1] }) }]
    : undefined;
  const base = StyleSheet.flatten(style);
  const opacity = base?.opacity ?? 1;
  return <Animated.View {...props} ref={ref} style={[style, !reduced && {
    opacity: typeof opacity === "number" ? from(opacity * (preset === "fade" ? 0.65 : 0.35), opacity) : opacity,
    ...(transform && !base?.transform && { transform }),
  }]} />;
});

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
type PressProps = PressableProps & { scaleTo?: number };

// Animate the touch target itself. Wrapping it in a View would change flex
// layouts, the hit area, and refs used to anchor popovers.
export const MotionPressable = forwardRef<View, PressProps>(function MotionPressable(
  { style, onPressIn, onPressOut, onHoverIn, onHoverOut, scaleTo = 0.968, ...props }, ref,
) {
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const [pressed, setPressed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const base = typeof style === "function" ? style({ pressed, hovered }) : style;
  const inactive = reduced || !!props.disabled || scaleTo === 1 || !!StyleSheet.flatten(base)?.transform;
  useEffect(() => {
    if (inactive) scale.setValue(1);
    if (props.disabled) setPressed(false);
    return () => scale.stopAnimation();
  }, [scale, inactive, props.disabled]);
  const feedback = (down: boolean) => {
    if (typeof style === "function") setPressed(down);
    if (inactive) return;
    Animated.timing(scale, {
      ...driver, easing: settle, duration: down ? motion.press : motion.release,
      toValue: down ? Math.max(0.9, Math.min(1, scaleTo)) : 1,
    }).start();
  };
  return <AnimatedPressable {...props} ref={ref}
    style={[base, !inactive && { transform: [{ scale }] }]}
    onHoverIn={event => { setHovered(true); onHoverIn?.(event); }}
    onHoverOut={event => { setHovered(false); onHoverOut?.(event); }}
    onPressIn={event => { feedback(true); onPressIn?.(event); }}
    onPressOut={event => { feedback(false); onPressOut?.(event); }} />;
});

export function MotionModal({ animationType = "fade", transparent = false, ...props }: ModalProps) {
  const reduced = useReducedMotion();
  return <Modal {...props} transparent={transparent} animationType={reduced ? "none" : animationType} />;
}
