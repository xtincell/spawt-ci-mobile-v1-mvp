import { useState } from "react";
import { Image, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "../primitives/Ico";
import type { MenuDocument } from "../../lib/place-menu-documents";

export type ReadableMenu = Pick<MenuDocument, "id" | "title" | "pages">;

function DocumentReader({ document, close }: { document: ReadableMenu; close: () => void }) {
  const { t } = useTranslation();
  const { colors, spacing, typography: { preset } } = useTheme();
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const current = document.pages[index]!;
  const button = { minWidth: 44, minHeight: 44, alignItems: "center" as const, justifyContent: "center" as const };
  const choose = (page: number) => { setIndex(page); setFailed(false); setZoomed(false); };
  return <Modal visible animationType="slide" onRequestClose={close}>
    <SafeAreaView testID="menu-document-reader" style={{ flex: 1, backgroundColor: colors.surface.base }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.base, gap: spacing.sm }}>
        <Text accessibilityRole="header" style={{ ...preset.h2, color: colors.text.primary, flex: 1 }}>{document.title}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t("menu_detail.close")} style={button} onPress={close}><Ico name="close" /></Pressable>
      </View>
      <View style={{ flex: 1 }} onLayout={e => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
        {failed ? <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.sm }}>
          <Text accessibilityRole="alert" style={{ ...preset.body, color: colors.text.secondary }}>{t("menu_detail.image_failed")}</Text>
          <Pressable style={button} accessibilityRole="button" onPress={() => { setFailed(false); setAttempt(n => n + 1); }}>
            <Text style={{ ...preset.body, color: colors.brand.accent }}>{t("common.retry")}</Text>
          </Pressable></View> : size.width > 0 && <ScrollView key={index + "-" + zoomed} horizontal nestedScrollEnabled bounces={zoomed}>
          <ScrollView nestedScrollEnabled bounces={zoomed}>
            <Image key={attempt} source={{ uri: current.image_url }} resizeMode="contain" accessibilityLabel={current.label ?? document.title}
              onError={() => setFailed(true)}
              style={{ width: size.width * (zoomed ? 2 : 1), height: size.height * (zoomed ? 2 : 1) }} />
          </ScrollView>
        </ScrollView>}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.base, gap: spacing.xs }}>
        <Pressable style={button} disabled={index === 0} accessibilityRole="button" accessibilityLabel={t("menu_detail.previous")}
          onPress={() => choose(index - 1)}><Ico name="chevron-left" color={index ? colors.brand.accent : colors.text.tertiary} /></Pressable>
        <Text accessibilityLiveRegion="polite" style={{ ...preset.small, color: colors.text.secondary }}>{t("menu_detail.page", { index: index + 1, count: document.pages.length })}</Text>
        <Pressable style={button} accessibilityRole="button" disabled={failed} onPress={() => setZoomed(x => !x)}>
          <Text style={{ ...preset.small, color: colors.brand.accent }}>{t(zoomed ? "menu_detail.zoom_out" : "menu_detail.zoom_in")}</Text>
        </Pressable>
        <Pressable style={button} disabled={index + 1 === document.pages.length} accessibilityRole="button" accessibilityLabel={t("menu_detail.next")}
          onPress={() => choose(index + 1)}><Ico name="chevron-right" color={index + 1 < document.pages.length ? colors.brand.accent : colors.text.tertiary} /></Pressable>
      </View>
    </SafeAreaView>
  </Modal>;
}

export function MenuDocuments({ documents }: { documents: ReadableMenu[] }) {
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const [open, setOpen] = useState<ReadableMenu | null>(null);
  if (!documents.length) return null;
  return <View style={{ gap: spacing.sm }}>
    <Text accessibilityRole="header" style={{ ...preset.h3, color: colors.text.primary }}>{t("menu_detail.documents")}</Text>
    {documents.map(document => <Pressable key={document.id} accessibilityRole="button" onPress={() => setOpen(document)}
      testID={`menu-document-${document.id}`}
      style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 60, paddingVertical: spacing.xs }}>
      <Image source={{ uri: document.pages[0]!.image_url }} style={{ width: 52, height: 64, borderRadius: radius.sm, backgroundColor: colors.surface.subtle }} resizeMode="cover" />
      <View style={{ flex: 1 }}><Text style={{ ...preset.body, color: colors.text.primary }}>{document.title}</Text>
        <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("menu_detail.pages", { count: document.pages.length })}</Text></View>
      <Ico name="chevron-right" size={18} />
    </Pressable>)}
    {open && <DocumentReader key={open.id} document={open} close={() => setOpen(null)} />}
  </View>;
}
