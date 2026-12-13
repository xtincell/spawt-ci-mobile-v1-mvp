// Lieux proposés par les Spawters (place_suggestions). Refuser se fait ici, avec un motif.
// Créer la fiche demande l'adresse, la cuisine et la position : cela reste sur l'admin web.
import { useState } from "react";
import { Linking, Text, View } from "react-native";
import { FeuilleMotif, type DemandeMotif } from "../src/components/Feuille";
import { Bouton, Carte, Chargement, Ecran, Message, Retour, Vide, date } from "../src/components/ui";
import { chargerLieuxProposes, refuserLieuPropose, useCharge, type LieuPropose } from "../src/lib/donnees";
import { esp, texte } from "../src/theme";

export default function LieuxProposes() {
  const { data, erreur, enCours, recharger } = useCharge(chargerLieuxProposes);
  const [demande, setDemande] = useState<DemandeMotif | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const refuser = (l: LieuPropose) => setDemande({
    titre: "Refuser ce lieu", libelle: "Refuser", danger: true, min: 5,
    aide: "Le Spawter voit le motif.",
    action: async (motif) => { await refuserLieuPropose(l, motif); setInfo("Lieu refusé."); await recharger(); },
  });
  return (
    <Ecran rafraichir={recharger} enCours={enCours && !!data}>
      <Retour titre="Lieux proposés" />
      {info ? <Message texte={info} /> : null}
      {erreur ? <Message erreur texte="Les lieux proposés n'ont pas pu se charger." /> : null}
      {!data ? <Chargement /> : data.length === 0 ? <Vide texte="Aucun lieu proposé en attente." /> : data.map((l) => (
        <Carte key={l.id}>
          <Text style={texte.t16}>{l.name}</Text>
          <Text style={texte.petit}>{[l.neighborhood, l.commune].filter(Boolean).join(", ") || "Quartier non précisé"} · {l.spawters?.display_name ?? "Spawter"} · {date(l.created_at)}</Text>
          {l.description ? <Text style={texte.corps}>« {l.description} »</Text> : null}
          <View style={{ flexDirection: "row", gap: esp.x2 }}>
            <Bouton partage libelle="Refuser" variante="sec" onPress={() => refuser(l)} />
            <Bouton partage libelle="Créer sur le web" onPress={() => void Linking.openURL("https://admin.spawt.online/suggestions")} />
          </View>
        </Carte>
      ))}
      <FeuilleMotif demande={demande} fermer={() => setDemande(null)} />
    </Ecran>
  );
}
