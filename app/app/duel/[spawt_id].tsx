// Le duel du Palais après un avis (bêta 2, drapeau `beta-progression`). Drapeau éteint : la route
// n'est jamais ouverte (le formulaire d'avis garde sa fin de la 63), et elle se referme d'elle-même.
import { useEffect } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useFlag } from "../../src/store/feature-flags";
import { DuelFlow } from "../../src/components/progression/DuelFlow";

export default function DuelScreen() {
  const { spawt_id } = useLocalSearchParams<{ spawt_id: string }>();
  const router = useRouter();
  const enabled = useFlag("beta-progression");
  useEffect(() => {
    if (!enabled) { if (router.canGoBack()) router.back(); else router.replace("/(tabs)" as never); }
  }, [enabled, router]);
  if (!enabled || !spawt_id) return null;
  return <DuelFlow spawtId={spawt_id} />;
}
