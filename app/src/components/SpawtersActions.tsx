import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useFlag } from "../store/feature-flags";
import { useTheme } from "../theme/ThemeProvider";
import { BandeTile } from "./bande/BandeParts";
import { CrewBlock } from "./crew/CrewBlock";
import { ModeHeader } from "./ModeHeader";

export function SpawtersActions() {
  const router = useRouter();
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const modeCrew = useFlag("mode-crew");
  const social = useFlag("beta-social");
  const crew = modeCrew && social;
  const [join, setJoin] = useState(false);

  return (
    <View testID="home-spawters-actions" style={{ gap: spacing.base }}>
      <ModeHeader mode="spawters" title={t("betaHome.group.title")} subtitle={t("betaHome.group.subtitle")} />
      <View style={{ flexDirection: "row", gap: spacing.sm, paddingHorizontal: spacing.base }}>
        {crew ? <>
          <BandeTile testID="spawters-decide" icon={{ ico: "users" }} label={t("betaSocial.tiles.decider")}
            onPress={() => router.push("/bande/decider")} />
          <BandeTile testID="spawters-join" icon={{ ico: "lock-open" }} label={t("betaHome.group.join")}
            onPress={() => setJoin(open => !open)} />
        </> : null}
        <BandeTile testID="spawters-invite" icon={{ ico: "send" }} label={t("betaHome.group.invite")}
          onPress={() => router.push("/bande/inviter")} />
      </View>
      {crew && join ? <View style={{ paddingHorizontal: spacing.base }}><CrewBlock joinOnly /></View> : null}
    </View>
  );
}
