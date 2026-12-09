// Story 3.4 — AdnTags : affichage ADN d'un lieu en chips (pas radar).
// UX spec §1329 — Component Strategy : signal rapide « Local + Établi + Premium »
// vs effort cognitif d'un radar. Radar réservé fiche spawter (Story 5.3).

import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { Chip } from "./primitives/Chip";
import { IcoGout, ADN_AXIS_ICON } from "./primitives/IcoGout";
import { ADN_AXIS_LABELS, type PlaceAdn } from "../types/place";
import { adnPostures, COMMUNITY_REVIEWS, type AdnPosture } from "../lib/adn-clair";

interface Props {
  adn: PlaceAdn;
  /** Optionnel — seuil de polarité (défaut: 0.5). Axe |valeur| < threshold = ambigu, pas de chip. */
  threshold?: number;
}

const ADN_KEY_MAP: Record<keyof typeof ADN_AXIS_LABELS, keyof PlaceAdn> = {
  local_international: "axe_local_international",
  informel_etabli: "axe_informel_etabli",
  budget_premium: "axe_budget_premium",
  populaire_prive: "axe_populaire_prive",
  decontracte_habille: "axe_decontracte_habille",
};

export function AdnTags({ adn, threshold = 0.5 }: Props) {
  const theme = useTheme();

  const labels: Array<{ key: string; label: string; positive: boolean }> = [];
  for (const [axisKey, descriptor] of Object.entries(ADN_AXIS_LABELS)) {
    const dbKey = ADN_KEY_MAP[axisKey as keyof typeof ADN_AXIS_LABELS];
    const value = adn[dbKey] as number;
    if (typeof value !== "number" || !Number.isFinite(value)) continue;
    if (Math.abs(value) < threshold) continue;
    labels.push({
      key: axisKey,
      label: value > 0 ? descriptor.positivePole : descriptor.negativePole,
      positive: value > 0,
    });
  }

  if (labels.length === 0) return null;

  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        gap: theme.spacing.sm,
      }}
    >
      {labels.map((tag) => (
        <Chip
          key={tag.key}
          label={tag.label}
          variant={tag.positive ? "dark" : "gold"}
        />
      ))}
    </View>
  );
}

/**
 * Bêta (`beta-gout`) — l'ADN du lieu en clair : chaque posture connue en question et réponse
 * (« Cuisine » petit, « Cuisine d'ailleurs » gros), avec sa source ; chaque inconnue en tuile
 * pointillée « À toi de le dire ». Maquette : Beta 1/captures/fiche-adn, fiche-adn-lecha.
 */
export function AdnPostures({ adn }: { adn: PlaceAdn }) {
  const { t } = useTranslation();
  const { colors, radius, spacing, typography: { preset } } = useTheme();
  const postures = adnPostures(adn);
  const known = postures.filter((p) => p.source !== null);
  const unknown = postures.filter((p) => p.source === null);
  const real = Number.isInteger(adn.total_reviews) ? adn.total_reviews : 0;
  const answer = (p: AdnPosture) => {
    const pole = t(`betaGout.adn.pole.${p.axis}_${p.pole}`);
    return p.strength === "franc" ? pole.charAt(0).toUpperCase() + pole.slice(1) : t("betaGout.adn.reading_plutot", { pole });
  };
  const source = (p: AdnPosture) => p.source?.kind === "avis" ? t("betaGout.adn.source_avis", { count: p.source.count })
    : p.source ? t(`betaGout.adn.source_${p.source.kind}`) : "";
  return <View testID="adn-postures" style={{ gap: spacing.md }}>
    {real < COMMUNITY_REVIEWS ? <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("betaGout.adn.confirm", { count: real })}</Text> : null}
    {known.length ? <View style={{ borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.paper }}>
      {known.map((p, i) => <View key={p.axis} testID={`adn-posture-${p.axis}`} accessible
        accessibilityLabel={`${t(`betaGout.adn.q.${p.axis}`)} : ${answer(p)}, ${source(p)}`}
        style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 64, paddingHorizontal: spacing.base, paddingVertical: spacing.md,
          borderTopWidth: i ? 1 : 0, borderTopColor: colors.border.hairline }}>
        <IcoGout name={ADN_AXIS_ICON[p.axis]} size={24} color={colors.brand.deep} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ ...preset.body, color: colors.text.secondary }}>{t(`betaGout.adn.q.${p.axis}`)}</Text>
          <Text style={{ ...preset.body, fontSize: 16, lineHeight: 20, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{answer(p)}</Text>
        </View>
        <Text style={{ ...preset.small, maxWidth: 112, textAlign: "right", color: colors.text.secondary }}>{source(p)}</Text>
      </View>)}
    </View> : null}
    {unknown.length ? <View style={{ gap: spacing.sm }}>
      <Text accessibilityRole="header" style={{ ...preset.h2, color: colors.brand.deep }}>{t("betaGout.adn.unknown_title")}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        {unknown.map((p) => <View key={p.axis} testID={`adn-inconnu-${p.axis}`} accessible
          accessibilityLabel={`${t(`betaGout.adn.q.${p.axis}`)} : ${t("betaGout.adn.unknown_tile")}`}
          style={{ flexGrow: 1, flexBasis: "45%", minHeight: 88, alignItems: "center", justifyContent: "center", gap: spacing.xs, padding: spacing.md,
            borderRadius: radius.lg, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.brand.deep }}>
          <IcoGout name={ADN_AXIS_ICON[p.axis]} size={24} color={colors.brand.deep} />
          <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{t(`betaGout.adn.q.${p.axis}`)}</Text>
          <Text style={{ ...preset.small, color: colors.brand.deep }}>{t("betaGout.adn.unknown_tile")}</Text>
        </View>)}
      </View>
      <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("betaGout.adn.unknown_help")}</Text>
    </View> : null}
  </View>;
}
