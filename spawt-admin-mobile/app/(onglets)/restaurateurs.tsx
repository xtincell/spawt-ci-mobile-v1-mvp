// Restaurateurs : lieux, photos et logos, revendications, comptes et espaces Pro, menus, paiements.
import { router } from "expo-router";
import { View } from "react-native";
import { EnTete, Ecran, Ligne } from "../../src/components/ui";
import { useAttente } from "../../src/lib/attente";
import { peut, useMembre } from "../../src/lib/session";

export default function Restaurateurs() {
  const { attente: a, relire } = useAttente();
  const moi = useMembre();
  return (
    <Ecran rafraichir={relire}>
      <EnTete titre="Restaurateurs" />
      <View>
        <Ligne ico="fork" titre="Lieux" sous="Fiches, photos, logos, menus" onPress={() => router.push("/lieux")} />
        <Ligne ico="image" titre="Lieux sans photo" sous="Poser une photo de couverture" onPress={() => router.push("/lieux?filtre=sansPhoto" as never)} />
        {a?.revendications === null ? (
          <Ligne ico="doc" titre="Revendications de fiche" sous="« C'est mon lieu » : arrive avec la migration 0108" nouveau onPress={() => router.push("/revendications")} />
        ) : (
          <Ligne ico="doc" titre="Revendications de fiche" sous="« C'est mon lieu »" compte={a?.revendications ?? null} chaud onPress={() => router.push("/revendications")} />
        )}
        <Ligne ico="user" titre="Comptes et espaces Pro" sous="Comptes restaurateurs, espace de démo" onPress={() => router.push("/pro")} />
        {peut.admin(moi.role) ? (
          <Ligne ico="crown" titre="Paiements Gold" sous={a?.paiements === 0 ? "Rien à valider" : "Demandes à valider"} compte={a?.paiements ?? null} chaud onPress={() => router.push("/paiements")} dernier />
        ) : null}
      </View>
    </Ecran>
  );
}
