// Bugs et retours (app_feedback) : « Signaler un bug » de la bêta 2, idées, avis sur l'app.
// Répondre envoie la réponse dans l'app du Spawter ; « Résolu » ferme le retour.
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { FeuilleMotif, type DemandeMotif } from "../src/components/Feuille";
import { Ico } from "../src/components/Ico";
import { Bouton, Carte, Chargement, Ecran, Message, Puces, Retour, Vide, date } from "../src/components/ui";
import { GENRE_RETOUR, chargerRetours, lienCapture, repondreRetour, useCharge, type Retour as RetourT } from "../src/lib/donnees";
import { coins, couleurs, esp, texte } from "../src/theme";

const ETATS = [{ v: "received", l: "À lire" }, { v: "reviewing", l: "En cours" }, { v: "resolved", l: "Résolus" }] as const;

export default function Retours() {
  const [etat, setEtat] = useState<(typeof ETATS)[number]["v"]>("received");
  const { data, erreur, enCours, recharger } = useCharge(() => chargerRetours(etat), [etat]);
  const [demande, setDemande] = useState<DemandeMotif | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const repondre = (r: RetourT) => setDemande({
    titre: "Répondre au Spawter",
    aide: "La réponse s'affiche dans son app. Le retour passe « En cours ».",
    libelle: "Répondre",
    min: 2,
    initial: r.staff_reply,
    action: async (txt) => { await repondreRetour(r, "reviewing", txt); setInfo("Réponse envoyée."); await recharger(); },
  });
  const resoudre = async (r: RetourT) => {
    try { await repondreRetour(r, "resolved", r.staff_reply); setInfo("Retour résolu."); await recharger(); }
    catch { setInfo("Rien n'a été enregistré. Réessaie."); }
  };

  return (
    <Ecran rafraichir={recharger} enCours={enCours && !!data}>
      <Retour titre="Bugs et retours" />
      <Puces choix={ETATS} valeur={etat} onChange={setEtat} />
      {info ? <Message texte={info} /> : null}
      {erreur ? <Message erreur texte="Les retours n'ont pas pu se charger." /> : null}
      {!data ? <Chargement /> : data.length === 0 ? <Vide texte="Aucun retour dans cette file." /> : data.map((r) => (
        <Carte key={r.id}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: esp.x2 }}>
            <View style={{ width: 32, height: 32, borderRadius: coins.plein, backgroundColor: couleurs.creme, alignItems: "center", justifyContent: "center" }}>
              <Ico nom={r.kind === "bug" ? "bug" : "send"} taille={20} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={texte.corpsFort}>{GENRE_RETOUR[r.kind]}</Text>
              <Text style={texte.petit}>{r.spawters?.display_name ?? "Spawter"} · {date(r.created_at)}{versionDe(r)}</Text>
            </View>
          </View>
          <Text style={texte.corps}>« {r.message} »</Text>
          {r.attachment_path ? <Capture chemin={r.attachment_path} /> : null}
          {r.staff_reply ? <Text style={[texte.petit, { color: couleurs.vertProfond }]}>Ta réponse : {r.staff_reply}</Text> : null}
          {r.status !== "resolved" ? (
            <View style={{ flexDirection: "row", gap: esp.x2 }}>
              <Bouton partage libelle="Répondre" variante="sec" onPress={() => repondre(r)} />
              <Bouton partage libelle="Résolu" onPress={() => void resoudre(r)} />
            </View>
          ) : null}
        </Carte>
      ))}
      <FeuilleMotif demande={demande} fermer={() => setDemande(null)} />
    </Ecran>
  );
}

function versionDe(r: RetourT): string {
  const d = r.diagnostics as { appVersion?: string; app_version?: string; build?: string | number; appBuild?: string | number };
  const v = d.appVersion ?? d.app_version;
  const b = d.build ?? d.appBuild;
  return v ? ` · ${v}${b ? ` (${b})` : ""}` : "";
}

function Capture({ chemin }: { chemin: string }) {
  const [url, setUrl] = useState<string | null | undefined>(undefined);
  useEffect(() => { void lienCapture(chemin).then(setUrl).catch(() => setUrl(null)); }, [chemin]);
  if (url === undefined) return <View style={{ height: 160, width: 90, borderRadius: coins.photo, backgroundColor: couleurs.creme }} />;
  if (!url) return <Text style={texte.petit}>Capture jointe, non lisible d'ici.</Text>;
  return <Image source={{ uri: url }} style={{ height: 320, width: 180, borderRadius: coins.photo, backgroundColor: couleurs.creme }} contentFit="contain" accessibilityLabel="Capture d'écran jointe" />;
}
