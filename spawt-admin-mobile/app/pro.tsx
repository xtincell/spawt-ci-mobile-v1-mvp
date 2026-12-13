// Comptes restaurateurs (b2b_accounts) et espaces SPAWT Pro (lecture équipe : staff_pro_workspaces).
import { Linking, Text, View } from "react-native";
import { Bouton, Carte, Chargement, Ecran, Message, Retour, date } from "../src/components/ui";
import { chargerPro, useCharge } from "../src/lib/donnees";
import { couleurs, esp, texte } from "../src/theme";

export default function Pro() {
  const { data, erreur, enCours, recharger } = useCharge(chargerPro);
  return (
    <Ecran rafraichir={recharger} enCours={enCours && !!data}>
      <Retour titre="Comptes et espaces Pro" />
      {erreur ? <Message erreur texte="Les comptes Pro n'ont pas pu se charger." /> : null}
      {!data ? <Chargement /> : (
        <>
          <Text style={texte.rubrique}>Comptes restaurateurs</Text>
          {data.comptes.length === 0 ? <Text style={texte.corps}>Aucun compte restaurateur réel pour l'instant. Les revendications de fiche en créeront.</Text> : data.comptes.map((c) => (
            <Carte key={c.id}>
              <Text style={texte.corpsFort}>{c.places?.name ?? "Lieu"} · {c.role === "gold" ? "Gold" : "Pro"}</Text>
              <Text style={texte.petit}>{c.contact_name ?? "Contact non renseigné"}{c.is_active ? "" : " · désactivé"}</Text>
            </Carte>
          ))}
          <Text style={texte.rubrique}>Espaces SPAWT Pro</Text>
          {data.espaces.length === 0 ? <Text style={texte.corps}>Aucun espace lisible.</Text> : data.espaces.map((e) => (
            <Carte key={e.id}>
              <Text style={texte.corpsFort}>{e.slug}</Text>
              <Text style={[texte.petit, e.is_demo ? { color: couleurs.orProfond } : null]}>{e.is_demo ? "Espace de démonstration" : "Espace réel"} · modifié le {date(e.updated_at)}</Text>
            </Carte>
          ))}
          <View style={{ gap: esp.x2 }}>
            <Bouton libelle="Ouvrir SPAWT Pro" variante="sec" onPress={() => void Linking.openURL("https://pro.spawt.online")} />
          </View>
        </>
      )}
    </Ecran>
  );
}
