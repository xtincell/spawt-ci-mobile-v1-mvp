// Revendications de fiche : un restaurateur dit « c'est mon lieu ». La table place_claims et la
// fonction de décision arrivent avec la migration 0108 ; avant, l'écran le dit simplement.
import { useState } from "react";
import { Text, View } from "react-native";
import { FeuilleMotif, type DemandeMotif } from "../src/components/Feuille";
import { Bouton, Carte, Chargement, Ecran, Message, Retour, Vide, date } from "../src/components/ui";
import { chargerRevendications, deciderRevendication, useCharge, type Revendication } from "../src/lib/donnees";
import { esp, texte } from "../src/theme";

export default function Revendications() {
  const { data, enCours, recharger } = useCharge(chargerRevendications);
  const [demande, setDemande] = useState<DemandeMotif | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const decider = (r: Revendication, d: "approved" | "rejected") => setDemande({
    titre: d === "approved" ? "Accepter la revendication" : "Refuser la revendication",
    aide: d === "approved" ? "Un compte restaurateur est relié à ce lieu." : "Le demandeur voit le motif.",
    libelle: d === "approved" ? "Accepter" : "Refuser",
    danger: d === "rejected",
    min: d === "rejected" ? 5 : 0,
    action: async (note) => { await deciderRevendication(r.id, d, note); setInfo("Revendication traitée."); await recharger(); },
  });
  return (
    <Ecran rafraichir={recharger} enCours={enCours && data !== undefined}>
      <Retour titre="Revendications de fiche" />
      {info ? <Message texte={info} /> : null}
      {enCours && data === null ? <Chargement /> : data === null ? (
        <Message texte="Les revendications arrivent avec la migration 0108 : la table n'existe pas encore sur le serveur." />
      ) : data.length === 0 ? <Vide texte="Aucune revendication en attente." /> : data.map((r) => (
        <Carte key={r.id}>
          <Text style={texte.t16}>{r.places?.name ?? "Lieu"}</Text>
          <Text style={texte.petit}>{r.contact_name}{r.role ? ` · ${r.role}` : ""}{r.contact_phone ? ` · ${r.contact_phone}` : ""} · {date(r.created_at)}</Text>
          {r.message ? <Text style={texte.corps}>« {r.message} »</Text> : null}
          <View style={{ flexDirection: "row", gap: esp.x2 }}>
            <Bouton partage libelle="Refuser" variante="sec" onPress={() => decider(r, "rejected")} />
            <Bouton partage libelle="Accepter" onPress={() => decider(r, "approved")} />
          </View>
        </Carte>
      ))}
      <FeuilleMotif demande={demande} fermer={() => setDemande(null)} />
    </Ecran>
  );
}
