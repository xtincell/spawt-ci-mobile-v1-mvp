// Communauté : toutes les files des Spawters sur un écran.
import { router } from "expo-router";
import { View } from "react-native";
import { EnTete, Ecran, Ligne } from "../../src/components/ui";
import { useAttente } from "../../src/lib/attente";

const rien = (n: number | null | undefined, sinon: string) => (n === 0 ? "Rien à traiter" : sinon);

export default function Communaute() {
  const { attente: a, relire } = useAttente();
  return (
    <Ecran rafraichir={relire}>
      <EnTete titre="Communauté" />
      <View>
        <Ligne ico="star" titre="Avis récents" sous="Garder ou retirer, photos comprises" onPress={() => router.push("/avis")} />
        <Ligne ico="star" titre="Avis signalés" sous={rien(a?.signalements, "Signalés par les Spawters")} compte={a?.signalements ?? null} chaud onPress={() => router.push("/signalements")} />
        <Ligne ico="bug" titre="Bugs et retours" sous="Signaler un bug, idées, avis sur l'app" compte={a?.retours ?? null} chaud onPress={() => router.push("/retours")} />
        <Ligne ico="clock" titre="Quelque chose a changé ?" sous={rien(a?.changements, "Fermé, horaires, prix")} compte={a?.changements ?? null} chaud onPress={() => router.push("/changements")} />
        <Ligne ico="pencil" titre="Propositions de fiche" sous={rien(a?.propositions, "Menus et positions")} compte={a?.propositions ?? null} chaud onPress={() => router.push("/propositions")} />
        <Ligne ico="pin" titre="Lieux proposés" sous={rien(a?.lieuxProposes, "Par les Spawters")} compte={a?.lieuxProposes ?? null} chaud onPress={() => router.push("/lieux-proposes")} />
        <Ligne ico="users" titre="Spawters" sous="Comptes, avertir, bannir" onPress={() => router.push("/spawters")} />
        <Ligne ico="spark" titre="ADN des lieux" sous="Un lieu à la fois, au pouce" onPress={() => router.push("/adn")} dernier />
      </View>
    </Ecran>
  );
}
