import { MotionPressable, MotionView } from "../src/motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, ActivityIndicator, BackHandler, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { randomUUID } from "expo-crypto";
import { useTheme } from "../src/theme/ThemeProvider";
import { Button } from "../src/components/primitives/Button";
import { Chip } from "../src/components/primitives/Chip";
import { Ico } from "../src/components/primitives/Ico";
import { DishVisualImage } from "../src/components/DishVisual";
import { dishVisual } from "../src/lib/dish-visual";
import { useSpawterStore } from "../src/store/spawter-store";
import { useMenuItems } from "../src/lib/use-menu-items";
import { usePlaces } from "../src/lib/use-places";
import { placeDishes } from "../src/lib/place-menu-catalog";
import { dishFromMenu, dishOffMenu, isTypedDishNew, searchMenuDishes, type ReviewDish } from "../src/lib/review-structured";
import { confirmedProducts, journalEntry, productKey } from "../src/lib/tasting";
import { startManualReview } from "../src/lib/manual-review";
import { isSupabaseConfigured } from "../src/lib/data-source";
import { hasPendingMutation } from "../src/lib/offline-queue";
import { appDiagnostic, sendAppFeedback } from "../src/lib/app-support";
import type { SpawtCheckin } from "../src/types/spawt";

type Step = "resume" | "pick" | "report" | "saved" | "sent";
type Params = { placeId: string; placeName?: string; entry?: string; resumeId?: string };

export default function TastingScreen() {
  const params = useLocalSearchParams<Params>();
  const owner = useSpawterStore(s => s.spawter?.id);
  return <Tasting key={JSON.stringify([owner,params.placeId,params.resumeId])} owner={owner} params={params} />;
}

function Tasting({ owner, params }: { owner: string | undefined; params: Params }) {
  const { placeId, resumeId } = params;
  const router = useRouter();
  const { t } = useTranslation();
  const { colors, typography: { preset }, spacing, radius } = useTheme();
  const spawts = useSpawterStore(s => s.spawts);
  const { places, loading, failed } = usePlaces();
  const place = places.find(p => p.id === placeId);
  // Une lecture réussie prime sur un ancien lien. En panne, conserver le lieu
  // déjà choisi depuis la fiche ou le journal pour la saisie hors connexion.
  const name = place?.name || (failed && typeof params.placeName === "string" ? params.placeName.trim() : "");
  const menu = useMenuItems(placeId);
  const dishes = useMemo(() => placeDishes(placeId, menu.items), [placeId, menu.items]);
  const [recent] = useState(() => spawts.find(s => {
    if (!journalEntry(s, owner) || s.place_id !== placeId || s.note_etoiles !== null) return false;
    if (resumeId) return s.id === resumeId;
    const elapsed = Date.now() - Date.parse(s.arrived_at);
    return elapsed >= 0 && elapsed < 4 * 3600_000;
  }));
  const [visit, setVisit] = useState<SpawtCheckin | undefined>(resumeId ? recent : undefined);
  const [step, setStep] = useState<Step>(recent && !resumeId ? "resume" : "pick");
  const [all, setAll] = useState(false);
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<ReviewDish[]>(() => confirmedProducts(visit?.consumed_products));
  const [pending, setPending] = useState(false);
  const [reason, setReason] = useState<number | null>(null);
  const [detail, setDetail] = useState("");
  const attempt = useRef<{ id: string; facts: string; date: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const back = () => router.canGoBack() ? router.back() : router.replace("/(tabs)");
  useEffect(() => {
    if (step !== "report") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!lock.current) { setError(""); setStep("pick"); }
      return true;
    });
    return () => sub.remove();
  }, [step]);
  const title = { ...preset.h1, color: colors.text.primary };
  const body = { ...preset.body, color: colors.text.primary };
  const secondary = { ...preset.small, color: colors.text.secondary };
  const field = { ...body, padding: spacing.base, borderWidth: 1, borderColor: colors.border.strong, borderRadius: radius.md };
  const custom = isTypedDishNew(dishes, query) ? dishOffMenu(query) : null;
  const selected = (d: ReviewDish) => products.some(p => productKey(p) === productKey(d));
  const toggle = (d: ReviewDish) => {
    if (lock.current) return;
    setProducts(old => old.some(p => productKey(p) === productKey(d)) ?
      old.filter(p => productKey(p) !== productKey(d)) : [...old, d]);
    setQuery("");
  };
  const valid = !!(owner && typeof placeId === "string" && placeId && name && (!resumeId || recent));
  const save = async () => {
    if (!valid || !owner || lock.current || !products.length) return;
    lock.current = true; setBusy(true); setError("");
    try {
      const store = useSpawterStore.getState();
      if (store.spawter?.id !== owner) return;
      const row = await startManualReview({
        spawterId: owner, placeId, lat: null, lng: null, products,
        ...(place?.signals && { placeSignals: place.signals }),
        ...(visit && { resumeId: visit.id }),
        spawts: store.spawts, replacePrivate: store.replacePrivateTasting,
        register: async created => {
          if (useSpawterStore.getState().spawter?.id !== owner) throw Error("ACCOUNT_SESSION_CHANGED");
          await store.registerSpawt(created);
          // Une erreur d'écriture de la file après l'enregistrement local doit
          // réutiliser cette visite au prochain essai.
          setVisit(created);
        },
      });
      setVisit(row);
      setPending(isSupabaseConfigured && await hasPendingMutation({ kind: "spawt_insert", row }).catch(() => true));
      setStep("saved");
    } catch { setError(t("review.start_failed")); }
    finally { lock.current = false; setBusy(false); }
  };
  const report = async () => {
    if (!valid || step !== "report" || !owner || reason === null || lock.current || visit || useSpawterStore.getState().spawter?.id !== owner) return;
    lock.current = true; setBusy(true); setError("");
    try {
      const facts = [name, placeId, t("tasting.reasons." + reason), detail.trim()].filter(Boolean).join(" · ");
      // Le serveur accepte la reprise du même identifiant uniquement à texte identique.
      if (attempt.current?.facts !== facts) {
        attempt.current = { id: randomUUID(), facts, date: new Date().toLocaleDateString("fr-FR") };
      }
      const { id, date } = attempt.current;
      await sendAppFeedback(id, "content", facts + " · " + date, "app", appDiagnostic());
      setStep("sent");
    } catch { setError(t("tasting.failed")); }
    finally { lock.current = false; setBusy(false); }
  };
  const cancelVisit = () => {
    if (!visit || lock.current) return;
    Alert.alert(t("tasting.cancelTitle"), t("tasting.cancelBody"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("tasting.cancelVisit"), style: "destructive", onPress: async () => {
        if (lock.current) return;
        lock.current = true; setBusy(true);
        try { await useSpawterStore.getState().cancelPrivateTasting(visit.id); back(); }
        catch { setError(t("tasting.failed")); }
        finally { lock.current = false; setBusy(false); }
      } },
    ]);
  };
  const matches = searchMenuDishes(dishes, query, dishes.length);
  const choices = (rows: ReviewDish[]) => (
    <View style={{ flexDirection: "row", gap: spacing.xs, flexWrap: "wrap" }}>
      {rows.map(d => <Chip key={productKey(d)} label={d.name + "  ×"} variant="dark" selected
        accessibilityLabel={t("tasting.remove", { name: d.name })} onPress={() => toggle(d)} />)}
    </View>
  );
  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface.base }}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.base, paddingVertical: spacing.sm }}>
        <MotionPressable accessibilityRole="button" accessibilityLabel={t("common.back")} disabled={busy}
          onPress={() => { setError(""); if (step === "report") setStep("pick"); else back(); }}
          style={{ width: 44, height: 44, justifyContent: "center" }}><Ico name="arrow-left" size={22} /></MotionPressable>
        <Text numberOfLines={2} style={{ ...preset.h3, flex: 1, color: colors.text.primary }}>{name}</Text>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.base }}>
        <MotionView preset={step === "saved" || step === "sent" ? "rise" : "fade"} replayKey={step} style={{ gap: spacing.base }}>
          {!valid ? loading ? <ActivityIndicator /> : <Text style={body}>{t(owner ? "tasting.invalid" : "place.spawter_required_body")}</Text> :
          step === "resume" && recent ? <>
            <Text style={title}>{t("tasting.editTitle")}</Text>
            <Text style={body}>{t("tasting.editBody")}</Text>
            <Text style={secondary}>{recent.consumed_products?.map(p => p.name).join(" · ")}</Text>
            <Button label={t("tasting.continue")} onPress={() => { setVisit(recent); setProducts(confirmedProducts(recent.consumed_products)); setStep("pick"); }} />
            <Button label={t("tasting.another")} variant="secondary" onPress={() => setStep("pick")} />
          </> : step === "pick" ? <>
            <Text style={title}>{t("tasting.title")}</Text>
            <Text style={body}>{t("tasting.intro")}</Text>
            {products.length > 0 && choices(products)}
            <TextInput testID="tasting-search" value={query} onChangeText={setQuery} maxLength={80} editable={!busy}
              accessibilityLabel={t("tasting.search")} placeholder={t("tasting.search")} placeholderTextColor={colors.text.tertiary} style={field} />
            {custom && !selected(custom) && <Button label={t("tasting.offMenu", { name: custom.name })} onPress={() => toggle(custom)} variant="secondary" />}
            {menu.loading ? <ActivityIndicator /> : !dishes.length && <Text style={secondary}>{t("tasting.empty")}</Text>}
            <View>{matches.slice(0, all ? matches.length : 12).map(d => {
              const dish = dishFromMenu(d);
              return <MotionPressable scaleTo={0.987} key={d.key} accessibilityRole="checkbox" accessibilityState={{ checked: selected(dish) }}
                disabled={busy} onPress={() => toggle(dish)} style={{ flexDirection: "row", alignItems: "center",
                  minHeight: 48, gap: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border.subtle }}>
                <DishVisualImage image={dishVisual(placeId,d)} small style={{width:66,height:58,borderRadius:10,marginVertical:5}}/>
                <Text style={{ ...body, flex: 1 }}>{dish.name}</Text>
                {selected(dish) ? <MotionView preset="pop"><Text style={{ ...preset.h2, color: colors.brand.accent }}>✓</Text></MotionView>
                  : <Text style={{ ...preset.h2, color: colors.brand.accent }}>+</Text>}
              </MotionPressable>;
            })}</View>
            {!all && matches.length > 12 && <Button variant="ghost" label={t("tasting.all")} onPress={() => setAll(true)} />}
          </> : step === "report" ? <>
            <Text style={title}>{t("tasting.nothing")}</Text>
            <Text style={body}>{t("tasting.nothingBody")}</Text>
            {[0,1,2].map(i => <Button key={i} disabled={busy} label={t("tasting.reasons." + i)}
              variant={i === reason ? "primary" : "secondary"} onPress={() => setReason(i)} />)}
            <TextInput multiline maxLength={1000} placeholder={t("tasting.detail")} accessibilityLabel={t("tasting.detail")}
              placeholderTextColor={colors.text.tertiary} style={field} editable={!busy} value={detail} onChangeText={setDetail} />
            <Button label={t("tasting.send")} disabled={busy || reason === null} onPress={() => void report()} />
            <Button label={t("common.cancel")} variant="ghost" disabled={busy} onPress={back} />
          </> : step === "saved" && visit ? <>
            <Text style={title}>{t("tasting.recorded")}</Text>
            <Text style={body}>{products.map(d => d.name).join(" · ")}</Text>
            <Text style={secondary}>{t("tasting.private")}</Text>
            {(pending || !isSupabaseConfigured) && <Text style={secondary}>{t(pending ? "tasting.pending" : "tasting.local")}</Text>}
            <Button label={t("tasting.review")} variant="gold" onPress={() => router.replace({ pathname: "/review/[spawt_id]",
              params: { spawt_id: visit.id, place_name: name, entry: params.entry ?? "post_spawt" } })} />
            <Button label={t("tasting.finish")} onPress={back} />
            <Button label={t("tasting.journal")} variant="secondary" onPress={() => router.replace("/spawts")} />
            <Button label={t("tasting.edit")} variant="ghost" onPress={() => setStep("pick")} />
          </> : <>
            <Text style={title}>{t("tasting.sent")}</Text>
            <Text accessibilityRole="alert" style={body}>{t("support.receipt", { id: attempt.current?.id.slice(0, 8) })}</Text>
            <Button label={t("support.history")} variant="secondary" onPress={() => router.replace("/support")} />
            <Button label={t("tasting.finish")} onPress={back} />
          </>}
        </MotionView>
      </ScrollView>
      {error ? <Text accessibilityRole="alert" style={{ ...secondary, padding: spacing.base, color: colors.state.danger }}>{error}</Text> : null}
      {valid && step === "pick" && <View style={{ padding: spacing.base, gap: spacing.xs }}>
        <Button label={t("tasting.save")} variant="gold" disabled={busy || !products.length} onPress={() => void save()} />
        {visit && !products.length && <Button variant="secondary" label={t("tasting.cancelVisit")} disabled={busy} onPress={cancelVisit} />}
        {!visit && <Button label={t("tasting.skip")} variant="ghost" disabled={busy} onPress={() => { setError(""); setStep("report"); }} />}
      </View>}
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
