// Feuille du bas pour un geste qui demande un motif ou une réponse (retirer, refuser, avertir, répondre).
// Un seul bouton de confirmation, au libellé du geste ; « Annuler » referme sans rien écrire.
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, View } from "react-native";
import { coins, couleurs, esp, texte } from "../theme";
import { Bouton, Message, Saisie } from "./ui";

export interface DemandeMotif {
  titre: string;
  aide?: string;
  libelle: string; // libellé du bouton = libellé du geste
  danger?: boolean;
  min?: number; // longueur minimale du motif (le serveur en exige parfois 5)
  initial?: string;
  action: (motif: string) => Promise<void>;
}

export function FeuilleMotif({ demande, fermer }: { demande: DemandeMotif | null; fermer: () => void }) {
  const [motif, setMotif] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => { setMotif(demande?.initial ?? ""); setErreur(null); }, [demande]);
  if (!demande) return null;
  const min = demande.min ?? 0;
  const valider = async () => {
    setOccupe(true);
    setErreur(null);
    try {
      await demande.action(motif.trim());
      fermer();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Rien n'a été enregistré.");
    } finally {
      setOccupe(false);
    }
  };
  return (
    <Modal transparent animationType="slide" visible onRequestClose={fermer}>
      <Pressable accessibilityLabel="Fermer" onPress={fermer} style={{ flex: 1, backgroundColor: couleurs.voile }} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={{ backgroundColor: couleurs.blanc, borderTopLeftRadius: coins.feuille, borderTopRightRadius: coins.feuille, padding: esp.x4, gap: esp.x3, paddingBottom: esp.x8 }}>
          <Text style={texte.t20}>{demande.titre}</Text>
          {demande.aide ? <Text style={texte.corps}>{demande.aide}</Text> : null}
          <Saisie label={demande.titre} valeur={motif} onChange={setMotif} placeholder={min ? `Au moins ${min} caractères` : "Facultatif"} multiligne />
          {erreur ? <Message erreur texte={erreur} /> : null}
          <View style={{ flexDirection: "row", gap: esp.x2 }}>
            <Bouton partage libelle="Annuler" variante="sec" onPress={fermer} />
            <Bouton partage libelle={demande.libelle} variante={demande.danger ? "danger" : "pri"} onPress={valider} occupe={occupe} desactive={motif.trim().length < min} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
