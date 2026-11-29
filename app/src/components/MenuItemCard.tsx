import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { PlaceCover } from "./PlaceCover";
import { OutingActions } from "./OutingActions";
import { Ico } from "./primitives/Ico";
import type { MenuItem } from "../lib/outings";

interface Props { item: MenuItem; visual?: boolean; inPlaceMenu?: boolean; initiallyExpanded?: boolean }

export function MenuItemCard({ item, visual = false, inPlaceMenu = false, initiallyExpanded = false }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const { colors, spacing, typography: { preset } } = theme;
  const money = (value: number) => t("outings.price", { price: value.toLocaleString("fr-FR") });
  const actions = item.is_published ? <OutingActions placeId={item.place_id} dish={item} />
    : <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("outings.retired")}</Text>;

  if (inPlaceMenu) {
    const variants = item.price_options ?? [];
    return <View testID={`dish-${item.id}`} style={{ borderBottomWidth: 1, borderColor: colors.border.subtle, paddingVertical: spacing.sm }}>
      <Pressable testID={`menu-dish-open-${item.id}`} accessibilityRole="button" accessibilityState={{ expanded }}
        accessibilityHint={t("menu_detail.actions")} onPress={() => setExpanded(value => !value)}
        style={{ flexDirection: "row", alignItems: "center", minHeight: 48, gap: spacing.sm, paddingVertical: spacing.xs }}>
        {item.photo_url ? <PlaceCover uri={item.photo_url} compact style={{ width: 56, height: 56, borderRadius: theme.radius.sm }} /> : null}
        <View style={{ flex: 1, gap: spacing.xs }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: spacing.sm, rowGap: spacing.xs }}>
            <Text style={{ ...preset.h3, flexGrow: 1, flexShrink: 1, color: colors.text.primary }}>{item.name}</Text>
            {item.price_xof != null && !variants.length ? <Text style={{ ...preset.small, color: colors.brand.accent }}>{money(item.price_xof)}</Text> : null}
          </View>
          {item.description?.trim() ? <Text style={{ ...preset.small, color: colors.text.secondary }}>{item.description.trim()}</Text> : null}
          {variants.map(variant => <View key={variant.label} style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: spacing.xs }}>
            <Text style={{ ...preset.small, color: colors.text.secondary }}>{variant.label}</Text>
            <Text style={{ ...preset.small, color: colors.brand.accent }}>{money(variant.price_xof)}</Text>
          </View>)}
        </View>
        <Ico name={expanded ? "arrow-up" : "chevron-down"} size={16} color={colors.text.secondary} />
      </Pressable>
      {expanded ? actions : null}
    </View>;
  }

  return <View testID={`dish-${item.id}`} style={{ gap: spacing.xs, padding: spacing.base, backgroundColor: colors.surface.subtle, borderRadius: theme.radius.lg }}>
    <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/place/[id]", params: { id: item.place_id, tab: "menu", dish: item.id } } as never)}>
      {visual && item.photo_url ? <PlaceCover uri={item.photo_url} style={{ height: 180, borderRadius: theme.radius.md, marginBottom: spacing.sm }} /> : null}
      <Text style={{ ...preset.h2, color: colors.text.primary }}>{item.name}</Text>
      <Text style={{ ...preset.small, color: colors.text.secondary }}>{item.place_name}</Text>
    </Pressable>
    <Text style={{ ...preset.body, color: colors.text.primary }}>{item.price_xof == null ? t("outings.price_unknown") : money(item.price_xof)}</Text>
    {actions}
  </View>;
}
