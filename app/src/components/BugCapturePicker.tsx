// Bêta 2 (`beta-bug`) : joindre une capture à un retour, en tuiles (picto et un ou deux mots,
// contour pointillé : c'est facultatif). « Écran précédent » n'existe que si l'écran d'où l'on vient
// a pu être capturé ; « Galerie » passe par le sélecteur du système, sans permission large.
// Rien n'est posé sur l'image choisie : son libellé et « Retirer la capture » sont dessous.

import { MotionPressable } from "../motion";
import { Image, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { Ico } from "./primitives/Ico";

export interface BugAttachment { uri: string; source: "previous" | "gallery" }

export function BugCapturePicker({ previous, attachment, disabled, onUsePrevious, onPickGallery, onRemove }: {
  /** Capture de l'écran d'où l'on vient, s'il a pu être capturé. */
  previous: string | null;
  attachment: BugAttachment | null;
  disabled: boolean;
  onUsePrevious: () => void;
  onPickGallery: () => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const tile = (pressed: boolean) => ({
    flex: 1, maxWidth: 160, minHeight: 72, alignItems: "center" as const, justifyContent: "center" as const, gap: spacing.xs,
    paddingVertical: spacing.sm, paddingHorizontal: spacing.xs, borderRadius: radius.md, borderWidth: 1, borderStyle: "dashed" as const,
    borderColor: colors.brand.deep, backgroundColor: colors.surface.raised, opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
  });
  const word = { ...preset.small, fontFamily: "Gotham-Bold", color: colors.brand.deep, textAlign: "center" as const };

  return (
    <View testID="bug-capture" style={{ gap: spacing.sm }}>
      <Text accessibilityRole="header" style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.primary }}>
        {t("betaBug.capture_heading")}
      </Text>
      {attachment ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
          <Image testID="bug-capture-selected" source={{ uri: attachment.uri }} resizeMode="cover"
            accessibilityLabel={t(attachment.source === "previous" ? "betaBug.capture_selected_previous" : "betaBug.capture_selected_gallery")}
            style={{ width: 72, height: 128, borderRadius: radius.md, backgroundColor: colors.surface.subtle }} />
          <View style={{ flex: 1, gap: spacing.xs }}>
            <Text style={{ ...preset.body, color: colors.text.primary }}>
              {t(attachment.source === "previous" ? "betaBug.capture_selected_previous" : "betaBug.capture_selected_gallery")}
            </Text>
            <MotionPressable testID="bug-capture-remove" disabled={disabled} onPress={onRemove} accessibilityRole="button"
              accessibilityLabel={t("betaBug.capture_remove")}
              style={({ pressed }) => ({ minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm, alignSelf: "flex-start",
                opacity: disabled ? 0.5 : pressed ? 0.8 : 1 })}>
              <Ico name="trash" size={20} color={colors.brand.deep} />
              <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{t("betaBug.capture_remove")}</Text>
            </MotionPressable>
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          {previous ? (
            <MotionPressable testID="bug-capture-previous" disabled={disabled} onPress={onUsePrevious} accessibilityRole="button"
              accessibilityLabel={t("betaBug.capture_previous_a11y")} style={({ pressed }) => tile(pressed)}>
              <Image source={{ uri: previous }} resizeMode="cover" accessible={false}
                style={{ width: 27, height: 48, borderRadius: radius.md, backgroundColor: colors.surface.subtle }} />
              <Text numberOfLines={2} style={word}>{t("betaBug.capture_previous")}</Text>
            </MotionPressable>
          ) : null}
          <MotionPressable testID="bug-capture-gallery" disabled={disabled} onPress={onPickGallery} accessibilityRole="button"
            accessibilityLabel={t("betaBug.capture_gallery_a11y")} style={({ pressed }) => tile(pressed)}>
            <Ico name="image" size={24} color={colors.brand.deep} />
            <Text numberOfLines={2} style={word}>{t("betaBug.capture_gallery")}</Text>
          </MotionPressable>
        </View>
      )}
    </View>
  );
}
