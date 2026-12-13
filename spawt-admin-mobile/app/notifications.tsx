// Réglages des notifications (la cloche) : l'état de ce téléphone, un interrupteur par type,
// et une notification d'essai qui prouve la chaîne sans écrire de fausse donnée.
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Ico } from "../src/components/Ico";
import { Bouton, Ecran, Interrupteur, Message, Retour, date, st } from "../src/components/ui";
import { TYPES_NOTIF, dernieresAlertes, ecrireCoupes, enregistrer, lireCoupes, notificationEssai, useEtatPush, type Alerte, type EtatPush } from "../src/lib/push";
import { useMembre } from "../src/lib/session";
import { couleurs, esp, texte } from "../src/theme";

const ETAT: Record<EtatPush["etat"], string> = {
  pret: "Ce téléphone reçoit les notifications de l'équipe.",
  refuse: "Les notifications sont refusées sur ce téléphone. Autorise-les dans les réglages d'Android.",
  firebase: "En attente : l'app doit être déclarée dans Firebase et Expo pour recevoir des notifications.",
  serveur: "En attente : la migration 0108 doit créer la table des jetons de l'équipe.",
  erreur: "L'enregistrement de ce téléphone a échoué.",
};

export default function Notifications() {
  const moi = useMembre();
  const etat = useEtatPush();
  const [coupes, setCoupes] = useState<string[] | null | undefined>(undefined);
  const [info, setInfo] = useState<{ t: string; e?: boolean } | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [alertes, setAlertes] = useState<Alerte[] | null>(null);
  useEffect(() => { void lireCoupes(moi.id).then(setCoupes); void dernieresAlertes().then(setAlertes); }, [moi.id]);

  const basculer = async (code: string, actif: boolean) => {
    if (!coupes) return;
    const suivant = actif ? coupes.filter((c) => c !== code) : [...coupes, code];
    setCoupes(suivant);
    if (!(await ecrireCoupes(moi.id, suivant))) { setCoupes(coupes); setInfo({ t: "Le réglage n'a pas été gardé.", e: true }); }
  };
  const essai = async () => {
    setOccupe(true);
    const m = await notificationEssai();
    setOccupe(false);
    setInfo(m ? { t: m, e: true } : { t: "Notification d'essai envoyée à tes téléphones." });
    void dernieresAlertes().then(setAlertes);
  };

  return (
    <Ecran>
      <Retour titre="Notifications" />
      <Message erreur={!etat || etat.etat !== "pret"} texte={etat ? ETAT[etat.etat] : "Vérification de ce téléphone…"} />
      {etat && etat.etat !== "pret" && etat.etat !== "refuse" ? <Bouton libelle="Réessayer" variante="sec" onPress={() => void enregistrer(moi.id)} /> : null}
      {info ? <Message erreur={info.e} texte={info.t} /> : null}
      {coupes === null ? <Text style={texte.petit}>Les réglages par type arrivent avec la migration 0108.</Text> : null}
      <View>
        {TYPES_NOTIF.map((t, i) => (
          <View key={t.code} style={[st.ligne, i < TYPES_NOTIF.length - 1 && st.ligneFilet]}>
            <View style={st.pastilleIco}><Ico nom={t.ico} /></View>
            <Text style={[texte.corpsFort, { flex: 1 }]}>{t.libelle}</Text>
            <Interrupteur label={t.libelle} valeur={!(coupes ?? []).includes(t.code)} onChange={(v) => void basculer(t.code, v)} />
          </View>
        ))}
      </View>
      <Text style={[texte.petit, { color: couleurs.gris }]}>Sur l'écran verrouillé, le titre seul s'affiche.</Text>
      <View style={{ gap: esp.x2 }}>
        <Bouton libelle="M'envoyer une notification d'essai" variante="sec" ico="bell" onPress={() => void essai()} occupe={occupe} />
      </View>
      {alertes && alertes.length ? (
        <View style={{ gap: esp.x2 }}>
          <Text style={texte.rubrique}>Dernières alertes</Text>
          {alertes.map((a) => (
            <View key={a.id} style={[st.ligne, st.ligneFilet]}>
              <View style={{ flex: 1 }}>
                <Text style={texte.corpsFort}>{a.title}</Text>
                <Text style={texte.petit}>{a.body ? `${a.body} · ` : ""}{date(a.created_at)} · {a.error ? "non partie" : a.tokens ? `${a.tokens} téléphone${a.tokens > 1 ? "s" : ""}` : "aucun téléphone"}</Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </Ecran>
  );
}
