// Propositions de fiche (place_contributions) : menus en photo et positions. La décision passe par
// moderate_place_contribution, qui verse les Paws au Spawter et refuse si la fiche a bougé entre-temps.
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { FeuilleMotif, type DemandeMotif } from "../src/components/Feuille";
import { Bouton, Carte, Chargement, Ecran, Message, Retour, Vide, date } from "../src/components/ui";
import { chargerPropositions, deciderProposition, liensContribution, useCharge, valeursApprouvees, type Proposition } from "../src/lib/donnees";
import { coins, couleurs, esp, texte } from "../src/theme";

const GENRE = { menu: "Menu en photo", location: "Position du lieu" } as const;

export default function Propositions() {
  const { data, erreur, enCours, recharger } = useCharge(chargerPropositions);
  const [demande, setDemande] = useState<DemandeMotif | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const decider = (p: Proposition, d: "approved" | "rejected") => setDemande({
    titre: d === "approved" ? `Valider et verser ${p.offered_reward_paws} Paws` : "Ne pas retenir",
    aide: d === "approved" && p.kind === "location" ? "La fiche prend la position proposée." : d === "approved" ? "Les photos rejoignent le menu de la fiche." : undefined,
    libelle: d === "approved" ? "Valider" : "Ne pas retenir",
    danger: d === "rejected",
    min: d === "rejected" ? 5 : 0,
    action: async (note) => {
      try { await deciderProposition(p, d, note); }
      catch (e) { throw new Error(String(e).includes("place_changed") ? "La fiche a changé entre-temps. Tire vers le bas puis recommence." : e instanceof Error ? e.message : "Rien n'a été enregistré."); }
      setInfo("Proposition traitée."); await recharger();
    },
  });
  return (
    <Ecran rafraichir={recharger} enCours={enCours && !!data}>
      <Retour titre="Propositions de fiche" />
      {info ? <Message texte={info} /> : null}
      {erreur ? <Message erreur texte="Les propositions n'ont pas pu se charger." /> : null}
      {!data ? <Chargement /> : data.length === 0 ? <Vide texte="Aucune proposition à vérifier." /> : data.map((p) => (
        <Carte key={p.id}>
          <Text style={texte.corpsFort}>{GENRE[p.kind]} · {p.places?.name ?? "Lieu"}</Text>
          <Text style={texte.petit}>{p.spawters?.display_name ?? "Spawter"} · {date(p.created_at)} · {p.offered_reward_paws} Paws proposés</Text>
          {p.comment ? <Text style={texte.corps}>« {p.comment} »</Text> : null}
          {p.kind === "location" ? <Text style={texte.corps}>{valeursApprouvees(p) ? `Position proposée : ${Number(p.proposal.lat).toFixed(5)}, ${Number(p.proposal.lng).toFixed(5)}` : "Coordonnées absentes : à traiter sur l'admin web."}</Text> : null}
          {p.proposal.photo_paths?.length ? <Photos chemins={p.proposal.photo_paths} /> : null}
          <View style={{ flexDirection: "row", gap: esp.x2 }}>
            <Bouton partage libelle="Ne pas retenir" variante="sec" onPress={() => decider(p, "rejected")} />
            <Bouton partage libelle="Valider" desactive={valeursApprouvees(p) === null} onPress={() => decider(p, "approved")} />
          </View>
        </Carte>
      ))}
      <FeuilleMotif demande={demande} fermer={() => setDemande(null)} />
    </Ecran>
  );
}

function Photos({ chemins }: { chemins: string[] }) {
  const [urls, setUrls] = useState<string[] | null>(null);
  useEffect(() => { void liensContribution(chemins).then(setUrls).catch(() => setUrls([])); }, [chemins]);
  if (!urls) return <View style={{ height: 150, borderRadius: coins.photo, backgroundColor: couleurs.creme }} />;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: esp.x2, paddingRight: esp.x6 }}>
      {urls.map((u) => <Image key={u} source={{ uri: u }} style={{ width: 200, height: 260, borderRadius: coins.photo, backgroundColor: couleurs.creme }} contentFit="cover" accessibilityLabel="Photo proposée" />)}
    </ScrollView>
  );
}
