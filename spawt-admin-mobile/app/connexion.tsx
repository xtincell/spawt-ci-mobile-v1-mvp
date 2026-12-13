// Connexion de l'équipe : Google en un toucher, ou e-mail et mot de passe comme sur admin.spawt.online.
// Jamais par numéro : en production le code 123456 ouvre n'importe quel numéro.
import { Image } from "expo-image";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Bouton, Message, Saisie } from "../src/components/ui";
import { useSession } from "../src/lib/session";
import { configure, extra } from "../src/lib/supabase";
import { coins, couleurs, esp, polices, texte } from "../src/theme";

export default function Connexion() {
  const { s, connexionEmail, connexionGoogle } = useSession();
  const [email, setEmail] = useState("");
  const [mdp, setMdp] = useState("");
  // Google n'apparaît que lorsqu'il est ouvert pour cette app (clé de signature déclarée chez Google).
  const googlePret = extra.googleAndroidPret === true;
  const [formulaire, setFormulaire] = useState(!googlePret);
  const [occupe, setOccupe] = useState<"google" | "email" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const affiche = message ?? (s.etat === "sortie" ? s.message ?? null : null);

  const google = async () => { setOccupe("google"); setMessage(await connexionGoogle()); setOccupe(null); };
  const parEmail = async () => { setOccupe("email"); setMessage(await connexionEmail(email, mdp)); setOccupe(null); };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: couleurs.blanc }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: esp.x4, gap: esp.x4 }} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: "center", gap: esp.x2 }}>
            <Text style={{ fontFamily: polices.titre, fontSize: 34, letterSpacing: 0.68, color: couleurs.noir }}>SPAWT</Text>
            <Text style={{ fontFamily: polices.gras, fontSize: 12, letterSpacing: 1, color: couleurs.orClair, backgroundColor: couleurs.noir, borderRadius: coins.plein, paddingHorizontal: 12, paddingVertical: 5, overflow: "hidden" }}>ADMIN</Text>
          </View>
          <Image source={require("../assets/moka-confiance.png")} style={{ width: 160, height: 160, alignSelf: "center" }} contentFit="contain" accessibilityIgnoresInvertColors />
          <Text style={[texte.t26, { textAlign: "center" }]}>L'équipe pilote SPAWT ici.</Text>
          <Text style={[texte.corps, { textAlign: "center" }]}>Réservé à l'équipe. Le serveur vérifie ton rôle à chaque action.</Text>
          {!configure ? <Message erreur texte="Adresse du serveur absente de cette version de l'app." /> : null}
          {affiche ? <Message erreur texte={affiche} /> : null}
          {googlePret ? <Bouton libelle="Continuer avec Google" onPress={google} occupe={occupe === "google"} desactive={!configure || occupe === "email"} /> : null}
          {formulaire ? (
            <View style={{ gap: esp.x3 }}>
              <Saisie label="E-mail" valeur={email} onChange={setEmail} placeholder="E-mail" clavier="email-address" />
              <Saisie label="Mot de passe" valeur={mdp} onChange={setMdp} placeholder="Mot de passe" secret />
              <Bouton libelle="Se connecter" variante={googlePret ? "sec" : "pri"} onPress={parEmail} occupe={occupe === "email"} desactive={!email.includes("@") || mdp.length < 6 || occupe === "google"} />
            </View>
          ) : (
            <Bouton libelle="E-mail et mot de passe" variante="sec" onPress={() => setFormulaire(true)} desactive={!configure} />
          )}
          <Text style={[texte.petit, { textAlign: "center", color: couleurs.gris }]}>Pas de connexion par numéro dans cette app.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
