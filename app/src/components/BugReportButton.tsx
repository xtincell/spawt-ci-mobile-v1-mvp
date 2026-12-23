// Bêta 2 (`beta-bug`) : « Signaler un bug » en un toucher. Ne se rend que sous le drapeau ;
// l'écran qui l'accueille garde sinon son contenu de la 63.
//   - `icon` : rond de 40 (cible de 56 avec la marge), comme la roue des réglages du bandeau du Palais ;
//   - `link` : picto et libellé, à la place du lien d'aide des écrans d'erreur.
// Le toucher capture l'écran affiché, puis ouvre le formulaire avec la route de cet écran.

import { MotionPressable } from "../motion";
import { useRef, useState } from "react";
import { Text } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { Ico } from "./primitives/Ico";
import { prepareBugReport } from "../lib/bug-report";

// Le bouton vit dans des écrans partagés (erreurs, encarts) : si expo-router n'expose pas usePathname
// (simulations de test partielles), il s'ouvre quand même, sans route. Choix fixé au chargement.
const useCurrentPathname: () => string | null = typeof usePathname === "function" ? usePathname : () => null;

export function BugReportButton({ variant, context, align = "start", testID = "bug-report" }: {
  variant: "icon" | "link";
  /** Lien centré (écran d'erreur plein) ou calé à gauche (encart d'erreur). */
  align?: "center" | "start";
  /** Une lecture de données a échoué sur cet écran (contexte transmis à l'équipe). */
  context?: "data_load";
  testID?: string;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = useCurrentPathname();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const label = t("betaBug.title");

  const open = async () => {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true);
    try {
      const params = await prepareBugReport(pathname ?? null, context);
      router.push({ pathname: "/support", params } as never);
    } finally {
      busyRef.current = false; setBusy(false);
    }
  };

  if (variant === "icon") {
    return (
      <MotionPressable testID={testID} onPress={() => void open()} disabled={busy} accessibilityRole="button" accessibilityLabel={label}
        accessibilityState={{ disabled: busy }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        style={({ pressed }) => ({ width: 40, height: 40, borderRadius: radius.full, backgroundColor: colors.text.secondary,
          alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
        <Ico name="bug" size={20} color={colors.text.inverse} />
      </MotionPressable>
    );
  }
  return (
    <MotionPressable testID={testID} onPress={() => void open()} disabled={busy} accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ disabled: busy }}
      style={({ pressed }) => ({ minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm,
        alignSelf: align === "center" ? "center" : "flex-start", paddingRight: spacing.md, opacity: pressed ? 0.8 : 1 })}>
      <Ico name="bug" size={20} color={colors.brand.deep} />
      <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{label}</Text>
    </MotionPressable>
  );
}
