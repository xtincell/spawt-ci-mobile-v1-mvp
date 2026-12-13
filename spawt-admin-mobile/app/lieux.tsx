// Lieux : recherche, et les fiches sans photo d'abord quand on vient du tableau de bord.
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ico } from "../src/components/Ico";
import { Chargement, Ecran, Message, Puces, Retour, Saisie, Vide } from "../src/components/ui";
import { chargerLieux, useCharge } from "../src/lib/donnees";
import { coins, couleurs, esp, texte } from "../src/theme";

const FILTRES = [{ v: "tous", l: "Tous" }, { v: "sansPhoto", l: "Sans photo" }] as const;

export default function Lieux() {
  const p = useLocalSearchParams<{ filtre?: string }>();
  const [filtre, setFiltre] = useState<"tous" | "sansPhoto">(p.filtre === "sansPhoto" ? "sansPhoto" : "tous");
  const [recherche, setRecherche] = useState("");
  const { data, erreur, enCours, recharger } = useCharge(() => chargerLieux(recherche, filtre), [recherche, filtre]);
  return (
    <Ecran rafraichir={recharger} enCours={enCours && !!data}>
      <Retour titre="Lieux" />
      <Saisie label="Chercher un lieu" valeur={recherche} onChange={setRecherche} placeholder="Chercher par nom" />
      <Puces choix={FILTRES} valeur={filtre} onChange={setFiltre} />
      {erreur ? <Message erreur texte="Les lieux n'ont pas pu se charger." /> : null}
      {!data ? <Chargement /> : data.length === 0 ? <Vide texte="Aucun lieu trouvé." /> : (
        <View>
          {data.map((l, n) => (
            <Pressable key={l.id} accessibilityRole="button" onPress={() => router.push(`/lieu/${l.id}` as never)} style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: esp.x3, minHeight: 72, paddingVertical: esp.x2, borderBottomWidth: n === data.length - 1 ? 0 : 1, borderBottomColor: couleurs.filet }, pressed && { opacity: 0.7 }]}>
              {l.cover_photo_url ? <Image source={{ uri: l.cover_photo_url }} style={{ width: 56, height: 56, borderRadius: coins.photo, backgroundColor: couleurs.creme }} contentFit="cover" /> : (
                <View style={{ width: 56, height: 56, borderRadius: coins.photo, borderWidth: 1.5, borderStyle: "dashed", borderColor: couleurs.gris, alignItems: "center", justifyContent: "center" }}><Ico nom="camera" couleur={couleurs.gris} /></View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={texte.corpsFort}>{l.name}</Text>
                <Text style={texte.petit}>{[l.neighborhood, (l.cuisine ?? []).join(", ")].filter(Boolean).join(" · ")}{l.is_published ? "" : " · brouillon"}</Text>
              </View>
              <Ico nom="chevron-right" />
            </Pressable>
          ))}
        </View>
      )}
    </Ecran>
  );
}
