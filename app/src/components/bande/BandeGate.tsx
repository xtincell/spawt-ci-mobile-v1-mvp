// Les écrans de la Bande de la bêta 2 n'existent que sous le drapeau `beta-social` ; drapeau éteint,
// un lien qui y mène revient à la Bande de la 63.

import type { ReactNode } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { Redirect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../theme/ThemeProvider";
import { useFlag } from "../../store/feature-flags";
import { BETA_SOCIAL_FLAG } from "../../lib/bande-social";

export function BandeGate({ children }: { children: ReactNode }) {
  const enabled = useFlag(BETA_SOCIAL_FLAG);
  if (!enabled) return <Redirect href="/(tabs)/meute" />;
  return <>{children}</>;
}

/** Le cadre d'un écran de la Bande : fond blanc, défilement, une marge basse pour la bulle du Chat. */
export function BandePage({ children, footer, testID }: { children: ReactNode; footer?: ReactNode; testID?: string }) {
  const { colors, spacing } = useTheme();
  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.surface.base }}>
      <ScrollView testID={testID} contentContainerStyle={{ paddingBottom: spacing.xl }}>{children}</ScrollView>
      {footer}
    </SafeAreaView>
  );
}

export function BandeLoading() {
  const { colors, spacing } = useTheme();
  return <View style={{ padding: spacing.xl, alignItems: "center" }}><ActivityIndicator color={colors.brand.deep} /></View>;
}
