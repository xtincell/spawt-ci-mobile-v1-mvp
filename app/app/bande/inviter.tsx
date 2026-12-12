// Inviter ta bande (bêta 2, drapeau `beta-social`), maquette `bande-inviter`.
//
// Reprend l'invitation de la 63 (`GrowTheBande` : le même message, le même badge du catalogue) et
// la met sur un lien https qui porte ton code de parrainage quand tu en as un (hérité du quiz, le
// seul que le badge sait compter aujourd'hui). WhatsApp en tête, puis la feuille de partage du
// téléphone. La récompense est la réputation : le badge Bouche à Oreille, jamais d'argent. L'app ne
// lit jamais ton répertoire.
// Le badge ne s'affiche que s'il est atteignable (un code) ; sa progression attend la migration 0106
// (`referral_progress`).

import { useEffect, useState } from "react";
import { Share, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../src/theme/ThemeProvider";
import { Ico } from "../../src/components/primitives/Ico";
import { CatMark } from "../../src/components/brand/CatMark";
import { FicheButton } from "../../src/components/place/FicheButton";
import { BandeGate, BandePage } from "../../src/components/bande/BandeGate";
import { BandeH2, BandePicto, BandeTile, BandeTop } from "../../src/components/bande/BandeParts";
import { getMyReferral } from "../../src/lib/bande-social-data";
import { bandeInviteUrl } from "../../src/lib/bande-social";
import { openWhatsAppWithMessage } from "../../src/lib/crew/crew-session";
import { mokaSaysOnReturn } from "../../src/lib/moka-says";
import { track } from "../../src/lib/analytics";
import { SEED_BADGE_CATALOGUE } from "../../src/data/seed/progression";
import { useSpawterStore } from "../../src/store/spawter-store";

export default function InviterScreen() {
  return <BandeGate><Inviter /></BandeGate>;
}

function Inviter() {
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  const me = useSpawterStore((s) => s.spawter?.id ?? null);
  const [referral, setReferral] = useState<{ code: string | null; progress: number | null }>({ code: null, progress: null });

  useEffect(() => {
    if (!me) return undefined;
    let alive = true;
    void getMyReferral(me).then((read) => { if (alive) setReferral(read); });
    return () => { alive = false; };
  }, [me]);

  const url = bandeInviteUrl(referral.code);
  const message = t("home.grow_share_message", { url });
  const ladder = SEED_BADGE_CATALOGUE.filter((b) => b.condition_type === "parrainages" && typeof b.threshold === "number")
    .sort((a, b) => (a.threshold ?? 0) - (b.threshold ?? 0));
  const first = ladder[0];
  const reachable = Boolean(referral.code && first);
  const filled = Math.min(first?.threshold ?? 0, referral.progress ?? 0);

  const whatsapp = () => {
    track({ name: "share_initiated", properties: { surface: "bande_inviter", channel: "whatsapp", with_code: Boolean(referral.code) } });
    openWhatsAppWithMessage(message);
    mokaSaysOnReturn(t("moka.shared_app"), "merci");
  };
  const others = () => {
    void Share.share({ message })
      .then((result) => {
        if (result.action !== Share.dismissedAction) {
          track({ name: "share_completed", properties: { surface: "bande_inviter", channel: "system", with_code: Boolean(referral.code) } });
          mokaSaysOnReturn(t("moka.shared_app"), "merci");
        }
      })
      .catch(() => undefined);
  };

  return (
    <BandePage testID="bande-inviter">
      <BandeTop title={t("betaSocial.inviter.title")} />
      <Text style={{ ...preset.body, color: colors.text.secondary, marginHorizontal: spacing.base, marginTop: spacing.md }}>{t("betaSocial.inviter.chapo")}</Text>

      <View accessibilityLabel={t("betaSocial.inviter.preview_aria")} style={{ marginHorizontal: spacing.base, marginTop: spacing.md, padding: spacing.sm, gap: spacing.sm, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.paper }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surface.raised }}>
          <View style={{ width: 72, height: 72, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface.subtle }}>
            <CatMark pose="salut" size={64} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{t("betaSocial.inviter.preview_title")}</Text>
            <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("betaSocial.inviter.preview_site")}</Text>
          </View>
        </View>
        <Text testID="bande-invite-message" selectable style={{ ...preset.body, color: colors.text.primary, paddingHorizontal: spacing.sm, paddingBottom: spacing.xs }}>{message}</Text>
      </View>

      <View style={{ marginHorizontal: spacing.base, marginTop: spacing.md, gap: spacing.sm }}>
        <FicheButton filled testID="bande-invite-whatsapp" label={t("betaSocial.inviter.whatsapp")}
          icon={<Ico name="send" size={20} color={colors.text.inverse} />} onPress={whatsapp} />
        <View style={{ flexDirection: "row" }}>
          <BandeTile testID="bande-invite-others" icon={{ ico: "share" }} label={t("betaSocial.inviter.others")}
            accessibilityLabel={t("betaSocial.inviter.others_aria")} onPress={others} />
        </View>
      </View>

      {reachable && first ? <>
        <BandeH2>{t("betaSocial.inviter.reward")}</BandeH2>
        <View testID="bande-invite-badge" style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, marginHorizontal: spacing.base, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.paper }}>
          <View style={{ width: 56, height: 56, borderRadius: radius.full, borderWidth: 2, borderColor: colors.brand.deep, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface.raised }}>
            <Ico name="ribbon" size={32} color={colors.brand.deep} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("betaSocial.inviter.badge")}</Text>
            <Text style={{ ...preset.h2, color: colors.brand.deep }}>{t(first.title_key)}</Text>
            <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("betaSocial.inviter.badge_rule", { count: first.threshold ?? 0 })}</Text>
          </View>
        </View>
        {referral.progress !== null ? (
          <View testID="bande-invite-progress" accessible accessibilityLabel={t("betaSocial.inviter.progress_aria", { count: filled, total: first.threshold ?? 0 })}
            style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, marginHorizontal: spacing.base, marginTop: spacing.md }}>
            {Array.from({ length: first.threshold ?? 0 }, (_, i) => (
              <View key={i} style={{ width: 44, height: 44, borderRadius: radius.full, alignItems: "center", justifyContent: "center", borderWidth: 1,
                borderStyle: i < filled ? "solid" : "dashed", borderColor: colors.brand.deep, backgroundColor: i < filled ? colors.brand.deep : "transparent" }}>
                <Ico name="user" size={20} color={i < filled ? colors.text.inverse : colors.brand.deep} />
              </View>
            ))}
            {ladder.length > 1 ? (
              <Text style={{ ...preset.small, flex: 1, color: colors.text.secondary }}>
                {t("betaSocial.inviter.next", { list: ladder.slice(1).map((b) => t("betaSocial.inviter.next_item", { name: t(b.title_key), count: b.threshold ?? 0 })).join(", ") })}
              </Text>
            ) : null}
          </View>
        ) : null}
      </> : null}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.base, marginHorizontal: spacing.base, marginTop: spacing.md }}>
        <BandePicto icon={{ ico: "lock" }} label={t("betaSocial.inviter.no_contacts")} />
        <BandePicto icon={{ ico: "bill" }} label={t("betaSocial.inviter.no_money")} />
      </View>
    </BandePage>
  );
}
