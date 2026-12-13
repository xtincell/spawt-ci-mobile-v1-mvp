// Mon compte : qui est connecté, avec quel rôle, et la déconnexion.
import Constants from "expo-constants";
import { Text, View } from "react-native";
import { Bouton, Carte, Ecran, Retour, Visage } from "../src/components/ui";
import { useMembre, useSession } from "../src/lib/session";
import { couleurs, esp, texte } from "../src/theme";

const ROLES = { admin: "Admin", moderator: "Modération", operator: "Opérations" } as const;

export default function Compte() {
  const moi = useMembre();
  const { s, deconnexion } = useSession();
  const email = s.etat === "equipe" ? s.session.user.email : "";
  return (
    <Ecran>
      <Retour titre="Mon compte" />
      <Carte papier>
        <View style={{ flexDirection: "row", alignItems: "center", gap: esp.x3 }}>
          <Visage nom={moi.display_name} />
          <View style={{ flex: 1 }}>
            <Text style={texte.t20}>{moi.display_name}</Text>
            <Text style={texte.petit}>{ROLES[moi.role]}{email ? ` · ${email}` : ""}</Text>
          </View>
        </View>
        <Text style={texte.corps}>Ton rôle est vérifié par le serveur à chaque lecture et à chaque geste. Chaque geste est inscrit au journal de l'admin.</Text>
      </Carte>
      <Bouton libelle="Se déconnecter" variante="sec" onPress={() => void deconnexion()} />
      <Text style={[texte.petit, { color: couleurs.gris, textAlign: "center" }]}>SPAWT Admin {Constants.expoConfig?.version ?? ""}</Text>
    </Ecran>
  );
}
