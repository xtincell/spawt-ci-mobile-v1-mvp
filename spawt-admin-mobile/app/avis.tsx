// Avis récents (vrais avis, hors avis d'amorçage). Deux gestes en bas de chaque carte : garder, retirer.
// Retirer demande un motif, inscrit avec l'avis au journal de l'admin.
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { FeuilleMotif, type DemandeMotif } from "../src/components/Feuille";
import { Bouton, Carte, Chargement, Ecran, Etoiles, Message, Puces, Retour, Vide, Visage, date } from "../src/components/ui";
import { chargerAvis, garderAvis, libelleMarque, liensPhotos, retirerAvis, useCharge, type Avis } from "../src/lib/donnees";
import { useMembre } from "../src/lib/session";
import { coins, couleurs, esp, texte } from "../src/theme";

const FILTRES = [{ v: "tous", l: "Tous" }, { v: "photo", l: "Avec photo" }, { v: "signales", l: "Signalés" }] as const;

export default function AvisRecents() {
  const moi = useMembre();
  const [filtre, setFiltre] = useState<(typeof FILTRES)[number]["v"]>("tous");
  const { data, erreur, enCours, recharger } = useCharge(() => chargerAvis(filtre), [filtre]);
  const [demande, setDemande] = useState<DemandeMotif | null>(null);
  const [gardes, setGardes] = useState<Set<string>>(new Set());
  const [info, setInfo] = useState<string | null>(null);

  const garder = async (a: Avis) => {
    const ok = await garderAvis(a);
    if (ok) setGardes((g) => new Set(g).add(a.id));
    setInfo(ok ? "Avis gardé, inscrit au journal." : "Le journal n'a pas pu être écrit. Réessaie.");
  };
  const retirer = (a: Avis) => setDemande({
    titre: "Retirer cet avis",
    aide: "L'avis disparaît de l'app. Le motif est gardé au journal.",
    libelle: "Retirer",
    danger: true,
    min: 5,
    action: async (motif) => { await retirerAvis(a, moi.id, motif); setInfo("Avis retiré."); await recharger(); },
  });

  return (
    <Ecran rafraichir={recharger} enCours={enCours && !!data}>
      <Retour titre="Avis récents" />
      <Puces choix={FILTRES} valeur={filtre} onChange={setFiltre} />
      {info ? <Message texte={info} /> : null}
      {erreur ? <Message erreur texte="Les avis n'ont pas pu se charger." /> : null}
      {!data ? <Chargement /> : data.length === 0 ? <Vide texte="Aucun avis dans cette file." /> : data.map((a) => (
        <Carte key={a.id}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: esp.x2 }}>
            <Visage nom={a.spawters?.display_name ?? ""} />
            <View style={{ flex: 1 }}>
              <Text style={[texte.corpsFort, { color: couleurs.orProfond }]}>{a.spawters?.display_name ?? "Spawter"}{a.spawters?.is_banned ? " · banni" : ""}</Text>
              <Text style={texte.petit}>{a.places?.name ?? "Lieu"} · {date(a.created_at)}</Text>
            </View>
            <Etoiles n={a.note_etoiles} />
          </View>
          {a.texte_avis ? <Text style={texte.corps}>« {a.texte_avis} »</Text> : <Text style={[texte.petit, { color: couleurs.gris }]}>Note sans texte.</Text>}
          {a.flag_reason ? <Text style={[texte.petitFort, { color: couleurs.rouge }]}>Marqué par l'antifraude : {libelleMarque(a.flag_reason)}</Text> : null}
          {a.photos?.length ? <Photos chemins={a.photos} /> : null}
          <View style={{ flexDirection: "row", gap: esp.x2 }}>
            <Bouton partage libelle={gardes.has(a.id) ? "Gardé" : "Garder"} variante="sec" desactive={gardes.has(a.id)} onPress={() => void garder(a)} />
            <Bouton partage libelle="Retirer" variante="danger" onPress={() => retirer(a)} />
          </View>
        </Carte>
      ))}
      <FeuilleMotif demande={demande} fermer={() => setDemande(null)} />
    </Ecran>
  );
}

function Photos({ chemins }: { chemins: string[] }) {
  const [urls, setUrls] = useState<string[] | null>(null);
  useEffect(() => { void liensPhotos(chemins).then(setUrls).catch(() => setUrls([])); }, [chemins]);
  if (!urls) return <View style={{ height: 120, borderRadius: coins.photo, backgroundColor: couleurs.creme }} />;
  if (!urls.length) return <Text style={texte.petit}>{chemins.length} photo(s), non lisible(s) d'ici.</Text>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: esp.x2, paddingRight: esp.x6 }}>
      {urls.map((u) => <Image key={u} source={{ uri: u }} style={{ width: 200, height: 150, borderRadius: coins.photo, backgroundColor: couleurs.creme }} contentFit="cover" accessibilityLabel="Photo de l'avis" />)}
    </ScrollView>
  );
}
