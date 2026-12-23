import { Stack } from "expo-router";
import { useReducedMotion } from "../../src/motion";

export default function OnboardingLayout() {
  const reduced = useReducedMotion();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: reduced ? "none" : "slide_from_right",
      }}
    >
      <Stack.Screen name="consent" />
      <Stack.Screen name="phone" />
      <Stack.Screen name="otp" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="calibration" />
      <Stack.Screen name="palais-reveal" />
      {/* Onboarding v2 (drapeau onboarding-v2) */}
      <Stack.Screen name="accords" />
      <Stack.Screen name="numero" />
      <Stack.Screen name="carte" />
      <Stack.Screen name="palais" />
      <Stack.Screen name="anciens" />
    </Stack>
  );
}
