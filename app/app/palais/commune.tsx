// Palais, bêta 2 (drapeau `beta-progression`). Drapeau éteint : aucun lien n'y mène, et la route se referme.
import { useEffect } from "react";
import { useRouter } from "expo-router";
import { useFlag } from "../../src/store/feature-flags";
import { PalaisCommuneScreen } from "../../src/components/progression/PalaisCommune";

export default function Screen() {
  const router = useRouter();
  const enabled = useFlag("beta-progression");
  useEffect(() => {
    if (!enabled) { if (router.canGoBack()) router.back(); else router.replace("/(tabs)/profile" as never); }
  }, [enabled, router]);
  return enabled ? <PalaisCommuneScreen /> : null;
}
