import { MotionPressable } from "../src/motion";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, ScrollView, Share, Switch, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import * as Crypto from "expo-crypto";
import { useOwnedDraft } from "../src/lib/use-owned-draft";
import { useTheme } from "../src/theme/ThemeProvider";
import { useSpawterStore } from "../src/store/spawter-store";
import { appDiagnostic, checkAppContent, listAppFeedback, sendAppFeedback, type AppDiagnostic, type AppFeedback, type FeedbackKind } from "../src/lib/app-support";
// Bêta 2 (`beta-bug`) : « Signaler un bug » ouvre ce même écran, formulaire d'abord, avec l'écran d'où l'on
// vient et une capture à joindre. Drapeau éteint : l'écran « Aide et retours » de la 63, inchangé.
import { useFlag } from "../src/store/feature-flags";
import { BETA_BUG_FLAG, clearPendingCapture, readPendingCapture, screenContextFrom, screenLabel, sendFeedbackCapture, type CaptureOutcome } from "../src/lib/bug-report";
import { pickGalleryImage } from "../src/lib/pick-gallery-image";
import { BugCapturePicker, type BugAttachment } from "../src/components/BugCapturePicker";

interface FeedbackDraft { id: string; kind: FeedbackKind; message: string }
const newFeedbackDraft = (kind: FeedbackKind = "bug"): FeedbackDraft => ({ id: Crypto.randomUUID(), kind, message: "" });
const validFeedbackDraft = (value: unknown): value is FeedbackDraft => {
  if (!value || typeof value !== "object") return false;
  const d = value as Partial<FeedbackDraft>;
  return typeof d.id === "string" && typeof d.message === "string" && ["bug", "idea", "content"].includes(d.kind ?? "");
};

export default function SupportScreen() {
  const theme = useTheme(); const { t } = useTranslation(); const router = useRouter();
  const { context, topic, screen } = useLocalSearchParams<{ context?: string; topic?: string; screen?: string }>();
  const question = topic === "question" && typeof context === "string" && /^place:[a-f0-9-]{36}$/.test(context);
  const createDraft = useCallback(() => newFeedbackDraft(question ? "content" : "bug"), [question]);
  const spawterId = useSpawterStore(s => s.spawter?.id);
  const betaBug = useFlag(BETA_BUG_FLAG);
  const bugFirst = betaBug && topic === "bug";
  const fromScreen = betaBug ? screenContextFrom(screen) : null;
  const [previousCapture] = useState(() => (bugFirst ? readPendingCapture(fromScreen) : null));
  useEffect(() => () => clearPendingCapture(), []);
  const [attachment, setAttachment] = useState<BugAttachment | null>(null);
  const [picking, setPicking] = useState(false); const [pickFailed, setPickFailed] = useState(false);
  const [captureOutcome, setCaptureOutcome] = useState<CaptureOutcome | null>(null);
  const [diagnostic, setDiagnostic] = useState<AppDiagnostic>(appDiagnostic);
  const [checking, setChecking] = useState(false); const [checkFailed, setCheckFailed] = useState(false);
  const [includeChecks, setIncludeChecks] = useState(true);
  const draftKey = `spawt:feedback-draft:${spawterId ?? "anonymous"}` + (question ? ":" + context : "");
  const currentKey = useRef(draftKey); currentKey.current = draftKey;
  const { draft, setDraft, ready } = useOwnedDraft(draftKey, createDraft, validFeedbackDraft);
  const [sending, setSending] = useState(false);
  const [sendFailed, setSendFailed] = useState(false); const [receipt, setReceipt] = useState("");
  const [rows, setRows] = useState<AppFeedback[]>([]); const [historyFailed, setHistoryFailed] = useState(false);
  useEffect(() => {
    setRows([]); setReceipt(""); setSending(false); setSendFailed(false);
    setAttachment(null); setCaptureOutcome(null);
  }, [draftKey]);
  const history = useCallback(async () => {
    if (!spawterId) return;
    try { const data = await listAppFeedback(spawterId); if (currentKey.current === draftKey) { setRows(data); setHistoryFailed(false); } }
    catch { if (currentKey.current === draftKey) setHistoryFailed(true); }
  }, [spawterId, draftKey]);
  useFocusEffect(useCallback(() => { void history(); }, [history]));
  const check = async () => {
    setChecking(true); setCheckFailed(false);
    try { setDiagnostic(await checkAppContent()); } catch { setCheckFailed(true); }
    finally { setChecking(false); }
  };
  const pickFromGallery = async () => {
    if (picking || sending) return;
    setPicking(true); setPickFailed(false);
    try {
      const uri = await pickGalleryImage();
      if (uri) { setAttachment({ uri, source: "gallery" }); setReceipt(""); setCaptureOutcome(null); }
    } catch { setPickFailed(true); } finally { setPicking(false); }
  };
  const send = async () => {
    if (sending || !spawterId || draft.message.trim().length < 10) return;
    setSending(true); setSendFailed(false); setReceipt(""); setCaptureOutcome(null);
    const capture = betaBug ? attachment : null;
    // L'écran d'où l'on vient : celui que l'écran appelant nomme, sinon (bêta) la route qui a ouvert « Signaler un bug ».
    const screenContext = context && /^(envies|(place|liste):[a-f0-9-]{36})$/.test(context) ? context : fromScreen;
    try {
      const id = await sendAppFeedback(draft.id, draft.kind, draft.message, context === "data_load" ? "data_load" : "app", { ...(includeChecks ? diagnostic : appDiagnostic()), ...(screenContext ? { screenContext } : {}) });
      if (currentKey.current !== draftKey) return;
      // Le retour est reçu ; la capture suit et ne peut plus le faire échouer.
      const outcome = capture ? await sendFeedbackCapture(capture.uri, spawterId, id) : null;
      if (currentKey.current !== draftKey) return;
      setReceipt(id.slice(0, 8)); setDraft({ id: Crypto.randomUUID(), kind: "bug", message: "" });
      if (capture) { setCaptureOutcome(outcome); setAttachment(null); }
      await history();
    } catch { if (currentKey.current === draftKey) setSendFailed(true); } finally { if (currentKey.current === draftKey) setSending(false); }
  };
  const body = { ...theme.typography.preset.body, color: theme.colors.text.primary };
  const button = (label: string, onPress: () => void, id: string, disabled = false) => <MotionPressable testID={id} accessibilityRole="button" disabled={disabled} onPress={onPress} style={{ minHeight: 44, justifyContent: "center", opacity: disabled ? 0.5 : 1 }}><Text style={{ ...body, color: theme.colors.brand.accent }}>{label}</Text></MotionPressable>;
  if (!ready) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.base }}><ActivityIndicator accessibilityLabel={t("common.loading")} /></SafeAreaView>;
  const version = t("support.version", { version: diagnostic.version, build: diagnostic.build });
  const verified = diagnostic.checkedAt ? t("support.checked_at", { date: new Date(diagnostic.checkedAt).toLocaleString("fr-FR") }) : "";
  const results = diagnostic.checks?.map(({ key, ok, count }) => {
    const status = !ok ? t("support.unavailable") : count === undefined ? t("support.ok") : t("support.read_count", { count });
    return { key, line: `${t(`support.checks.${key}`)} · ${status}` };
  }) ?? [];
  const shareChecks = () => {
    const message = __DEV__ ? JSON.stringify(diagnostic, null, 2) : [
      `SPAWT · ${version} · ${diagnostic.platform}`, verified, ...results.map(result => result.line),
    ].join("\n");
    void Share.share({ message }).catch(() => {});
  };
  const checks = <Fragment key="checks">
    {bugFirst ? <Text accessibilityRole="header" style={{ ...theme.typography.preset.h2, color: theme.colors.text.primary, marginTop: theme.spacing.base }}>{t("betaBug.app_title")}</Text> : null}
    <Text style={body}>{version}</Text>
    <Text style={body}>{t("support.check_intro")}</Text>
    {button(t("support.check"), () => void check(), "support-check", checking)}
    {checking ? <ActivityIndicator accessibilityLabel={t("common.loading")} /> : null}
    {checkFailed ? <Text accessibilityRole="alert" style={body}>{t("support.check_failed")}</Text> : null}
    {results.map(result => <Text key={result.key} testID={`support-check-${result.key}`} style={body}>{result.line}</Text>)}
    {diagnostic.checkedAt ? <>
      <Text style={{ ...theme.typography.preset.small, color: theme.colors.text.secondary }}>{verified}</Text>
      {button(t("support.share"), shareChecks, "support-share")}
    </> : null}
  </Fragment>;
  const form = <Fragment key="form">
    {bugFirst ? null : <Text accessibilityRole="header" style={{ ...theme.typography.preset.h2, color: theme.colors.text.primary, marginTop: theme.spacing.base }}>{t("support.send_title")}</Text>}
    {bugFirst && fromScreen ? <Text testID="support-from-screen" style={{ ...theme.typography.preset.small, color: theme.colors.text.secondary }}>{t("betaBug.from_screen", { screen: t(`betaBug.screens.${screenLabel(fromScreen)}`) })}</Text> : null}
    <Text style={body}>{t("support.private")}</Text>
    <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.base }}>
      {(["bug", "content", "idea"] as const).map(kind => <MotionPressable key={kind} accessibilityRole="radio" accessibilityState={{ checked: draft.kind === kind }} disabled={sending} onPress={() => setDraft(d => ({ ...d, id: Crypto.randomUUID(), kind }))} style={{ minHeight: 44, justifyContent: "center" }}><Text style={{ ...body, textDecorationLine: draft.kind === kind ? "underline" : "none" }}>{t(`support.kinds.${kind}`)}</Text></MotionPressable>)}
    </View>
    <TextInput testID="support-message" accessibilityLabel={t("support.message")} placeholder={t("support.message")} placeholderTextColor={theme.colors.text.secondary} multiline maxLength={4000} editable={ready && !sending} value={draft.message} onChangeText={message => { setReceipt(""); setDraft(d => ({ ...d, id: Crypto.randomUUID(), message })); }} style={{ ...body, minHeight: 120, textAlignVertical: "top", borderWidth: 1, borderColor: theme.colors.text.tertiary, borderRadius: theme.radius.md, padding: theme.spacing.base }} />
    {betaBug ? <BugCapturePicker previous={previousCapture} attachment={attachment} disabled={sending || picking}
      onUsePrevious={() => { if (previousCapture) { setAttachment({ uri: previousCapture, source: "previous" }); setReceipt(""); setCaptureOutcome(null); } }}
      onPickGallery={() => void pickFromGallery()} onRemove={() => setAttachment(null)} /> : null}
    {pickFailed ? <Text testID="support-gallery-error" accessibilityRole="alert" style={body}>{t("betaBug.gallery_failed")}</Text> : null}
    <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.sm }}><Switch accessibilityLabel={t("support.attach")} value={includeChecks} onValueChange={setIncludeChecks} /><Text style={{ ...body, flex: 1 }}>{t("support.attach")}</Text></View>
    <Text style={{ ...theme.typography.preset.small, color: theme.colors.text.secondary }}>{t(betaBug ? "betaBug.privacy" : "support.privacy")}</Text>
    {!spawterId ? <Text style={body}>{t("support.signin")}</Text> : null}
    {button(t(sending ? "support.sending" : "support.send"), () => void send(), "support-send", !ready || sending || !spawterId || draft.message.trim().length < 10)}
    {sendFailed ? <Text testID="support-send-error" accessibilityRole="alert" style={body}>{t("support.send_failed")}</Text> : null}
    {receipt ? <Text testID="support-receipt" accessibilityRole="alert" style={body}>{t("support.receipt", { id: receipt })}</Text> : null}
    {receipt && captureOutcome ? <Text testID={`support-capture-${captureOutcome}`} accessibilityRole="alert" style={body}>{t(`betaBug.capture_${captureOutcome}`)}</Text> : null}
  </Fragment>;
  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.base }}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.sm }}>
      {button(t("common.back"), () => router.back(), "support-back")}
      <Text accessibilityRole="header" style={{ ...theme.typography.preset.h1, color: theme.colors.text.primary }}>{t(bugFirst ? "betaBug.title" : "support.title")}</Text>
      {bugFirst ? [form, checks] : [checks, form]}
      <Text accessibilityRole="header" style={{ ...theme.typography.preset.h2, color: theme.colors.text.primary }}>{t("support.history")}</Text>
      {button(t("support.refresh"), () => void history(), "support-refresh")}
      {historyFailed ? <Text accessibilityRole="alert" style={body}>{t("support.history_failed")}</Text> : null}
      {rows.map(row => <View key={row.id} testID={`support-ticket-${row.id}`} style={{ padding: theme.spacing.base, gap: theme.spacing.sm, backgroundColor: theme.colors.surface.subtle, borderRadius: theme.radius.card }}>
        <Text style={body}>{t(`support.status.${row.status}`)} · {row.id.slice(0, 8)}</Text><Text style={body}>{row.message}</Text>
        {row.staff_reply ? <Text testID="support-team-reply" style={body}>{t("support.reply", { reply: row.staff_reply })}</Text> : null}
      </View>)}
    </ScrollView>
  </SafeAreaView>;
}
