// Racine de SPAWT Admin : polices, session d'équipe, notifications, puis la pile d'écrans.
// Les écrans de l'équipe ne sont montés que pour un membre reconnu par le serveur (Stack.Protected).
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useNotificationsEquipe } from "../src/lib/push";
import { SessionProvider, useSession } from "../src/lib/session";
import { couleurs, fichiersPolices } from "../src/theme";

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function Racine() {
  const [polices, erreurPolices] = useFonts(fichiersPolices);
  const pret = polices || !!erreurPolices;
  useEffect(() => { if (pret) void SplashScreen.hideAsync().catch(() => undefined); }, [pret]);
  if (!pret) return null;
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style="dark" />
        <Pile />
      </SessionProvider>
    </SafeAreaProvider>
  );
}

function Pile() {
  const { s } = useSession();
  useNotificationsEquipe(s.etat === "equipe" ? s.membre.id : null);
  if (s.etat === "chargement") {
    return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: couleurs.blanc }}><ActivityIndicator color={couleurs.vertProfond} /></View>;
  }
  const equipe = s.etat === "equipe";
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: couleurs.blanc }, animation: "slide_from_right" }}>
      <Stack.Protected guard={equipe}>
        <Stack.Screen name="(onglets)" />
        <Stack.Screen name="avis" />
        <Stack.Screen name="signalements" />
        <Stack.Screen name="retours" />
        <Stack.Screen name="changements" />
        <Stack.Screen name="propositions" />
        <Stack.Screen name="lieux-proposes" />
        <Stack.Screen name="spawters" />
        <Stack.Screen name="adn" options={{ animation: "slide_from_bottom" }} />
        <Stack.Screen name="lieux" />
        <Stack.Screen name="lieu/[id]" />
        <Stack.Screen name="pro" />
        <Stack.Screen name="revendications" />
        <Stack.Screen name="paiements" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="compte" />
      </Stack.Protected>
      <Stack.Protected guard={!equipe}>
        <Stack.Screen name="connexion" />
      </Stack.Protected>
    </Stack>
  );
}
