import { useState } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { MotionPressable } from "../../motion";
import { useTheme } from "../../theme/ThemeProvider";
import { FullScreenModal } from "../primitives/FullScreenModal";
import { print } from "../place/EditorialPlace";
import { Ico } from "../primitives/Ico";

// Commandes de zoom explicites sur Android et sur le Web, y compris sans geste à deux doigts.
export function PosterViewer({ uri, title, close }: { uri: string; title: string; close: () => void }) {
  const { t } = useTranslation();
  const { typography: { preset }, colors } = useTheme();
  const [zoom, setZoom] = useState(1);
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const [failed, setFailed] = useState(false);
  const caption = { ...preset.small, color: print.cream };
  const button = (change: number, label: string) => {
    const next = zoom + change;
    const disabled = next < 1 || next > 4 || failed;
    return <MotionPressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ disabled }} disabled={disabled} onPress={() => setZoom(next)}
      style={({ pressed }) => [s.button, { opacity: disabled ? .35 : pressed ? .7 : 1 }]}>
      <Text style={{ ...preset.h2, color: print.cream }}>{change < 0 ? "−" : "+"}</Text>
    </MotionPressable>;
  };
  return <FullScreenModal animationType="fade" onRequestClose={close} background={colors.surface.inverse}>
    <SafeAreaView style={{ flex: 1 }} edges={["bottom", "left", "right"]}>
      <View style={s.toolbar}>
        <Text accessibilityRole="header" numberOfLines={2} style={[caption, { flex: 1 }]}>{title}</Text>
        <MotionPressable accessibilityRole="button" accessibilityLabel={t("common.close")} onPress={close} style={s.button}>
          <Ico name="close" size={23} color={print.cream} />
        </MotionPressable>
      </View>
      <View testID="holiday-image-frame" style={{ flex: 1 }}
        onLayout={({ nativeEvent: { layout: { width, height } } }) => setFrame({ width, height })}>
        {failed ? <Text style={[caption, { padding: 24 }]}>{t("holidays.image_unavailable")}</Text> :
          frame.width > 0 && frame.height > 0 ? <ScrollView horizontal nestedScrollEnabled>
            <ScrollView nestedScrollEnabled style={{ width: zoom * frame.width, height: frame.height }}>
              <Image testID="holiday-poster-full" resizeMode="contain" accessible accessibilityLabel={title}
                onError={() => setFailed(true)} source={{ uri }}
                style={{ width: zoom * frame.width, height: zoom * frame.height }} />
            </ScrollView>
          </ScrollView> : null}
      </View>
      <View style={s.toolbar}>
        {button(-1, t("holidays.zoom_out"))}
        <Text accessibilityLiveRegion="polite" style={caption}>{zoom * 100} %</Text>
        {button(1, t("holidays.zoom_in"))}
      </View>
    </SafeAreaView>
  </FullScreenModal>;
}

const s = StyleSheet.create({
  toolbar: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingHorizontal: 16,
    paddingVertical: 6, gap: 18 },
  button: { height: 48, width: 48, justifyContent: "center", alignItems: "center" },
});
