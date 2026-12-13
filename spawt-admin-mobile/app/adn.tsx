// ADN en série, au pouce : la page web admin.spawt.online/adn-en-serie portée au téléphone.
// Cinq curseurs à cinq crans (le cran du milieu = « Je ne sais pas »), ce que les faits disent est
// pré-coché. Enregistrement par set_place_editorial_adn : réservé à l'équipe, refuse d'écraser une
// modification concurrente, trace l'historique éditorial et recalcule l'ADN du lieu.
import { Image } from "expo-image";
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Bouton, Chargement, Ecran, Message, Retour } from "../src/components/ui";
import { ANSWER_VALUES, POSTURE_QUESTIONS, answerLabel, budgetTier, emptyAnswers, needsQualification, prefill, toAxes, type AdnAxis, type Answers, type PlaceToQualify } from "../src/lib/adn";
import { db } from "../src/lib/supabase";
import { coins, couleurs, esp, texte } from "../src/theme";

const AXES: readonly AdnAxis[] = POSTURE_QUESTIONS.map((q) => q.axis);
const SELECT = "id,name,neighborhood,cuisine,price_tier,avg_ticket_xof,cover_photo_url,place_adn(updated_at," + AXES.map((a) => "base_" + a).join(",") + ")";
const BOUTS: Record<AdnAxis, [string, string]> = {
  axe_local_international: ["D'ici", "D'ailleurs"],
  axe_informel_etabli: ["Tout-venant", "Établi"],
  axe_budget_premium: ["Bas, assumé", "Élitiste"],
  axe_decontracte_habille: ["Relax", "Décorum"],
  axe_populaire_prive: ["Connu de tous", "Adresse cachée"],
};

type Ligne = Omit<PlaceToQualify, "adn_updated_at" | "base"> & { place_adn: Record<string, unknown> | Record<string, unknown>[] | null };
function versLieu(r: Ligne): PlaceToQualify | null {
  const adn = Array.isArray(r.place_adn) ? r.place_adn[0] : r.place_adn;
  if (!adn || typeof adn.updated_at !== "string") return null;
  const base = {} as Record<AdnAxis, number>;
  for (const a of AXES) base[a] = Number(adn["base_" + a] ?? 0) || 0;
  return { id: r.id, name: r.name, neighborhood: r.neighborhood, cuisine: r.cuisine, price_tier: r.price_tier, avg_ticket_xof: r.avg_ticket_xof, cover_photo_url: r.cover_photo_url, adn_updated_at: adn.updated_at, base };
}
const MESSAGES: Record<string, string> = {
  adn_revision_conflict: "Ce lieu vient d'être modifié ailleurs. Actualise la liste avant de reprendre.",
  staff_required: "Cet enregistrement est réservé à l'équipe SPAWT.",
};

export default function AdnEnSerie() {
  const [file, setFile] = useState<PlaceToQualify[] | null>(null);
  const [i, setI] = useState(0);
  const [reponses, setReponses] = useState<Answers>(emptyAnswers);
  const [faits, setFaits] = useState(0);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");

  const montrer = useCallback((liste: PlaceToQualify[], at: number) => {
    setFile(liste); setI(at);
    const l = liste[at];
    setReponses(l ? prefill(l) : emptyAnswers());
  }, []);
  const charger = useCallback(async () => {
    setErreur("");
    const r = await db.from("places").select(SELECT).eq("is_published", true).eq("city_code", "abidjan").order("name").limit(1000);
    if (r.error) { setErreur("Les lieux n'ont pas pu se charger. Vérifie le réseau."); setFile([]); return; }
    montrer(((r.data ?? []) as unknown as Ligne[]).map(versLieu).filter((p): p is PlaceToQualify => !!p && needsQualification(p)), 0);
  }, [montrer]);
  useEffect(() => { void charger(); }, [charger]);

  const lieu = file?.[i];
  const enregistrer = async () => {
    if (!lieu || occupe || !file) return;
    setOccupe(true); setErreur("");
    const { error } = await db.rpc("set_place_editorial_adn", { p_place_id: lieu.id, p_axes: toAxes(reponses), p_expected_updated_at: lieu.adn_updated_at });
    setOccupe(false);
    if (error) {
      const code = Object.keys(MESSAGES).find((k) => error.message?.includes(k));
      setErreur(code ? MESSAGES[code]! : "Rien n'a été enregistré. Réessaie.");
      return;
    }
    setFaits((n) => n + 1);
    const reste = file.filter((p) => p.id !== lieu.id);
    montrer(reste, Math.min(i, Math.max(0, reste.length - 1)));
  };
  const passer = () => { if (file && file.length > 1) montrer(file, i + 1 < file.length ? i + 1 : 0); };
  const palier = lieu ? budgetTier(lieu) : null;

  return (
    <Ecran>
      <Retour titre="ADN en série" fermer droite={file ? <Text style={[texte.petitFort, { color: couleurs.gris }]}>{file.length ? `${i + 1} sur ${file.length}` : ""}</Text> : null} />
      {faits ? <Message texte={`${faits} enregistré${faits > 1 ? "s" : ""} pendant cette séance.`} /> : null}
      {erreur ? <Message erreur texte={erreur} /> : null}
      {!file ? <Chargement /> : !lieu ? <Message texte="Tous les lieux publiés d'Abidjan ont un ADN éditorial." /> : (
        <>
          <View style={{ flexDirection: "row", gap: esp.x3, alignItems: "center" }}>
            {lieu.cover_photo_url ? <Image source={{ uri: lieu.cover_photo_url }} style={{ width: 56, height: 56, borderRadius: coins.photo }} contentFit="cover" /> : (
              <View style={{ width: 56, height: 56, borderRadius: coins.photo, borderWidth: 1.5, borderStyle: "dashed", borderColor: couleurs.gris }} />
            )}
            <View style={{ flex: 1 }}>
              <Text style={texte.t20}>{lieu.name}</Text>
              <Text style={texte.petit}>{[lieu.neighborhood, (lieu.cuisine ?? []).join(", ")].filter(Boolean).join(" · ") || "Quartier et cuisine à compléter"}{palier ? ` · panier ${palier} sur 4` : ""}</Text>
            </View>
          </View>
          {POSTURE_QUESTIONS.map((q) => {
            const v = reponses[q.axis];
            const pre = lieu && prefill(lieu)[q.axis] === v && v !== 0;
            return (
              <View key={q.axis}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: esp.x2 }}>
                  <Text style={texte.corpsFort}>{q.question}</Text>
                  {v !== 0 ? <Text style={[texte.petitFort, { color: couleurs.orProfond }]}>{answerLabel(q, v)}{pre ? " · pré-coché" : ""}</Text> : null}
                </View>
                <View accessibilityRole="radiogroup" accessibilityLabel={q.question} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <View style={{ position: "absolute", left: 22, right: 22, height: 1.5, backgroundColor: couleurs.filet }} />
                  {ANSWER_VALUES.map((val) => {
                    // « Je ne sais pas » (0) est l'état neutre : il ne prend jamais l'allure d'un choix.
                    const on = v === val && val !== 0;
                    return (
                      <Pressable key={val} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={answerLabel(q, val)} onPress={() => setReponses((r) => ({ ...r, [q.axis]: val }))} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
                        <View style={on
                          ? { width: 24, height: 24, borderRadius: 12, backgroundColor: couleurs.noir, borderWidth: 2, borderColor: couleurs.or }
                          : val === 0
                            ? { width: 12, height: 12, borderRadius: 6, backgroundColor: couleurs.gris }
                            : { width: 16, height: 16, borderRadius: 8, backgroundColor: couleurs.blanc, borderWidth: 1.5, borderColor: couleurs.gris }} />
                      </Pressable>
                    );
                  })}
                </View>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={texte.petit}>{BOUTS[q.axis][0]}</Text>
                  <Text style={texte.petit}>{BOUTS[q.axis][1]}</Text>
                </View>
              </View>
            );
          })}
          <View style={{ flexDirection: "row", gap: esp.x2 }}>
            <Bouton partage libelle="Passer" variante="sec" onPress={passer} desactive={occupe || file.length < 2} style={{ flexGrow: 0, flexBasis: "33%" }} />
            <Bouton partage libelle="Enregistrer et suivant" onPress={() => void enregistrer()} occupe={occupe} desactive={Object.values(reponses).every((v) => v === 0)} />
          </View>
        </>
      )}
    </Ecran>
  );
}
