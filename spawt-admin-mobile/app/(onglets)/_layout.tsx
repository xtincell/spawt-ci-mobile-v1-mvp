// Trois onglets : Accueil (tableau de bord), Communauté, Restaurateurs. La cloche est dans l'en-tête.
// Sélection unique de l'app : fond noir, liseré or. Pastille rouge = actions en attente dans l'onglet.
import { Tabs, useFocusEffect } from "expo-router";
import { useCallback, useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ico, type NomIco } from "../../src/components/Ico";
import { AttenteCtx } from "../../src/lib/attente";
import { chargerAttente, useCharge } from "../../src/lib/donnees";
import { coins, couleurs, polices } from "../../src/theme";

const ONGLETS: { nom: string; libelle: string; ico: NomIco }[] = [
  { nom: "index", libelle: "Accueil", ico: "home" },
  { nom: "communaute", libelle: "Communauté", ico: "users" },
  { nom: "restaurateurs", libelle: "Restaurateurs", ico: "fork" },
];

export default function Onglets() {
  const { data, recharger } = useCharge(chargerAttente);
  useEffect(() => { const t = setInterval(() => void recharger(), 60_000); return () => clearInterval(t); }, [recharger]);
  useFocusEffect(useCallback(() => { void recharger(); }, [recharger]));
  const pastille = (nom: string) => {
    if (!data) return 0;
    if (nom === "communaute") return (data.signalements ?? 0) + (data.retours ?? 0) + (data.changements ?? 0) + (data.propositions ?? 0) + (data.lieuxProposes ?? 0);
    if (nom === "restaurateurs") return (data.paiements ?? 0) + (data.revendications ?? 0);
    return 0;
  };
  return (
    <AttenteCtx.Provider value={{ attente: data, relire: () => void recharger() }}>
      <Tabs screenOptions={{ headerShown: false }} tabBar={(p) => <Barre {...p} pastille={pastille} />}>
        {ONGLETS.map((o) => <Tabs.Screen key={o.nom} name={o.nom} options={{ title: o.libelle }} />)}
      </Tabs>
    </AttenteCtx.Provider>
  );
}

function Barre({ state, navigation, pastille }: { state: { index: number; routes: { key: string; name: string }[] }; navigation: { navigate: (n: string) => void }; pastille: (n: string) => number }) {
  const bas = useSafeAreaInsets().bottom;
  return (
    <View style={{ flexDirection: "row", borderTopWidth: 1, borderTopColor: couleurs.filet, backgroundColor: couleurs.blanc, paddingBottom: bas, height: 64 + bas }}>
      {state.routes.map((r, i) => {
        const o = ONGLETS.find((x) => x.nom === r.name);
        if (!o) return null;
        const on = state.index === i;
        const n = pastille(r.name);
        return (
          <Pressable key={r.key} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={n ? `${o.libelle}, ${n} en attente` : o.libelle} onPress={() => navigation.navigate(r.name)} style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 4 }}>
            <View style={{ width: 48, height: 30, borderRadius: coins.plein, alignItems: "center", justifyContent: "center", backgroundColor: on ? couleurs.noir : "transparent", borderWidth: on ? 1.5 : 0, borderColor: couleurs.or }}>
              <Ico nom={o.ico} taille={22} couleur={on ? couleurs.orClair : couleurs.gris} />
              {n > 0 ? (
                <Text style={{ position: "absolute", top: -6, right: -10, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: couleurs.rouge, color: couleurs.blanc, fontFamily: polices.gras, fontSize: 12, lineHeight: 20, textAlign: "center", paddingHorizontal: 5, overflow: "hidden" }}>{n}</Text>
              ) : null}
            </View>
            <Text style={{ fontFamily: on ? polices.moyen : polices.texte, fontSize: 12, color: on ? couleurs.noir : couleurs.gris }} numberOfLines={1}>{o.libelle}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
