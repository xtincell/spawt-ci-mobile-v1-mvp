import { useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, Animated, Platform, Pressable, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import Svg, { Path } from "react-native-svg";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useTheme } from "../../theme/ThemeProvider";
import { useReducedMotion } from "../GoutSheet";
import { dayField, timeField, xof } from "../../lib/vacation";

export function confirmChange(title: string, message: string, accept: string, cancel: string, onPress: () => void) {
  if (Platform.OS === "web") {
    if (window.confirm(title + "\n" + message)) onPress();
    return;
  }
  Alert.alert(title, message, [{ text: cancel, style: "cancel" }, { text: accept, style: "destructive", onPress }]);
}

const paths = {
  calendar: "M8 2v5m8-5v5M3 10h18M5 4h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM8 15l3 3 5-5",
  ideas: "M9 18h6m-5 3h4M8 15C8 13 5 13 5 9a7 7 0 1 1 14 0c0 4-3 4-3 6ZM12 15V9m-2 0 2 2 2-2",
  badges: "M7 3h10v5q0 6-5 7-5-1-5-7ZM7 5H3q0 6 5 6m9-6h4q0 6-5 6m-4 4v5m-4 1h8",
  budget: "M17 8V3L5 6Q3 7 3 9v10q0 2 2 2h14q2 0 2-2V9q0-1-1-1H4m17 5h-6q-3 0-3 2t3 2h6m-5-2h.2",
  discovery: "M12 22S4 15 4 9a8 8 0 1 1 16 0c0 6-8 13-8 13ZM9 9a3 3 0 1 1 6 0 3 3 0 1 1-6 0",
  eve: "m8 9-6 13 13-6Zm4-2 1-4m4 8 5-1m-6-3 4-4M5 4l2 2m12 10 2 2M6 14l4 4",
  plus: "M4 12h16M12 4v16", back: "M20 12H4m7-7-7 7 7 7", edit: "m4 15-1 6 6-1L21 8l-5-5Zm9-9 5 5",
  check: "m4 12 5 5L20 6", clock: "M12 7v5l4 2m5-2a9 9 0 1 1-18 0 9 9 0 1 1 18 0",
};
type Icon = keyof typeof paths;
export function Pictogram({ name, color, size = 20 }: { name: Icon; color: string; size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}
    strokeLinecap="round" strokeLinejoin="round" accessible={false}><Path d={paths[name]} /></Svg>;
}
export function Action({ label, icon, selected, onPress, plain, primary, testID, segment, accessibleLabel }: {
  label: string; icon?: Icon; selected?: boolean; onPress: () => void; plain?: boolean; primary?: boolean; testID?: string;
  segment?: boolean; accessibleLabel?: string;
}) {
  const { colors, typography, radius, spacing } = useTheme();
  const active = primary || selected;
  const ink = active ? colors.text.inverse : colors.brand.deep;
  const scale = useRef(new Animated.Value(1)).current;
  const reduced = useReducedMotion();
  function press(value: number) {
    if (!reduced) Animated.spring(scale, { toValue: value, useNativeDriver: true, friction: 7, tension: 180 }).start();
  }
  return <Pressable accessibilityRole={segment ? "tab" : "button"} accessibilityLabel={accessibleLabel ?? label}
    accessibilityState={selected === undefined ? {} : { selected }} testID={testID}
    onPress={onPress} onPressIn={() => press(.95)} onPressOut={() => press(1)} style={segment ? { flex: 1 } : { flexShrink: 1 }}>
    <Animated.View style={{ transform: [{ scale }], flexDirection: "row", alignItems: "center", justifyContent: "center",
      minHeight: 44, paddingHorizontal: plain || segment ? spacing.xs : spacing.md, gap: spacing.xs, borderRadius: radius.md,
      backgroundColor: active ? colors.brand.deep : plain || segment ? "transparent" : colors.surface.paper }}>
      {icon ? <Pictogram name={icon} size={18} color={active ? colors.brand.honey : ink} /> : null}
      <Text style={{ ...typography.preset.data, fontSize: 13, color: ink, flexShrink: 1, textAlign: "center" }}>{label}</Text>
    </Animated.View>
  </Pressable>;
}

export function Rise({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) { value.setValue(1); return; }
    const anim = Animated.timing(value, { toValue: 1, duration: 210, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [value, reduced]);
  return <Animated.View style={{ opacity: value, transform: [{ translateY: value.interpolate({
    inputRange: [0, 1], outputRange: [9, 0],
  }) }], gap: 12 }}>{children}</Animated.View>;
}

export function Meter({ value, limit, dark = false }: { value: number; limit: number; dark?: boolean }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const toValue = limit ? Math.min(1, value / limit) : Number(value > 0);
    if (reduced) { progress.setValue(toValue); return; }
    const anim = Animated.timing(progress, { toValue, duration: 430, useNativeDriver: false });
    anim.start();
    return () => anim.stop();
  }, [progress, reduced, value, limit]);
  return <View style={{ height: 6, overflow: "hidden", borderRadius: 5,
    backgroundColor: dark ? colors.overlay.separator : colors.surface.subtle }}>
    <Animated.View style={{ width: progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
      height: 6, borderRadius: 5, backgroundColor: value > limit ? colors.state.warning :
        dark ? colors.brand.honey : colors.brand.accent }} />
  </View>;
}

export const shortDate = (day: string) => new Date(day).toLocaleDateString("fr-CI", {
  day: "numeric", month: "short", timeZone: "Africa/Abidjan" });
export const longDate = (day: string) => new Date(day).toLocaleDateString("fr-CI", {
  day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Abidjan" });

type FieldProps = { label: string; value: string; update: (v: string) => void; numeric?: boolean;
  length?: number; multiline?: boolean; testID?: string };
export function Field({ label, value, update, numeric, length, multiline, testID }: FieldProps) {
  const { colors, typography, radius, spacing } = useTheme();
  const [focused, setFocused] = useState(false);
  return <View style={{ gap: spacing.xs }}>
    <Text style={{ ...typography.preset.data, color: colors.text.secondary }}>{label}</Text>
    <TextInput testID={testID} accessibilityLabel={label} keyboardType={numeric ? "number-pad" : "default"}
      multiline={multiline} maxLength={length} value={value} onChangeText={update}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={{ ...typography.preset.body, color: colors.text.primary, borderRadius: radius.md, borderWidth: 1,
        borderColor: focused ? colors.brand.accent : colors.border.strong, minHeight: multiline ? 78 : 48,
        paddingHorizontal: spacing.md, paddingVertical: spacing.sm, textAlignVertical: multiline ? "top" : "center" }} />
  </View>;
}

export function Amount({ label, value, update, testID }: { label: string; value: number | null;
  update: (v: number | null) => void; testID?: string }) {
  return <Field numeric label={label} value={value === null ? "" : xof(value)} testID={testID ?? "amount"} update={v => {
    const n = v.replace(/\D/g, "").slice(0, 9);
    update(n ? Number(n) : null);
  }} />;
}

export function DateField({ label, value, update, time = false }: { label: string; value: string;
  update: (v: string) => void; time?: boolean }) {
  const [show, setShow] = useState(false);
  const [raw, setRaw] = useState(time ? value : value.split("-").reverse().join("/"));
  const { t } = useTranslation();
  if (Platform.OS === "web") return <Field label={label + " · " + t(time ? "vacancesPlus.hhmm" : "vacancesPlus.ddmm")}
    value={raw} numeric length={time ? 5 : 10} update={v => {
      const n = v.replace(/\D/g, "").slice(0, time ? 4 : 8);
      const typed = time ? n.replace(/^(\d{2})(\d+)/, "$1:$2") :
        n.replace(/^(\d{2})(\d+)/, "$1/$2").replace(/^(\d{2}\/\d{2})(\d+)/, "$1/$2");
      setRaw(typed);
      update(time ? typed : typed.split("/").reverse().join("-"));
    }} />;
  const valid = time ? timeField.safeParse(value).success : dayField.safeParse(value).success;
  const formatted = valid ? time ? value : longDate(value) : t("vacancesPlus.unknownTime");
  const initial = valid ? new Date(time ? "2026-01-01T" + value + ":00Z" : value + "T12:00:00Z") : new Date();
  return <View>
    <Action icon={time ? "clock" : "calendar"} label={label + " · " + formatted} onPress={() => setShow(!show)} />
    {show ? <DateTimePicker mode={time ? "time" : "date"} value={initial} timeZoneName="Africa/Abidjan"
      display={Platform.OS === "ios" ? "spinner" : "default"} is24Hour
      onChange={(e, date) => {
        if (Platform.OS !== "ios") setShow(false);
        if (date && e.type === "set") update(time ? date.toISOString().slice(11, 16) : date.toISOString().slice(0, 10));
      }} /> : null}
    {time && value ? <Action plain label={t("vacancesPlus.clearTime")} onPress={() => { setShow(false); update(""); }} /> : null}
  </View>;
}
