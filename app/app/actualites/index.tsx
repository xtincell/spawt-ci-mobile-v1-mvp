import { MotionPressable } from "../../src/motion";
import { Keyboard, ScrollView, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { Announcements } from "../../src/components/Announcements";
import { Ico } from "../../src/components/primitives/Ico";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function AnnouncementsScreen() {
  const { colors, spacing } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const back = () => {
    Keyboard.dismiss();
    if (router.canGoBack()) router.back();
    else router.replace(id ? "/actualites" : "/");
  };
  return <SafeAreaView edges={["top","bottom"]} style={{ flex: 1, backgroundColor: colors.surface.base }}>
    <MotionPressable testID="announcements-back" accessibilityRole="button" accessibilityLabel={t("common.back")} onPress={back}
      style={({pressed})=>({ alignSelf:"flex-start", minHeight:48, flexDirection:"row", alignItems:"center",
        paddingHorizontal:spacing.base, gap:7, opacity:pressed?.65:1 })}>
      <Ico name="arrow-left" size={19} color={colors.brand.deep}/>
      <Text style={{ fontFamily:"Gotham-Medium",fontSize:14,color:colors.brand.deep }}>{t("common.back")}</Text>
    </MotionPressable>
    <ScrollView key={id ?? "feed"} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets>
      <Announcements {...(id ? { id } : {})} />
    </ScrollView>
  </SafeAreaView>;
}
