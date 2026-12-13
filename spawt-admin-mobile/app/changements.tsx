// « Quelque chose a changé ? » : un Spawter dit qu'un lieu est fermé, ou que ses horaires ou ses prix
// sont faux. Confirmer ou rejeter passe par review_place_freshness_report (rejet : motif d'au moins 5).
import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { FeuilleMotif, type DemandeMotif } from "../src/components/Feuille";
import { Bouton, Carte, Chargement, Ecran, Message, Retour, Vide, date } from "../src/components/ui";
import { GENRE_CHANGEMENT, chargerChangements, deciderChangement, useCharge, type Changement } from "../src/lib/donnees";
import { couleurs, esp, texte } from "../src/theme";

export default function Changements() {
  const { data, erreur, enCours, recharger } = useCharge(chargerChangements);
  const [demande, setDemande] = useState<DemandeMotif | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const decider = (c: Changement, d: "confirmed" | "rejected") => setDemande({
    titre: d === "confirmed" ? "Confirmer le changement" : "Rejeter le signalement",
    aide: d === "confirmed" && c.kind === "horaires" ? "Les horaires du lieu seront marqués comme confirmés aujourd'hui." : undefined,
    libelle: d === "confirmed" ? "Confirmer" : "Rejeter",
    danger: d === "rejected",
    min: d === "rejected" ? 5 : 0,
    action: async (note) => { await deciderChangement(c, d, note); setInfo("Signalement traité."); await recharger(); },
  });
  return (
    <Ecran rafraichir={recharger} enCours={enCours && !!data}>
      <Retour titre="Quelque chose a changé ?" />
      {info ? <Message texte={info} /> : null}
      {erreur ? <Message erreur texte="Les signalements n'ont pas pu se charger." /> : null}
      {!data ? <Chargement /> : data.length === 0 ? <Vide texte="Aucun changement signalé." /> : data.map((c) => (
        <Carte key={c.id}>
          <Text style={[texte.corpsFort, { color: couleurs.rouge }]}>{GENRE_CHANGEMENT[c.kind]}</Text>
          <Text style={texte.t16}>{c.places?.name ?? "Lieu"}</Text>
          <Text style={texte.petit}>{c.places?.neighborhood ? `${c.places.neighborhood} · ` : ""}signalé par {c.spawters?.display_name ?? "un Spawter"} · {date(c.created_at)}</Text>
          <Text onPress={() => router.push(`/lieu/${c.place_id}` as never)} accessibilityRole="link" style={[texte.petitFort, { color: couleurs.vertProfond, minHeight: 24 }]}>Voir la fiche</Text>
          <View style={{ flexDirection: "row", gap: esp.x2 }}>
            <Bouton partage libelle="Rejeter" variante="sec" onPress={() => decider(c, "rejected")} />
            <Bouton partage libelle="Confirmer" onPress={() => decider(c, "confirmed")} />
          </View>
        </Carte>
      ))}
      <FeuilleMotif demande={demande} fermer={() => setDemande(null)} />
    </Ecran>
  );
}
