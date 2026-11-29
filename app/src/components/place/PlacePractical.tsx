import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { getPlacePractical, type PlacePractical as Facts } from "../../lib/place-practical";
import { useContentRevision } from "../../lib/content-sync";

export function PlaceIdentity({ placeId, identity }: { placeId: string; identity?: string | undefined }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const revision = useContentRevision();
  const [facts, setFacts] = useState<Facts | null>(null);
  useEffect(() => {
    let current = true;
    void getPlacePractical(placeId).then(data => { if (current) setFacts(data); })
      .catch(() => { if (current) setFacts(null); });
    return () => { current = false; };
  }, [placeId, revision]);
  const row = facts?.place_id === placeId ? facts : null;
  const description = identity || row?.official_description;
  if (!description && !row?.services.length && !row?.payment_methods.length) return null;
  return <View style={{gap: theme.spacing.xs, marginBottom: theme.spacing.sm}}>
    {description ? <Text style={{ ...theme.typography.preset.body, color: theme.colors.text.primary }}>{description}</Text> : null}
    {row?.services.length ? <Text style={{...theme.typography.preset.small, color: theme.colors.text.secondary}}>{row.services.join(" · ")}</Text> : null}
    {row?.payment_methods.length ? <Text style={{...theme.typography.preset.small, color: theme.colors.text.secondary}}>
      {t("place.payment_title")} · {row.payment_methods.join(" · ")}
    </Text> : null}
  </View>;
}
