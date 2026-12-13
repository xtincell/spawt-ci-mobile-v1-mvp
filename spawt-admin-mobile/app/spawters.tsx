// Spawters réels (hors amorçage et démo). Avertir, bannir, réintégrer : fonction moderate-spawter,
// qui vérifie l'équipe, ferme les sessions d'un banni et journalise côté serveur.
import { useState } from "react";
import { Text, View } from "react-native";
import { FeuilleMotif, type DemandeMotif } from "../src/components/Feuille";
import { Bouton, Carte, Chargement, Ecran, Message, Retour, Saisie, Vide, Visage, date } from "../src/components/ui";
import { chargerSpawters, modererSpawter, useCharge, type Spawter } from "../src/lib/donnees";
import { couleurs, esp, texte } from "../src/theme";

export default function Spawters() {
  const [recherche, setRecherche] = useState("");
  const { data, erreur, enCours, recharger } = useCharge(() => chargerSpawters(recherche), [recherche]);
  const [demande, setDemande] = useState<DemandeMotif | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const moderer = (s: Spawter, action: "warning" | "ban" | "unban") => setDemande({
    titre: action === "warning" ? `Avertir ${s.display_name}` : action === "ban" ? `Bannir ${s.display_name}` : `Réintégrer ${s.display_name}`,
    aide: action === "ban" ? "Ses sessions sont fermées et il ne peut plus publier." : undefined,
    libelle: action === "warning" ? "Avertir" : action === "ban" ? "Bannir" : "Réintégrer",
    danger: action !== "unban",
    min: action === "unban" ? 0 : 3,
    action: async (motif) => { await modererSpawter(s.id, action, motif); setInfo("C'est fait."); await recharger(); },
  });
  return (
    <Ecran rafraichir={recharger} enCours={enCours && !!data}>
      <Retour titre="Spawters" />
      <Saisie label="Chercher un Spawter" valeur={recherche} onChange={setRecherche} placeholder="Chercher par nom" />
      {info ? <Message texte={info} /> : null}
      {erreur ? <Message erreur texte="Les comptes n'ont pas pu se charger." /> : null}
      {!data ? <Chargement /> : data.length === 0 ? <Vide texte="Aucun compte trouvé." /> : data.map((s) => (
        <Carte key={s.id}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: esp.x2 }}>
            <Visage nom={s.display_name} />
            <View style={{ flex: 1 }}>
              <Text style={texte.corpsFort}>{s.display_name}</Text>
              <Text style={texte.petit}>{[s.stade, s.neighborhood, `depuis le ${date(s.created_at)}`].filter(Boolean).join(" · ")}</Text>
            </View>
          </View>
          {s.is_banned ? <Text style={[texte.petitFort, { color: couleurs.rouge }]}>Banni</Text> : null}
          {s.warning_count > 0 ? <Text style={texte.petitFort}>{s.warning_count} avertissement{s.warning_count > 1 ? "s" : ""}</Text> : null}
          {s.deletion_requested_at ? <Text style={[texte.petitFort, { color: couleurs.rouge }]}>Suppression du compte demandée le {date(s.deletion_requested_at)}</Text> : null}
          <View style={{ flexDirection: "row", gap: esp.x2 }}>
            {s.is_banned ? <Bouton partage libelle="Réintégrer" variante="sec" onPress={() => moderer(s, "unban")} /> : (
              <>
                <Bouton partage libelle="Avertir" variante="sec" onPress={() => moderer(s, "warning")} />
                <Bouton partage libelle="Bannir" variante="danger" onPress={() => moderer(s, "ban")} />
              </>
            )}
          </View>
        </Carte>
      ))}
      <FeuilleMotif demande={demande} fermer={() => setDemande(null)} />
    </Ecran>
  );
}
