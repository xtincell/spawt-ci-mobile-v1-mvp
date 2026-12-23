// Paramètres › Connexion (onboarding v2) : les portes d'entrée du compte.
// - Numéro : vérifié (compte créé par numéro) ou « à vérifier » (compte Google, migration 0109).
//   Absent : une invitation à l'ajouter, jamais un constat.
// - Google : lié, ou une tuile en pointillé « Ajoute ton compte Google ». Un toucher ouvre le choix du
//   compte Google puis le relie au compte existant (`linkIdentity`) : même Palais, mêmes avis.
import { MotionPressable, MotionView } from "../../src/motion";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { useFocusEffect, useRouter } from "expo-router";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../src/theme/ThemeProvider";
import { useSpawterStore } from "../../src/store/spawter-store";
import { lireConnexion, lierCompteGoogle, type EtatConnexion } from "../../src/lib/connexion-v2";
import { masquerEmail, masquerNumero } from "../../src/lib/onboarding-v2";
import { EnteteV2, VoixDuChat } from "../../src/components/onboarding/OnbV2";
import { LogoGoogle } from "../../src/components/auth/LogoGoogle";
import { Ico } from "../../src/components/primitives/Ico";

export default function ConnexionScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const phoneVerifie = useSpawterStore((s) => s.spawter?.phone_e164 ?? null);
  const [etat, setEtat] = useState<EtatConnexion | null>(null);
  const [liaison, setLiaison] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);

  const charger = useCallback(async () => {
    setEtat(await lireConnexion(phoneVerifie));
  }, [phoneVerifie]);

  // Relu à chaque retour sur l'écran : après l'ajout du numéro, la ligne passe à « à vérifier ».
  useFocusEffect(useCallback(() => { void charger(); }, [charger]));

  const lier = async () => {
    if (liaison) return;
    setLiaison(true);
    setMessage(null);
    const issue = await lierCompteGoogle(useSpawterStore.getState().spawter?.id);
    if (issue.kind === "lie") {
      setMessage({ ok: true, texte: t("onboardingV2.lier_ok") });
      setEtat((prev) => prev ? { ...prev, google: { email: issue.email } } : prev);
    } else if (issue.kind === "erreur") {
      setMessage({ ok: false, texte: t(`onboardingV2.lier_${issue.raison}`) });
    }
    setLiaison(false);
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: theme.colors.surface.base }}>
      <ScrollView contentContainerStyle={{ padding: theme.spacing.base, gap: theme.spacing.base }}>
        <EnteteV2 compteur={t("settings.title")} />
        <Text accessibilityRole="header" style={{ ...theme.typography.preset.h1, color: theme.colors.text.primary }}>
          {t("onboardingV2.connexion_titre")}
        </Text>

        {etat === null ? <ActivityIndicator color={theme.colors.brand.accent} /> : (
          <MotionView preset="rise" style={{ gap: theme.spacing.base }}>
            {etat.numero ? (
              <Ligne
                icone={<Ico name="send" size={20} color={theme.colors.text.primary} />}
                titre={t("onboardingV2.connexion_numero")}
                texte={t(etat.numero.verifie ? "onboardingV2.connexion_numero_verifie" : "onboardingV2.connexion_numero_a_verifier", { numero: masquerNumero(etat.numero.e164) })}
              />
            ) : (
              <Invitation
                testID="connexion-ajouter-numero"
                icone={<Ico name="send" size={20} color={theme.colors.text.primary} />}
                titre={t("onboardingV2.connexion_numero_ajouter")}
                texte={t("onboardingV2.numero_texte")}
                onPress={() => router.push("/connexion/numero")}
              />
            )}

            {etat.google ? (
              <Ligne
                icone={<LogoGoogle size={20} />}
                titre={t("onboardingV2.connexion_google")}
                texte={t("onboardingV2.connexion_google_lie", { email: masquerEmail(etat.google.email) })}
                fin={<MotionView preset="pop"><Ico name="check" size={20} color={theme.colors.brand.accent} /></MotionView>}
              />
            ) : (
              <Invitation
                testID="connexion-lier-google"
                icone={liaison ? <ActivityIndicator color={theme.colors.text.primary} /> : <LogoGoogle size={20} />}
                titre={t("onboardingV2.lier_titre")}
                texte={t("onboardingV2.lier_texte")}
                onPress={() => void lier()}
                occupe={liaison}
              />
            )}

            {message ? (
              message.ok ? <VoixDuChat texte={message.texte} /> : (
                <Text testID="connexion-erreur" style={{ ...theme.typography.preset.small, color: theme.colors.state.danger }}>{message.texte}</Text>
              )
            ) : !etat.google ? <VoixDuChat texte={t("onboardingV2.lier_chat")} /> : null}
          </MotionView>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Une porte déjà ouverte : picto dans un rond crème, titre, détail masqué. */
function Ligne({ icone, titre, texte, fin }: { icone: React.ReactNode; titre: string; texte: string; fin?: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ minHeight: 64, flexDirection: "row", alignItems: "center", gap: theme.spacing.md, paddingVertical: theme.spacing.sm, borderBottomWidth: 1, borderBottomColor: theme.colors.border.hairline }}>
      <Rond>{icone}</Rond>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: "Gotham-Bold", fontSize: 14, lineHeight: 18, color: theme.colors.text.primary }}>{titre}</Text>
        <Text style={{ ...theme.typography.preset.small, color: theme.colors.text.secondary }}>{texte}</Text>
      </View>
      {fin}
    </View>
  );
}

/** Une porte à ouvrir : tuile en pointillé, toute la tuile se touche. */
function Invitation({ icone, titre, texte, onPress, occupe = false, testID }: { icone: React.ReactNode; titre: string; texte: string; onPress: () => void; occupe?: boolean; testID?: string }) {
  const theme = useTheme();
  return (
    <MotionPressable
      scaleTo={0.985}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={titre}
      accessibilityState={{ busy: occupe, disabled: occupe }}
      disabled={occupe}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 64, borderRadius: theme.radius.lg, borderWidth: 1.5, borderStyle: "dashed", borderColor: theme.colors.border.strong,
        padding: theme.spacing.md, flexDirection: "row", alignItems: "center", gap: theme.spacing.md,
        opacity: pressed && !occupe ? 0.88 : 1,
      })}
    >
      <Rond>{icone}</Rond>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: "Gotham-Bold", fontSize: 14, lineHeight: 18, color: theme.colors.text.primary }}>{titre}</Text>
        <Text style={{ ...theme.typography.preset.small, color: theme.colors.text.secondary }}>{texte}</Text>
      </View>
      <Ico name="chevron-right" size={20} color={theme.colors.text.secondary} />
    </MotionPressable>
  );
}

function Rond({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ width: 44, height: 44, borderRadius: theme.radius.full, backgroundColor: theme.colors.surface.subtle, alignItems: "center", justifyContent: "center" }}>
      {children}
    </View>
  );
}
