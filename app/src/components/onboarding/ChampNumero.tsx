// Champ du numéro de l'onboarding v2 : pastille de l'indicatif (feuille des pays) + saisie formatée.
// Partagé par « Ton numéro » (étape 2, numéro à vérifier) et par le chemin des anciens (code SMS).
import { MotionModal, MotionPressable, MotionView } from "../../motion";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, TextInput, View } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { formaterSaisie, INDICATIFS } from "../../lib/onboarding-v2";
import { Ico } from "../primitives/Ico";
import type { CountryCode } from "../../types/spawter";

type Props = {
  pays: CountryCode;
  onPays: (pays: CountryCode) => void;
  saisie: string;
  onSaisie: (saisie: string) => void;
  erreur?: boolean;
  libelle: string;
  autoFocus?: boolean;
  testID?: string;
};

export function ChampNumero({ pays, onPays, saisie, onSaisie, erreur = false, libelle, autoFocus = false, testID }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [liste, setListe] = useState(false);
  const indicatif = INDICATIFS.find((i) => i.pays === pays)?.indicatif ?? "225";
  return (
    <>
      <View style={{ minHeight: 56, borderRadius: theme.radius.lg, borderWidth: 1, borderColor: erreur ? theme.colors.state.danger : theme.colors.border.strong, flexDirection: "row", alignItems: "center", gap: theme.spacing.sm, paddingHorizontal: theme.spacing.md }}>
        <MotionPressable
          accessibilityRole="button"
          accessibilityLabel={t("onboardingV2.numero_pays")}
          onPress={() => setListe(true)}
          style={{ minHeight: 44, borderRadius: theme.radius.full, backgroundColor: theme.colors.surface.subtle, paddingHorizontal: theme.spacing.md, flexDirection: "row", alignItems: "center", gap: 4 }}
        >
          <Text style={{ fontFamily: "Gotham-Medium", fontSize: 14, color: theme.colors.text.primary }}>{pays} +{indicatif}</Text>
          <Ico name="chevron-down" size={16} />
        </MotionPressable>
        <TextInput
          accessibilityLabel={libelle}
          value={saisie}
          onChangeText={(v) => onSaisie(formaterSaisie(v))}
          placeholder={t("onboardingV2.numero_placeholder")}
          placeholderTextColor={theme.colors.text.tertiary}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          autoFocus={autoFocus}
          maxLength={16}
          style={{ flex: 1, fontFamily: "Gotham-Book", fontSize: 18, color: theme.colors.text.primary, minHeight: 48 }}
          testID={testID}
        />
      </View>

      <MotionModal visible={liste} transparent animationType="fade" onRequestClose={() => setListe(false)}>
        <Pressable accessibilityLabel={t("common.close")} style={{ flex: 1, backgroundColor: theme.colors.overlay.modal }} onPress={() => setListe(false)} />
        <MotionView preset="rise" style={{ backgroundColor: theme.colors.surface.base, borderTopLeftRadius: theme.radius.card, borderTopRightRadius: theme.radius.card, padding: theme.spacing.base, paddingBottom: theme.spacing.xl }}>
          {INDICATIFS.map((i) => (
            <MotionPressable
              key={i.pays}
              accessibilityRole="radio"
              accessibilityState={{ selected: i.pays === pays }}
              onPress={() => { onPays(i.pays); setListe(false); }}
              style={{ minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: theme.colors.border.hairline }}
            >
              <Text style={{ ...theme.typography.preset.body, color: theme.colors.text.primary }}>{t(`onboarding.country.${i.pays}`)} · +{i.indicatif}</Text>
              {i.pays === pays ? <Ico name="check" size={20} color={theme.colors.brand.accent} /> : null}
            </MotionPressable>
          ))}
        </MotionView>
      </MotionModal>
    </>
  );
}
