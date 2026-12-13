// Briques d'écran de SPAWT Admin, aux mesures de l'app 63 : marge 16, coins 16 (cartes), 8 (photos),
// pleins (boutons), espacements 4/8/12/16/24, cibles d'au moins 44, Klinsman ≥ 16, Gotham ≥ 12.
import { router } from "expo-router";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSession } from "../lib/session";
import { cible, coins, couleurs, esp, polices, texte } from "../theme";
import { Ico, type NomIco } from "./Ico";

export function Ecran({ children, rafraichir, enCours, sansDefilement }: { children: ReactNode; rafraichir?: () => void; enCours?: boolean; sansDefilement?: boolean }) {
  if (sansDefilement) return <SafeAreaView style={st.ecran} edges={["top"]}><View style={[st.contenu, { flex: 1 }]}>{children}</View></SafeAreaView>;
  return (
    <SafeAreaView style={st.ecran} edges={["top"]}>
      <ScrollView
        contentContainerStyle={st.contenu}
        refreshControl={rafraichir ? <RefreshControl refreshing={!!enCours} onRefresh={rafraichir} colors={[couleurs.vertProfond]} /> : undefined}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

/** En-tête d'onglet : titre, cloche (réglages des notifications) et initiale du membre. */
export function EnTete({ titre, marque }: { titre?: string; marque?: boolean }) {
  const { s } = useSession();
  const initiale = s.etat === "equipe" ? s.membre.display_name.slice(0, 1).toUpperCase() : "·";
  return (
    <View style={st.entete}>
      {marque ? (
        <View style={st.marque}>
          <Text style={st.wordmark}>SPAWT</Text>
          <Text style={st.pastilleAdmin}>ADMIN</Text>
        </View>
      ) : (
        <Text style={texte.t26} accessibilityRole="header">{titre}</Text>
      )}
      <View style={st.droite}>
        <Pressable accessibilityRole="button" accessibilityLabel="Notifications" onPress={() => router.push("/notifications")} style={st.cible}>
          <Ico nom="bell" />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Mon compte" onPress={() => router.push("/compte")} style={st.avatar}>
          <Text style={st.avatarTxt}>{initiale}</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** En-tête d'un écran poussé : retour et titre. */
export function Retour({ titre, droite, fermer }: { titre: string; droite?: ReactNode; fermer?: boolean }) {
  return (
    <View style={st.retour}>
      <Pressable accessibilityRole="button" accessibilityLabel="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={st.cible}>
        <Ico nom={fermer ? "close" : "arrow-left"} />
      </Pressable>
      <Text style={[texte.t20, { flex: 1 }]} accessibilityRole="header" numberOfLines={1}>{titre}</Text>
      {droite}
    </View>
  );
}

type Variante = "pri" | "sec" | "danger";
export function Bouton({ libelle, onPress, variante = "pri", desactive, occupe, ico, style, partage }: { libelle: string; onPress: () => void; variante?: Variante; desactive?: boolean; occupe?: boolean; ico?: NomIco; style?: ViewStyle; partage?: boolean }) {
  const fond = variante === "pri" ? couleurs.vertProfond : couleurs.blanc;
  const encre = variante === "pri" ? couleurs.blancCasse : variante === "danger" ? couleurs.rouge : couleurs.noir;
  const bord = variante === "danger" ? couleurs.rouge : variante === "sec" ? couleurs.ligneForte : "transparent";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!desactive || !!occupe, busy: !!occupe }}
      disabled={desactive || occupe}
      onPress={onPress}
      style={({ pressed }) => [st.bouton, partage && { flexGrow: 1, flexBasis: 0 }, { backgroundColor: fond, borderColor: bord, opacity: desactive ? 0.4 : pressed ? 0.8 : 1 }, style]}
    >
      {occupe ? <ActivityIndicator color={encre} /> : ico ? <Ico nom={ico} taille={20} couleur={encre} /> : null}
      <Text style={[texte.bouton, { color: encre }]}>{libelle}</Text>
    </Pressable>
  );
}

/** Ligne de liste : pastille d'icône, titre, sous-titre, compteur ou chevron. Toute la ligne se touche. */
export function Ligne({ ico, titre, sous, compte, chaud, nouveau, onPress, dernier }: { ico: NomIco; titre: string; sous?: string; compte?: number | null; chaud?: boolean; nouveau?: boolean; onPress?: () => void; dernier?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={!onPress} style={({ pressed }) => [st.ligne, !dernier && st.ligneFilet, pressed && { opacity: 0.7 }]}>
      <View style={st.pastilleIco}><Ico nom={ico} /></View>
      <View style={{ flex: 1 }}>
        <Text style={texte.corpsFort}>{titre}</Text>
        {sous ? <Text style={texte.petit}>{sous}</Text> : null}
      </View>
      {nouveau ? <Text style={[st.compte, st.compteNouveau]}>Nouveau</Text> : null}
      {typeof compte === "number" ? <Text style={[st.compte, chaud && compte > 0 ? st.compteChaud : null]}>{compte}</Text> : null}
      {typeof compte !== "number" && !nouveau && onPress ? <Ico nom="chevron-right" /> : null}
    </Pressable>
  );
}

export function Tuile({ ico, n, libelle, onPress }: { ico: NomIco; n: number | null; libelle: string; onPress: () => void }) {
  const chaud = (n ?? 0) > 0;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${libelle} : ${n ?? "inconnu"}`} onPress={onPress} style={({ pressed }) => [st.tuile, chaud ? st.tuileChaude : st.tuileCalme, pressed && { opacity: 0.7 }]}>
      <Ico nom={ico} couleur={chaud ? couleurs.rouge : couleurs.noir} />
      <Text style={[texte.t20, { color: chaud ? couleurs.rouge : couleurs.gris }]}>{n === null ? "–" : n}</Text>
      <Text style={[texte.petitFort, { textAlign: "center" }]} numberOfLines={2}>{libelle}</Text>
    </Pressable>
  );
}

export function Carte({ children, papier, style }: { children: ReactNode; papier?: boolean; style?: ViewStyle }) {
  return <View style={[st.carte, papier ? st.cartePapier : st.carteBlanche, style]}>{children}</View>;
}

export function Puces<T extends string>({ choix, valeur, onChange }: { choix: readonly { v: T; l: string }[]; valeur: T; onChange: (v: T) => void }) {
  return (
    <View style={st.puces}>
      {choix.map((c) => {
        const on = c.v === valeur;
        return (
          <Pressable key={c.v} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onChange(c.v)} style={[st.puce, on && st.puceOn]}>
            <Text style={[texte.petitFort, { color: on ? couleurs.blancCasse : couleurs.noir }]}>{c.l}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Vide({ texte: t }: { texte: string }) {
  return (
    <View style={st.vide}>
      <Ico nom="check" couleur={couleurs.vertChat} />
      <Text style={[texte.corps, { textAlign: "center" }]}>{t}</Text>
    </View>
  );
}

export function Message({ texte: t, erreur }: { texte: string; erreur?: boolean }) {
  return <Text accessibilityLiveRegion="polite" style={[st.message, erreur ? st.messageErreur : st.messageOk]}>{t}</Text>;
}

export function Chargement() {
  return <View style={st.vide}><ActivityIndicator color={couleurs.vertProfond} /></View>;
}

export function Saisie({ valeur, onChange, placeholder, multiligne, secret, clavier, label }: { valeur: string; onChange: (v: string) => void; placeholder?: string; multiligne?: boolean; secret?: boolean; clavier?: "email-address" | "default"; label: string }) {
  return (
    <TextInput
      accessibilityLabel={label}
      value={valeur}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={couleurs.gris}
      secureTextEntry={secret}
      autoCapitalize={clavier === "email-address" || secret ? "none" : "sentences"}
      autoCorrect={!secret && clavier !== "email-address"}
      keyboardType={clavier ?? "default"}
      multiline={multiligne}
      style={[st.saisie, multiligne && { minHeight: 88, textAlignVertical: "top", paddingTop: esp.x3 }]}
    />
  );
}

export function Interrupteur({ valeur, onChange, label }: { valeur: boolean; onChange: (v: boolean) => void; label: string }) {
  return <Switch accessibilityLabel={label} value={valeur} onValueChange={onChange} trackColor={{ true: couleurs.vertChat, false: "#D5D0C4" }} thumbColor={couleurs.blanc} />;
}

export function Etoiles({ n, taille = 16 }: { n: number; taille?: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 2 }} accessibilityLabel={`${n} sur 5`}>
      {[1, 2, 3, 4, 5].map((i) => <Ico key={i} nom="star" taille={taille} couleur={couleurs.orProfond} plein={i <= n ? couleurs.or : undefined} />)}
    </View>
  );
}

export function Visage({ nom }: { nom: string }) {
  return <View style={st.visage}><Text style={st.visageTxt}>{(nom || "·").slice(0, 1).toUpperCase()}</Text></View>;
}

export function date(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export const st = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: couleurs.blanc },
  contenu: { paddingHorizontal: esp.x4, paddingBottom: esp.x8, gap: esp.x4 },
  entete: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 56, paddingTop: esp.x2 },
  marque: { flexDirection: "row", alignItems: "center", gap: esp.x2 },
  wordmark: { fontFamily: polices.titre, fontSize: 22, letterSpacing: 0.44, color: couleurs.noir },
  pastilleAdmin: { fontFamily: polices.gras, fontSize: 12, letterSpacing: 1, color: couleurs.orClair, backgroundColor: couleurs.noir, borderRadius: coins.plein, paddingHorizontal: 9, paddingVertical: 4, overflow: "hidden" },
  droite: { flexDirection: "row", alignItems: "center", gap: esp.x1 },
  cible: { width: cible, height: cible, alignItems: "center", justifyContent: "center" },
  avatar: { width: cible, height: cible, borderRadius: coins.plein, backgroundColor: couleurs.vertProfond, alignItems: "center", justifyContent: "center" },
  avatarTxt: { fontFamily: polices.titre, fontSize: 16, color: couleurs.blancCasse },
  retour: { flexDirection: "row", alignItems: "center", gap: esp.x2, minHeight: 56, paddingTop: esp.x2 },
  bouton: { minHeight: 48, borderRadius: coins.plein, borderWidth: 1.5, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: esp.x2, paddingHorizontal: esp.x6 },
  ligne: { flexDirection: "row", alignItems: "center", gap: esp.x3, minHeight: 64, paddingVertical: esp.x2 },
  ligneFilet: { borderBottomWidth: 1, borderBottomColor: couleurs.filet },
  pastilleIco: { width: 40, height: 40, borderRadius: coins.plein, backgroundColor: couleurs.creme, alignItems: "center", justifyContent: "center" },
  compte: { fontFamily: polices.gras, fontSize: 12, color: couleurs.graphite, backgroundColor: couleurs.creme, borderRadius: coins.plein, paddingHorizontal: 9, paddingVertical: 4, overflow: "hidden", minWidth: 28, textAlign: "center" },
  compteChaud: { backgroundColor: couleurs.rouge, color: couleurs.blanc },
  compteNouveau: { backgroundColor: couleurs.blanc, borderWidth: 1, borderColor: couleurs.gris },
  tuile: { flex: 1, minHeight: 92, borderRadius: coins.carte, padding: esp.x3, alignItems: "center", gap: esp.x1 },
  tuileCalme: { backgroundColor: couleurs.blanc, borderWidth: 1, borderColor: couleurs.filet },
  tuileChaude: { backgroundColor: couleurs.blanc, borderWidth: 2, borderColor: couleurs.rouge },
  carte: { borderRadius: coins.carte, padding: esp.x4, gap: esp.x3 },
  cartePapier: { backgroundColor: couleurs.papier },
  carteBlanche: { backgroundColor: couleurs.blanc, borderWidth: 1, borderColor: couleurs.filet },
  puces: { flexDirection: "row", flexWrap: "wrap", gap: esp.x2 },
  puce: { minHeight: 44, borderRadius: coins.plein, paddingHorizontal: esp.x4, justifyContent: "center", borderWidth: 1, borderColor: couleurs.ligneForte },
  puceOn: { backgroundColor: couleurs.noir, borderColor: couleurs.or, borderWidth: 1.5 },
  vide: { alignItems: "center", gap: esp.x2, paddingVertical: esp.x8 },
  message: { fontFamily: polices.moyen, fontSize: 14, lineHeight: 21, borderRadius: coins.carte, padding: esp.x3, overflow: "hidden" },
  messageOk: { backgroundColor: couleurs.creme, color: couleurs.vertProfond },
  messageErreur: { backgroundColor: "#F6E1DE", color: couleurs.rouge },
  saisie: { minHeight: 48, borderRadius: coins.carte, borderWidth: 1, borderColor: couleurs.ligneForte, paddingHorizontal: esp.x4, fontFamily: polices.texte, fontSize: 16, color: couleurs.noir, backgroundColor: couleurs.blanc },
  visage: { width: 32, height: 32, borderRadius: coins.plein, backgroundColor: couleurs.vertProfond, alignItems: "center", justifyContent: "center" },
  visageTxt: { fontFamily: polices.titre, fontSize: 16, color: couleurs.blancCasse },
  rangee: { flexDirection: "row", gap: esp.x2, alignItems: "center" },
});
