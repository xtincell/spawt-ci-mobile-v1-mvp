// Avis signalés par les Spawters (review_reports). Trois issues, comme sur le web : garder l'avis,
// le retirer, ou avertir son auteur. Chaque décision est inscrite au journal.
import { useState } from "react";
import { Text, View } from "react-native";
import { FeuilleMotif, type DemandeMotif } from "../src/components/Feuille";
import { Bouton, Carte, Chargement, Ecran, Etoiles, Message, Retour, Vide, date } from "../src/components/ui";
import { MOTIFS_SIGNALEMENT, chargerSignalements, traiterSignalement, useCharge, type Signalement } from "../src/lib/donnees";
import { useMembre } from "../src/lib/session";
import { couleurs, esp, texte } from "../src/theme";

export default function Signalements() {
  const moi = useMembre();
  const { data, erreur, enCours, recharger } = useCharge(chargerSignalements);
  const [demande, setDemande] = useState<DemandeMotif | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const decider = (s: Signalement, d: "kept" | "removed" | "warned") => setDemande({
    titre: d === "kept" ? "Garder l'avis" : d === "removed" ? "Retirer l'avis" : "Avertir l'auteur",
    aide: d === "warned" ? "L'auteur reçoit un avertissement ; son avis reste en ligne." : undefined,
    libelle: d === "kept" ? "Garder" : d === "removed" ? "Retirer" : "Avertir",
    danger: d !== "kept",
    min: d === "kept" ? 0 : 3,
    initial: d === "kept" ? "" : MOTIFS_SIGNALEMENT[s.reason_code] ?? "",
    action: async (motif) => { await traiterSignalement(s, d, moi.id, motif); setInfo("Signalement traité."); await recharger(); },
  });

  return (
    <Ecran rafraichir={recharger} enCours={enCours && !!data}>
      <Retour titre="Avis signalés" />
      {info ? <Message texte={info} /> : null}
      {erreur ? <Message erreur texte="Les signalements n'ont pas pu se charger." /> : null}
      {!data ? <Chargement /> : data.length === 0 ? <Vide texte="Aucun avis signalé. La Bande se tient bien." /> : data.map((s) => (
        <Carte key={s.id}>
          <Text style={[texte.corpsFort, { color: couleurs.rouge }]}>{MOTIFS_SIGNALEMENT[s.reason_code] ?? s.reason_code}</Text>
          <Text style={texte.petit}>Signalé par {s.rapporteur?.display_name ?? "un Spawter"} · {date(s.created_at)}</Text>
          {s.commentaire ? <Text style={texte.corps}>« {s.commentaire} »</Text> : null}
          <View style={{ backgroundColor: couleurs.papier, borderRadius: 16, padding: esp.x3, gap: esp.x1 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={texte.corpsFort}>{s.spawt_checkin?.spawters?.display_name ?? "Auteur"} · {s.spawt_checkin?.places?.name ?? "Lieu"}</Text>
              {s.spawt_checkin?.note_etoiles ? <Etoiles n={s.spawt_checkin.note_etoiles} taille={14} /> : null}
            </View>
            <Text style={texte.corps}>{s.spawt_checkin?.texte_avis ? `« ${s.spawt_checkin.texte_avis} »` : "Note sans texte."}</Text>
          </View>
          <View style={{ flexDirection: "row", gap: esp.x2 }}>
            <Bouton partage libelle="Garder" variante="sec" onPress={() => decider(s, "kept")} />
            <Bouton partage libelle="Retirer" variante="danger" onPress={() => decider(s, "removed")} />
          </View>
          <Bouton libelle="Avertir l'auteur" variante="sec" onPress={() => decider(s, "warned")} />
        </Carte>
      ))}
      <FeuilleMotif demande={demande} fermer={() => setDemande(null)} />
    </Ecran>
  );
}
