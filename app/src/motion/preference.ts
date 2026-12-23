import { useSyncExternalStore } from "react";
import { AccessibilityInfo } from "react-native";

// One native listener even on screens with hundreds of press targets. A change
// from Settings always wins over a slower initial read (including after remount).
type Listener = () => void;
const listeners = new Set<Listener>();
let preference: boolean | null = null;
let disconnect: (() => void) | undefined;
const snapshot = () => preference;
const pending = () => null;

function connect() {
  let active = true;
  let changed = false;
  const publish = (value: boolean) => {
    if (!active || value === preference) return;
    preference = value;
    listeners.forEach(notify => notify());
  };
  const fallback = setTimeout(() => {
    if (!changed) publish(true);
  }, 500);
  const subscription = AccessibilityInfo.addEventListener?.("reduceMotionChanged", value => {
    changed = true;
    clearTimeout(fallback);
    publish(value);
  });
  const finish = (value: boolean) => {
    clearTimeout(fallback);
    if (!changed) publish(value);
  };
  void Promise.resolve(AccessibilityInfo.isReduceMotionEnabled?.()).then(
    value => finish(value !== false), () => finish(true),
  );
  return () => {
    active = false;
    clearTimeout(fallback);
    subscription?.remove();
    preference = null;
  };
}

function subscribe(notify: Listener) {
  listeners.add(notify);
  if (listeners.size === 1) disconnect = connect();
  return () => {
    listeners.delete(notify);
    if (!listeners.size) {
      disconnect?.();
      disconnect = undefined;
    }
  };
}

export function useMotionPreference() {
  return useSyncExternalStore(subscribe, snapshot, pending);
}
export function useReducedMotion() {
  return useMotionPreference() !== false;
}
