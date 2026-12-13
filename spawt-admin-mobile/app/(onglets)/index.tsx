// Accueil : le tableau de bord. Trois blocs dans l'ordre de l'urgence : ce qui attend une action,
// l'ADN à remplir, puis l'activité. Tout est lu en direct dans la base de production.
import { router, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { Text, View } from "react-native";
import type { NomIco } from "../../src/components/Ico";
import { Bouton, Carte, Chargement, EnTete, Message, Tuile, Ecran } from "../../src/components/ui";
import { chargerTableau, totalAttente, useCharge, type Tableau } from "../../src/lib/donnees";
import { coins, couleurs, esp, texte } from "../../src/theme";

const FILES: { cle: keyof Tableau["attente"]; ico: NomIco; libelle: string; lien: string }[] = [
  { cle: "signalements", ico: "star", libelle: "Avis signalés", lien: "/signalements" },
  { cle: "retours", ico: "bug", libelle: "Bugs et retours", lien: "/retours" },
  { cle: "changements", ico: "clock", libelle: "Changements", lien: "/changements" },
  { cle: "propositions", ico: "pencil", libelle: "Propositions", lien: "/propositions" },
  { cle: "lieuxProposes", ico: "pin", libelle: "Lieux proposés", lien: "/lieux-proposes" },
  { cle: "paiements", ico: "crown", libelle: "Paiements Gold", lien: "/paiements" },
];

export default function Accueil() {
  const { data: t, erreur, enCours, recharger } = useCharge(chargerTableau);
  useFocusEffect(useCallback(() => { void recharger(); }, [recharger]));
  const total = t ? totalAttente(t.attente) : 0;
  const faits = t ? t.lieuxPublies - t.sansAdn : 0;
  return (
    <Ecran rafraichir={recharger} enCours={enCours && !!t}>
      <EnTete marque />
      {erreur && !t ? <Message erreur texte="Le tableau de bord n'a pas pu se charger. Tire vers le bas pour réessayer." /> : null}
      {!t ? <Chargement /> : (
        <>
          <Text style={texte.t26} accessibilityRole="header">
            {total === 0 ? "Rien n'attend l'équipe" : total === 1 ? "1 action t'attend" : `${total} actions t'attendent`}
          </Text>
          <View style={{ gap: esp.x2 }}>
            {[0, 3].map((d) => (
              <View key={d} style={{ flexDirection: "row", gap: esp.x2 }}>
                {FILES.slice(d, d + 3).map((f) => <Tuile key={f.cle} ico={f.ico} n={t.attente[f.cle]} libelle={f.libelle} onPress={() => router.push(f.lien as never)} />)}
              </View>
            ))}
          </View>
          {t.attente.revendications !== null && t.attente.revendications > 0 ? (
            <Bouton variante="sec" ico="doc" libelle={`${t.attente.revendications} revendication${t.attente.revendications > 1 ? "s" : ""} de fiche`} onPress={() => router.push("/revendications")} />
          ) : null}

          <Carte papier>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: esp.x2 }}>
              <Text style={[texte.t20, { flex: 1 }]}>{t.sansAdn} lieu{t.sansAdn > 1 ? "x" : ""} sans ADN</Text>
              <Text style={[texte.petitFort, { color: couleurs.gris }]}>{faits} / {t.lieuxPublies} faits</Text>
            </View>
            <View style={{ height: 8, borderRadius: coins.plein, backgroundColor: couleurs.filet, overflow: "hidden" }}>
              <View style={{ height: 8, width: `${t.lieuxPublies ? Math.round((faits / t.lieuxPublies) * 100) : 0}%`, backgroundColor: couleurs.vertChat, borderRadius: coins.plein }} />
            </View>
            {t.sansAdn > 0 ? <Bouton libelle="Remplir l'ADN" onPress={() => router.push("/adn")} /> : <Text style={texte.corps}>Tous les lieux publiés d'Abidjan ont leur ADN.</Text>}
          </Carte>

          <Text style={texte.rubrique}>Cette semaine</Text>
          <View style={{ flexDirection: "row", gap: esp.x2 }}>
            <Chiffre v={t.spawters} l={`Spawters · ${t.spawters7j ? `+${t.spawters7j}` : "aucun"} en 7 jours`} />
            <Chiffre v={t.avis} l={`Avis réels · ${t.avis7j ? `+${t.avis7j}` : "aucun"} en 7 jours`} />
          </View>
          <Serie titre="Nouveaux comptes, 14 jours" valeurs={t.serie.map((j) => j.comptes)} />
          <Serie titre="Avis, 14 jours" valeurs={t.serie.map((j) => j.avis)} />
          <Serie titre="Ouvertures de l'app, 14 jours" valeurs={t.serie.map((j) => j.ouvertures)} />
          <View style={{ flexDirection: "row", gap: esp.x2 }}>
            <Chiffre v={t.joignables} l="Spawters joignables par notification" />
            <Chiffre v={t.sansPhoto} l={`Lieux sans photo sur ${t.lieuxPublies}`} onPress={() => router.push("/lieux?filtre=sansPhoto" as never)} />
          </View>
        </>
      )}
    </Ecran>
  );
}

function Chiffre({ v, l, onPress }: { v: number; l: string; onPress?: () => void }) {
  return (
    <View style={{ flex: 1, borderRadius: coins.carte, borderWidth: 1, borderColor: couleurs.filet, padding: esp.x3, gap: esp.x1 }}>
      <Text style={texte.t20}>{v}</Text>
      <Text style={texte.petit}>{l}</Text>
      {onPress ? <Text onPress={onPress} accessibilityRole="link" style={[texte.petitFort, { color: couleurs.vertProfond, minHeight: 24 }]}>Voir</Text> : null}
    </View>
  );
}

function Serie({ titre, valeurs }: { titre: string; valeurs: number[] }) {
  const max = Math.max(1, ...valeurs);
  const somme = valeurs.reduce((a, b) => a + b, 0);
  return (
    <View style={{ gap: esp.x1 }} accessible accessibilityLabel={`${titre} : ${somme} au total`}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={texte.petit}>{titre}</Text>
        <Text style={texte.petitFort}>{somme}</Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: esp.x1, height: 48 }}>
        {valeurs.map((v, i) => (
          <View key={i} style={{ flex: 1, height: v ? Math.max(6, (v / max) * 48) : 4, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: v ? couleurs.vertChat : couleurs.filet }} />
        ))}
      </View>
    </View>
  );
}

