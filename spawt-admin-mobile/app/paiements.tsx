// Paiements Gold à valider (admin seulement : les fonctions approve/reject_payment_request le vérifient).
import { useState } from "react";
import { Text, View } from "react-native";
import { FeuilleMotif, type DemandeMotif } from "../src/components/Feuille";
import { Bouton, Carte, Chargement, Ecran, Message, Retour, Vide, date } from "../src/components/ui";
import { chargerPaiements, deciderPaiement, useCharge, type Paiement } from "../src/lib/donnees";
import { esp, texte } from "../src/theme";

export default function Paiements() {
  const { data, erreur, enCours, recharger } = useCharge(chargerPaiements);
  const [demande, setDemande] = useState<DemandeMotif | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const decider = (p: Paiement, accepter: boolean) => setDemande({
    titre: accepter ? "Valider le paiement" : "Refuser le paiement",
    aide: accepter ? "Vérifie d'abord la référence chez le prestataire." : undefined,
    libelle: accepter ? "Valider" : "Refuser",
    danger: !accepter,
    min: accepter ? 3 : 5,
    action: async (motif) => { await deciderPaiement(p, accepter, motif); setInfo("Paiement traité."); await recharger(); },
  });
  return (
    <Ecran rafraichir={recharger} enCours={enCours && !!data}>
      <Retour titre="Paiements Gold" />
      {info ? <Message texte={info} /> : null}
      {erreur ? <Message erreur texte="Les paiements n'ont pas pu se charger." /> : null}
      {!data ? <Chargement /> : data.length === 0 ? <Vide texte="Aucun paiement à valider." /> : data.map((p) => (
        <Carte key={p.id}>
          <Text style={texte.t16}>{p.amount_declare.toLocaleString("fr-FR")} F · {p.plan}</Text>
          <Text style={texte.petit}>{p.method}{p.reference ? ` · réf. ${p.reference}` : ""} · {date(p.created_at)}</Text>
          {p.note ? <Text style={texte.corps}>« {p.note} »</Text> : null}
          <View style={{ flexDirection: "row", gap: esp.x2 }}>
            <Bouton partage libelle="Refuser" variante="sec" onPress={() => decider(p, false)} />
            <Bouton partage libelle="Valider" onPress={() => decider(p, true)} />
          </View>
        </Carte>
      ))}
      <FeuilleMotif demande={demande} fermer={() => setDemande(null)} />
    </Ecran>
  );
}
