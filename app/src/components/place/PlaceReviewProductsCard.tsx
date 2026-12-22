import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { useSpawterStore } from "../../store/spawter-store";
import { isSupabaseConfigured, type PlaceReview } from "../../lib/data-source";
import type { MenuItem } from "../../lib/outings";
import { VisitProducts, VisitScores } from "../review/VisitProducts";
import { reviewAuthor } from "../../lib/review-author";
import { SpawterAvatar } from "../SpawterAvatar";
import { ReportReviewSheet } from "../ReportReviewSheet";

type Props = {
  review: PlaceReview;
  placeId: string;
  menu: MenuItem[];
  onDish: (id: string) => void;
  onOpen?: (() => void) | undefined;
};

export function PlaceReviewProductsCard({ review, placeId, menu, onDish, onOpen }: Props) {
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  const current = useSpawterStore(s => s.spawter?.id);
  const canReport = isSupabaseConfigured && !review.is_seed && current && current !== review.spawter_id;
  const [report, setReport] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const products = review.review_products ?? [];
  const date = new Date(review.created_at);
  const { badge, line } = reviewAuthor(review, t);
  const byline = [
    review.is_seed && t("place.founder_review_badge"),
    line,
    Number.isFinite(date.getTime()) && date.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }),
  ].filter(Boolean).join(" · ");
  const total = review.note_globale ?? review.note_etoiles;
  const story = review.texte_avis?.trim();
  const small = { ...preset.small, color: colors.text.secondary };
  const action = { ...preset.small, fontFamily: "Gotham-Bold", color: colors.brand.deep };
  return <View style={{ borderWidth: 1, borderColor: colors.border.subtle, borderRadius: radius.lg,
    backgroundColor: colors.surface.raised, overflow: "hidden" }}>
    <View style={{ gap: spacing.md, padding: spacing.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <SpawterAvatar url={review.spawter_avatar_url} size={38} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: spacing.sm }}>
            <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{review.spawter_display_name}</Text>
            {badge ? <Text style={{ ...preset.overline, color: colors.brand.accent }}>{badge}</Text> : null}
          </View>
          {byline ? <Text style={small}>{byline}</Text> : null}
        </View>
      </View>
      <VisitProducts products={products} photos={review.photos} menu={menu} placeId={placeId} onDish={onDish} scope="place" />
      {story ? <View><Text style={small}>{story.length > 140 && !expanded ? story.slice(0, 140).trimEnd() + "…" : story}</Text>
        {story.length > 140 ? <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}
          style={{ minHeight: 44, justifyContent: "center" }}><Text style={action}>{t(expanded ? "meute.read_less" : "meute.read_more")}</Text></Pressable> : null}
      </View> : null}
    </View>
    <VisitScores visit={review} includeKitchen literal />
    {Number.isFinite(total) && total >= 1 && total <= 5 ? <Text style={{ ...small, textAlign: "center", padding: spacing.sm }}>
      {t("review.global_rating", { rating: total.toFixed(1).replace(".", ",") })}
    </Text> : null}
    {!review.is_seed && (onOpen || canReport) ? <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center",
      justifyContent: "space-between", paddingHorizontal: spacing.md, gap: spacing.sm }}>
      {onOpen ? <Pressable accessibilityRole="button" testID={"open-review-" + review.id} onPress={onOpen}
        style={{ minHeight: 44, justifyContent: "center" }}><Text style={action}>{t("place.open_review")} →</Text></Pressable> : null}
      {canReport ? <Pressable accessibilityRole="button" testID={"report-review-" + review.id} onPress={() => setReport(true)}
        style={{ minHeight: 44, justifyContent: "center" }}><Text style={small}>{t("report.button")}</Text></Pressable> : null}
    </View> : null}
    {canReport && report ? <ReportReviewSheet visible review_id={review.id} onClose={() => setReport(false)} /> : null}
  </View>;
}
