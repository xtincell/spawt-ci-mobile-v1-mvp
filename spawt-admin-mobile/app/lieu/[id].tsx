// Fiche d'un lieu côté équipe : photo de couverture, logo (le macaron de l'app), menu, ADN.
// Les photos vont dans le seau public place-covers ; poser une photo ou un logo demande la migration
// 0108 (droits d'écriture de l'équipe sur ce seau, colonne logo_url). Sans elle, l'écran le dit.
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { Bouton, Carte, Chargement, Ecran, Message, Retour } from "../../src/components/ui";
import { journaliser } from "../../src/lib/audit";
import { chargerLieu, useCharge } from "../../src/lib/donnees";
import { db, urlPublique } from "../../src/lib/supabase";
import { coins, couleurs, esp, texte } from "../../src/theme";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX = 5 * 1024 * 1024;

export default function FicheLieu() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, erreur, enCours, recharger } = useCharge(() => chargerLieu(id), [id]);
  const [occupe, setOccupe] = useState<"cover" | "logo" | null>(null);
  const [info, setInfo] = useState<{ t: string; e?: boolean } | null>(null);

  const poser = async (quoi: "cover" | "logo") => {
    if (!data) return;
    setInfo(null);
    const choix = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: quoi === "cover" ? [4, 3] : [1, 1], quality: 0.85 });
    if (choix.canceled || !choix.assets[0]) return;
    const a = choix.assets[0];
    const type = a.mimeType ?? "image/jpeg";
    const ext = TYPES[type];
    if (!ext) { setInfo({ t: "Format refusé : JPEG, PNG ou WebP seulement.", e: true }); return; }
    if (a.fileSize && a.fileSize > MAX) { setInfo({ t: "Image trop lourde (5 Mo au plus).", e: true }); return; }
    setOccupe(quoi);
    try {
      const corps = await (await fetch(a.uri)).arrayBuffer();
      if (corps.byteLength > MAX) throw new Error("trop_lourd");
      const chemin = `${data.lieu.id}/${quoi}-${Date.now()}.${ext}`;
      const up = await db.storage.from("place-covers").upload(chemin, corps, { contentType: type, upsert: false });
      if (up.error) throw new Error("televersement");
      const url = urlPublique("place-covers", chemin);
      const champ = quoi === "cover" ? "cover_photo_url" : "logo_url";
      const avant = quoi === "cover" ? data.lieu.cover_photo_url : data.lieu.logo_url ?? null;
      const maj = await db.from("places").update({ [champ]: url }).eq("id", data.lieu.id).select("id").single();
      if (maj.error) throw new Error("fiche");
      await journaliser({ action: "place_update", type: "place", id: data.lieu.id, avant: { [champ]: avant }, apres: { [champ]: url } });
      setInfo({ t: quoi === "cover" ? "Photo de couverture posée." : "Logo posé." });
      await recharger();
    } catch (e) {
      const m = String(e);
      setInfo({ t: m.includes("televersement") || m.includes("fiche") ? "Le serveur n'accepte pas encore les photos depuis l'app : il faut la migration 0108." : m.includes("trop_lourd") ? "Image trop lourde (5 Mo au plus)." : "La photo n'a pas pu partir. Réessaie.", e: true });
    } finally {
      setOccupe(null);
    }
  };

  return (
    <Ecran rafraichir={recharger} enCours={enCours && !!data}>
      <Retour titre={data?.lieu.name ?? "Fiche"} />
      {erreur ? <Message erreur texte="La fiche n'a pas pu se charger." /> : null}
      {info ? <Message erreur={info.e} texte={info.t} /> : null}
      {!data ? <Chargement /> : (
        <>
          <Text style={texte.petit}>{[data.lieu.neighborhood, (data.lieu.cuisine ?? []).join(", "), data.lieu.is_published ? "publié" : "brouillon"].filter(Boolean).join(" · ")}</Text>
          {data.lieu.cover_photo_url ? (
            <Image source={{ uri: data.lieu.cover_photo_url }} style={{ width: "100%", aspectRatio: 4 / 3, borderRadius: coins.photo, backgroundColor: couleurs.creme }} contentFit="cover" accessibilityLabel="Photo de couverture" />
          ) : (
            <View style={{ width: "100%", aspectRatio: 4 / 3, borderRadius: coins.photo, borderWidth: 1.5, borderStyle: "dashed", borderColor: couleurs.gris, alignItems: "center", justifyContent: "center" }}>
              <Text style={texte.corps}>Pas encore de photo : à toi de la poser.</Text>
            </View>
          )}
          <Bouton libelle={data.lieu.cover_photo_url ? "Changer la photo" : "Poser une photo"} ico="camera" onPress={() => void poser("cover")} occupe={occupe === "cover"} desactive={!!occupe} />

          <Carte>
            <View style={{ flexDirection: "row", alignItems: "center", gap: esp.x3 }}>
              {data.lieu.logo_url ? <Image source={{ uri: data.lieu.logo_url }} style={{ width: 72, height: 72, borderRadius: coins.plein, backgroundColor: couleurs.creme }} contentFit="cover" /> : (
                <View style={{ width: 72, height: 72, borderRadius: coins.plein, borderWidth: 1.5, borderStyle: "dashed", borderColor: couleurs.gris }} />
              )}
              <View style={{ flex: 1 }}>
                <Text style={texte.t16}>Logo</Text>
                <Text style={texte.petit}>{!data.logo ? "Le logo attend la migration 0108 (la colonne n'existe pas encore)." : data.lieu.logo_url ? "Le macaron de l'app porte ce logo." : "Sans logo, l'app montre l'initiale du lieu."}</Text>
              </View>
            </View>
            <Bouton libelle={data.lieu.logo_url ? "Changer le logo" : "Poser le logo"} variante="sec" ico="image" onPress={() => void poser("logo")} occupe={occupe === "logo"} desactive={!!occupe || !data.logo} />
          </Carte>

          <Carte>
            <Text style={texte.t16}>Menu</Text>
            {data.plats.length ? data.plats.slice(0, 20).map((p) => (
              <View key={p.id} style={{ flexDirection: "row", justifyContent: "space-between", gap: esp.x2 }}>
                <Text style={[texte.corps, { flex: 1 }]}>{p.name}</Text>
                {p.price_xof ? <Text style={texte.corpsFort}>{p.price_xof.toLocaleString("fr-FR")} F</Text> : null}
              </View>
            )) : <Text style={texte.corps}>Aucun plat saisi pour ce lieu.</Text>}
            {(data.lieu.menu_urls?.length ?? 0) > 0 ? <Text style={texte.petit}>{data.lieu.menu_urls!.length} photo(s) de menu sur la fiche.</Text> : null}
          </Carte>
          <Bouton libelle="Remplir l'ADN des lieux" variante="sec" ico="spark" onPress={() => router.push("/adn")} />
        </>
      )}
    </Ecran>
  );
}
