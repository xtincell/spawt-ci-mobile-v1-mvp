import { MotionPressable, MotionView } from "../../motion";
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import {
  ActivityIndicator, BackHandler, Image, KeyboardAvoidingView, Platform,
  ScrollView, Text, TextInput, View, useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "../primitives/Ico";
import { Chip } from "../primitives/Chip";
import { REVIEW_TAGS } from "../../types/spawt";
import { AmbiancePicker } from "./AmbiancePicker";
import type { ReviewDraft } from "../../lib/review-drafts";
import type { PreparedReview } from "../../lib/review-products";
import { ProductDetails, ProductRatings, ReviewPreview } from "./ProductRatings";
import {
  PHRASE_MAX, PRICE_PAID_MAX_XOF, PRICE_PAID_MIN_XOF, formatXof, isPricePaidValid,
  parsePricePaid, parseServiceMinutes, toggleAmbiance, visitDay,
} from "../../lib/review-structured";

export interface StructuredReviewProps {
  placeId: string;
  placeName: string;
  verifiedAt: string | null;
  draft: ReviewDraft;
  setDraft: Dispatch<SetStateAction<ReviewDraft>>;
  review: PreparedReview;
  ready: boolean;
  submitting: boolean;
  addingPhoto: boolean;
  error: string | null;
  showAmbiances: boolean;
  showServiceWait: boolean;
  showPrice: boolean;
  onAddPhoto: (productKey?: string) => void;
  onSubmit: () => void;
  onClose: () => void;
  onPrivate: () => void;
}

export function StructuredReview(props: StructuredReviewProps) {
  const { placeName, verifiedAt, draft, setDraft, ready, submitting, addingPhoto, error, review, showAmbiances, showServiceWait } = props;
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const { width } = useWindowDimensions();
  const scroll = useRef<ScrollView>(null);
  const [details, setDetails] = useState(false);
  const [checking, setChecking] = useState(false);
  const locked = !ready || submitting || addingPhoto;
  const preview = checking && review.complete;
  const canContinue = review.complete && !locked;
  const action = preview ? t("reviewProducts.publish") : t(review.prompt, { count: review.missing });
  const day = verifiedAt ? visitDay(verifiedAt) : null;
  const when = !day ? "" : day.kind === "today" ? t("betaAvis.today") : day.kind === "yesterday" ? t("betaAvis.yesterday")
    : t("betaAvis.on_date", { date: day.date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) });

  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [preview]);

  useEffect(() => {
    if (!preview && !submitting && !addingPhoto) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!submitting && !addingPhoto) setChecking(false);
      return true;
    });
    return () => sub.remove();
  }, [preview, submitting, addingPhoto]);

  const linkStyle = { ...preset.body, fontFamily: "Gotham-Bold", color: colors.brand.accent, flexShrink: 1 };
  const row = { minHeight: 48, flexDirection: "row" as const, gap: spacing.sm, alignItems: "center" as const };
  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.surface.base }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView ref={scroll} testID="review-structured" style={{ flex: 1 }} keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: spacing.base, paddingBottom: spacing.xl, gap: spacing.md }}>
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.md }}>
            {preview ? <MotionPressable testID="review-back" accessibilityRole="button" accessibilityLabel={t("common.back")}
              style={{ ...row, minWidth: 44 }} disabled={locked} onPress={() => setChecking(false)}><Ico name="arrow-left" /></MotionPressable> : null}
            <View style={{ flex: 1, gap: spacing.xs }}>
              <Text testID="review-place-name" accessibilityRole="header" style={{ ...preset.h1, color: colors.text.primary }}>
                {placeName ? t("review.title", { place_name: placeName }) : t("review.title_fallback")}
              </Text>
              {when ? <View testID="review-verified" style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
                <Ico name="check" size={16} color={colors.brand.accent} />
                <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color: colors.brand.accent }}>{t("betaAvis.seal", { when })}</Text>
              </View> : null}
            </View>
            <MotionPressable testID="review-close" onPress={props.onClose} disabled={submitting || addingPhoto} accessibilityRole="button"
              accessibilityLabel={t("review.cta_later")} style={{ ...row, width: 44, justifyContent: "center" }}>
              <Ico name="close" size={24} />
            </MotionPressable>
          </View>
          {!ready ? (!error ? <ActivityIndicator accessibilityLabel={t("common.loading")} /> : null) : preview ? <>
            <MotionView preset="slide"><ReviewPreview {...props} /></MotionView>
            <MotionPressable testID="review-edit" accessibilityRole="button" style={row} disabled={locked} onPress={() => setChecking(false)}>
              <Ico name="pencil" color={colors.brand.accent} /><Text style={linkStyle}>{t("reviewProducts.edit")}</Text>
            </MotionPressable>
          </> : <>
            <ProductRatings {...props} />
            {review.shared.length ? <>
              <MotionPressable testID="review-details" disabled={locked} accessibilityRole="button" accessibilityState={{ expanded: details }}
                onPress={() => setDetails(!details)} style={{ ...row, justifyContent: "space-between" }}>
                <Text style={linkStyle}>{t(showServiceWait ? "reviewProducts.details" : "reviewProducts.comments")}</Text>
                <Ico name={details ? "chevron-up" : "chevron-down"} color={colors.brand.accent} />
              </MotionPressable>
              {details ? <>
                <MotionView preset="rise"><ProductDetails {...props} /></MotionView>
                <Text style={{ ...preset.body, color: colors.text.primary }}>{t("review.section_text")}</Text>
                <PhrasePanel value={draft.text} disabled={locked} onChange={text => setDraft(prev => ({ ...prev, text }))} />
                {showServiceWait ? <View style={{ gap: spacing.xs }}>
                  <View style={row}>
                    <Text style={{ ...preset.body, flex: 1, color: colors.text.primary }}>{t("betaHome.review.label")}</Text>
                    <TextInput testID="review-service-wait" value={draft.serviceMinutes ?? ""} editable={!locked} maxLength={3}
                      keyboardType="number-pad" inputMode="numeric" accessibilityLabel={t("betaHome.review.label")}
                      onChangeText={value => setDraft(prev => ({ ...prev, serviceMinutes: value.replace(/\D/g, "") }))}
                      style={{ ...preset.body, minHeight: 44, minWidth: 72, paddingHorizontal: spacing.sm, color: colors.text.primary,
                        borderWidth: 1, borderRadius: radius.md, borderColor: colors.border.strong }} />
                    <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("betaHome.review.unit")}</Text>
                  </View>
                  <Text style={{ ...preset.small, color: colors.text.secondary }}>
                    {t(draft.serviceMinutes && parseServiceMinutes(draft.serviceMinutes) === null ? "betaHome.review.bounds" : "betaHome.review.help")}
                  </Text>
                </View> : null}
                {props.showPrice ? <PricePanel value={draft.pricePaid ?? ""} disabled={locked}
                  onChange={pricePaid => setDraft(prev => ({ ...prev, pricePaid }))} /> : null}
                {showAmbiances ? <AmbiancePicker width={width - 2 * spacing.base} value={draft.ambiances ?? []} disabled={locked}
                  onToggle={code => setDraft(prev => ({ ...prev, ambiances: toggleAmbiance(prev.ambiances ?? [], code) }))} /> : null}
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                  {REVIEW_TAGS.map(tag => {
                    const selected = draft.tags.includes(tag);
                    return <Chip key={tag} label={t(`review.tags.${tag}`)} selected={selected} variant={selected ? "dark" : "outline"}
                      onPress={() => { if (!locked) setDraft(prev => ({ ...prev, tags: prev.tags.includes(tag) ? prev.tags.filter(x => x !== tag) : [...prev.tags, tag] })); }} />;
                  })}
                </View>
              </> : null}
              {draft.photoUris.map((uri, i) => {
                const target = draft.photoTargets?.[uri] ?? null;
                const choices = [...review.shared.map(p => ({ key: p.key, name: p.dish.name })), { key: null, name: t("reviewProducts.room") }];
                return <View key={uri} style={row}>
                  <View>
                    <Image testID={`review-photo-${i}`} source={{ uri }} style={{ width: 72, height: 72, borderRadius: radius.md }} accessibilityLabel={t("place.review_photo_alt")} />
                    <MotionPressable accessibilityRole="button" disabled={locked} style={row}
                      onPress={() => setDraft(prev => ({ ...prev, photoUris: prev.photoUris.filter(p => p !== uri) }))}>
                      <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("review.photo_remove")}</Text>
                    </MotionPressable>
                  </View>
                  <View style={{ flex: 1, gap: spacing.xs }}>
                    <Text style={linkStyle}>{t(review.photos.includes(uri) ? "reviewProducts.photoTarget" : "reviewProducts.privatePhoto")}</Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                      {choices.map(({ key, name }, j) => <MotionPressable key={key ?? "room"} testID={`review-target-${i}-${j}`} accessibilityRole="radio"
                        accessibilityState={{ checked: key === target, disabled: locked }} disabled={locked}
                        style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.sm, borderRadius: radius.md,
                          backgroundColor: key === target ? colors.surface.subtle : colors.surface.base }}
                        onPress={() => setDraft(prev => ({ ...prev, photoTargets: { ...prev.photoTargets, [uri]: key } }))}>
                        <Text style={{ ...preset.small, color: colors.text.primary }}>{name}</Text>
                      </MotionPressable>)}
                    </View>
                  </View>
                </View>;
              })}
              <MotionPressable testID="review-photo-add" onPress={() => props.onAddPhoto()} disabled={locked || draft.photoUris.length >= 3}
                accessibilityRole="button" style={{ ...row, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border.subtle }}>
                {addingPhoto ? <ActivityIndicator /> : <Ico name="camera" size={22} color={colors.brand.accent} />}
                <Text style={{ ...linkStyle, flex: 1 }}>{t("reviewProducts.photos")}</Text>
                <Text style={linkStyle}>{draft.photoUris.length}/3</Text>
              </MotionPressable>
            </> : null}
            <View style={row}>
              <MotionPressable testID="review-save" style={{ ...row, flex: 1 }} accessibilityRole="button" disabled={locked} onPress={props.onClose}>
                <Ico name="doc" color={colors.brand.accent} /><Text style={{ ...linkStyle, color: colors.text.primary }}>{t("reviewProducts.save")}</Text>
              </MotionPressable>
              <MotionPressable testID="review-private" style={{ ...row, flex: 1 }} accessibilityRole="button" disabled={locked} onPress={props.onPrivate}>
                <Ico name="bookmark" color={colors.brand.accent} /><Text style={{ ...linkStyle, color: colors.text.primary }}>{t("reviewProducts.keep")}</Text>
              </MotionPressable>
            </View>
          </>}
        </ScrollView>
        <View style={{ paddingHorizontal: spacing.base, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border.subtle }}>
          {error ? <Text accessibilityRole="alert" testID="review-error" style={{ ...preset.small, color: colors.state.danger, marginBottom: spacing.sm }}>{error}</Text> : null}
          <MotionPressable testID={preview ? "review-submit" : "review-check"} disabled={!canContinue}
            onPress={() => { if (canContinue) { if (preview) props.onSubmit(); else setChecking(true); } }}
            accessibilityRole="button" accessibilityState={{ disabled: !canContinue, busy: submitting }} accessibilityLabel={action}
            style={{ minHeight: 50, paddingHorizontal: spacing.md, borderRadius: radius.full, alignItems: "center", justifyContent: "center",
              backgroundColor: canContinue ? colors.surface.inverse : colors.surface.subtle }}>
            {submitting ? <ActivityIndicator /> : <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", textAlign: "center",
              color: canContinue ? colors.text.inverse : colors.text.secondary }}>{action}</Text>}
          </MotionPressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function PricePanel({ value, disabled, onChange }: { value: string; disabled: boolean; onChange: (value: string) => void }) {
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const price = parsePricePaid(value);
  const outOfBounds = price !== null && !isPricePaidValid(price);
  return <View style={{ gap: spacing.xs }}>
    <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{t("betaAvis.price_label")}</Text>
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 48, paddingHorizontal: spacing.md,
      borderWidth: 1, borderColor: outOfBounds ? colors.state.danger : colors.border.strong, borderRadius: radius.md }}>
      <TextInput testID="review-price" value={value} editable={!disabled} keyboardType="number-pad" inputMode="numeric" maxLength={7}
        onChangeText={text => onChange(text.replace(/\D/g, "").slice(0, 7))} accessibilityLabel={t("betaAvis.price_label")}
        style={{ ...preset.body, flex: 1, color: colors.text.primary, paddingVertical: spacing.sm }} />
      <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("betaAvis.price_unit")}</Text>
    </View>
    {outOfBounds
      ? <Text testID="review-price-bounds" accessibilityRole="alert" style={{ ...preset.small, color: colors.state.danger }}>
        {t("betaAvis.price_out_of_bounds", { min: formatXof(PRICE_PAID_MIN_XOF), max: formatXof(PRICE_PAID_MAX_XOF) })}
      </Text>
      : <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("betaAvis.price_help")}</Text>}
  </View>;
}

function PhrasePanel({ value, disabled, onChange }: { value: string; disabled: boolean; onChange: (value: string) => void }) {
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  // Un ancien brouillon plus long que la phrase n'est jamais tronqué à l'affichage.
  const max = Math.max(PHRASE_MAX, value.length);
  return <View style={{ gap: spacing.xs }}>
    <TextInput testID="review-text" multiline value={value} editable={!disabled} maxLength={max} onChangeText={onChange}
      placeholder={t("review.text_placeholder")} placeholderTextColor={colors.text.secondary} accessibilityLabel={t("betaAvis.tile.phrase")}
      style={{ ...preset.body, color: colors.text.primary, minHeight: 48, padding: spacing.md, borderWidth: 1, borderColor: colors.border.strong,
        borderRadius: radius.md, textAlignVertical: "top" }} />
    <Text style={{ ...preset.small, color: colors.text.secondary, textAlign: "right" }}>{t("betaAvis.phrase_count", { count: value.length, max })}</Text>
  </View>;
}
