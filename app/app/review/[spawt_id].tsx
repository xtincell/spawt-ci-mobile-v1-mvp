import { MotionPressable } from "../../src/motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert, Text, View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { pickGalleryImage } from "../../src/lib/pick-gallery-image";
import { useTheme } from "../../src/theme/ThemeProvider";
import { useSpawterStore } from "../../src/store/spawter-store";
import { journalEntry } from "../../src/lib/tasting";
import { prepareReview } from "../../src/lib/review-products";
import { track } from "../../src/lib/analytics";
import { compressPhoto, uploadReviewPhoto } from "../../src/lib/storage-photos";
import { getPlace, isSupabaseConfigured } from "../../src/lib/data-source";
import { legacyReviewRating } from "../../src/lib/review-ratings";
import { clearReviewDraft, loadReviewDraft, persistDraftPhoto, removeDraftPhotos, saveReviewDraft, type ReviewDraft } from "../../src/lib/review-drafts";
import { notifyReviewChanged } from "../../src/lib/review-events";
import { useFlag } from "../../src/store/feature-flags";
import { buildStructuredFields } from "../../src/lib/review-structured";
import { StructuredReview } from "../../src/components/review/StructuredReview";
import { shouldOfferDuel } from "../../src/lib/duel-entry";

const EMPTY_DRAFT: ReviewDraft = { note_cuisine: null, note_cadre: null, note_service: null, tags: [], text: "", photoUris: [] };
type Params = { spawt_id: string; entry?: string; place_name?: string };

export default function ReviewScreen() {
  const params = useLocalSearchParams<Params>();
  const owner = useSpawterStore(s => s.spawter?.id);
  // Une autre visite ou un autre compte ne doit jamais hériter du formulaire ouvert.
  return <VisitReview key={JSON.stringify([owner, params.spawt_id])} params={params} />;
}

function VisitReview({ params }: { params: Params }) {
  const router = useRouter();
  const { t } = useTranslation();
  const theme = useTheme();
  const spawts = useSpawterStore(s => s.spawts);
  const spawter = useSpawterStore(s => s.spawter);
  const attachReview = useSpawterStore(s => s.attachReviewToSpawt);
  // Les options restent pilotées séparément de la notation obligatoire.
  const betaHome = useFlag("beta-accueil");
  const structuredFlag = useFlag("beta-avis-structure");
  const ambiancesFlag = useFlag("beta-ambiances");
  // Bêta 2 (`beta-progression`) : le duel du Palais suit l'avis publié, s'il y a un lieu du même genre.
  const progressionFlag = useFlag("beta-progression");

  const spawt = useMemo(() => spawts.find(s => s.id === params.spawt_id && s.spawter_id === spawter?.id && !s.is_seed && !s.is_cancelled), [spawts, params.spawt_id, spawter?.id]);
  const [draft, setDraft] = useState<ReviewDraft>(EMPTY_DRAFT);
  const [ready, setReady] = useState(false);
  const [placeName, setPlaceName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [addingPhoto, setAddingPhoto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const photoBusy = useRef(false);
  const published = useRef(false);
  const placeId = spawt?.place_id;
  const ownerId = spawter?.id;
  const spawtId = spawt?.id;
  const allowWait = !!(structuredFlag && betaHome && spawt?.is_verified && spawt.checked_in_at && spawt.check_in_type !== "passive");
  const review = prepareReview(spawt?.consumed_products, draft, allowWait);
  const hasProducts = !!spawt && journalEntry(spawt, ownerId);

  useEffect(() => {
    if (!ownerId || !spawtId || !hasProducts) return;
    let active = true;
    setReady(false);
    loadReviewDraft(ownerId, spawtId).then(saved => {
      if (active) { setDraft(saved ?? EMPTY_DRAFT); setPlaceName(current => saved?.placeName ?? params.place_name ?? current); setReady(true); }
    }).catch(() => { if (active) setError(t("review.draft_failed")); });
    return () => { active = false; };
  }, [ownerId, spawtId, params.place_name, hasProducts, t]);

  useEffect(() => {
    if (!ready || !ownerId || !spawtId || busy.current || published.current) return;
    void saveReviewDraft(ownerId, spawtId, { ...draft, placeName }).catch(() => setError(t("review.draft_failed")));
  }, [draft, ready, ownerId, spawtId, placeName, t]);

  useEffect(() => {
    if (!placeId) return;
    let active = true;
    void getPlace(placeId).then(place => { if (active) setPlaceName(current => place?.name ?? current); }).catch(() => undefined);
    track({ name: "review_started", properties: { place_id: placeId, entry_point: params.entry === "place_detail" ? "place_detail" : "post_spawt" } });
    return () => { active = false; };
  }, [placeId, params.entry]);

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else if (placeId) router.replace(`/place/${placeId}`);
    else router.replace("/(tabs)");
  }, [router, placeId]);

  const leave = async (keepPrivate: boolean) => {
    if (busy.current || photoBusy.current || !ownerId || !spawtId || !placeId) return;
    if (!ready) { close(); return; }
    busy.current = true;
    setSubmitting(true);
    try {
      const products = keepPrivate ? review.products.map(item => ({ ...item, shared: false })) : review.products;
      await saveReviewDraft(ownerId, spawtId, { ...draft, placeName, products });
      track({ name: "review_abandoned", properties: { place_id: placeId, had_note: !!(draft.note_cadre || draft.note_service || products.some(p => p.rating)) } });
      if (keepPrivate) Alert.alert(t("reviewProducts.kept"), t("reviewProducts.keptBody"));
      close();
    } catch {
      setError(t("review.draft_failed")); setSubmitting(false); busy.current = false;
    }
  };

  const addPhoto = async (productKey?: string) => {
    if (!ownerId || !spawtId || photoBusy.current || busy.current || draft.photoUris.length >= 3) return;
    // Sans choix explicite, une photo de groupe ne revient pas au premier produit.
    if (!review.shared.length || (productKey && !review.shared.some(p => p.key === productKey))) return;
    const target = productKey ?? (review.shared.length === 1 ? review.shared[0]!.key : null);
    photoBusy.current = true; setAddingPhoto(true);
    setError(previous => previous === t("review.photo_failed") ? null : previous);
    try {
      const selected = await pickGalleryImage();
      if (!selected) return;
      const compressed = await compressPhoto(selected);
      const uri = await persistDraftPhoto(compressed, ownerId, spawtId);
      setDraft(prev => ({ ...prev, photoTargets: { ...prev.photoTargets, [uri]: target }, photoUris: [...prev.photoUris, uri].slice(0, 3) }));
      track({ name: "review_photo_added", properties: { place_id: placeId ?? "", photos_count_now: draft.photoUris.length + 1 } });
    } catch (err) {
      if (__DEV__) console.warn("[review] photo add failed", err);
      setError(t("review.photo_failed"));
    } finally { photoBusy.current = false; setAddingPhoto(false); }
  };

  const submit = async () => {
    if (!spawt || !ownerId || !hasProducts || !ready || busy.current || photoBusy.current) return;
    const { ratings, reviewProducts, shared, photos, complete, minutes } = prepareReview(spawt.consumed_products, draft, allowWait);
    if (!complete || !ratings || !shared.length) return;
    busy.current = true; setSubmitting(true); setError(null);
    try {
      await saveReviewDraft(ownerId, spawt.id, { ...draft, placeName });
      const paths: string[] = [];
      for (let i = 0; i < photos.length; i++) {
        const path = isSupabaseConfigured
          ? await uploadReviewPhoto(photos[i]!, ownerId, spawt.id, i as 0 | 1 | 2)
          : photos[i]!;
        if (!path) throw new Error("review_photo_upload_failed");
        paths.push(path);
      }
      const structured = buildStructuredFields({ dish: shared[0]!.dish, pricePaid: draft.pricePaid ?? "",
        ...(minutes ? { serviceMinutes: String(minutes) } : {}), ambiances: draft.ambiances ?? [] },
        { structure: structuredFlag, ambiances: ambiancesFlag });
      const result = await attachReview(spawt.id, { ...ratings, review_products: reviewProducts, note_etoiles: legacyReviewRating(ratings), texte_avis: draft.text.trim() || null, tags: draft.tags, photos: paths,
        ...(structured ? { structured } : {}) });
      published.current = true;
      // Un échec de nettoyage ne transforme pas un avis reçu en échec de publication.
      try { await clearReviewDraft(ownerId, spawt.id); await removeDraftPhotos(draft.photoUris); } catch { /* Best effort. */ }
      notifyReviewChanged(spawt.place_id);
      const duel = progressionFlag && result.persisted === "remote" && await shouldOfferDuel(ownerId, spawt.id).catch(() => false);
      const after = duel ? () => router.replace({ pathname: "/duel/[spawt_id]", params: { spawt_id: spawt.id } } as never) : close;
      Alert.alert(t(result.persisted === "queued" ? "review.queued_title" : "review.published_title"),
        t(result.persisted === "queued" ? "review.queued_body" : result.persisted === "local" ? "review.demo_body" : "review.published_body"),
        [{ text: t("common.ok"), onPress: after }], { cancelable: false });
    } catch (err) {
      if (__DEV__) console.warn("[review] submit failed", err);
      setError(t("review.publish_failed"));
      Alert.alert(t("review.publish_error_title"), t("review.publish_failed"));
      busy.current = false;
    } finally { setSubmitting(false); }
  };

  if (!spawt || !hasProducts) return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.base }}>
      <View style={{ flex: 1, padding: theme.spacing.lg, justifyContent: "center", alignItems: "center", gap: theme.spacing.md }}>
        <Text style={{ ...theme.typography.preset.body, color: theme.colors.text.secondary }}>{t(spawt ? "reviewProducts.noProducts" : "review.spawt_not_found")}</Text>
        {spawt ? <MotionPressable testID="review-consume" accessibilityRole="button"
          onPress={() => router.replace({ pathname: "/degustation", params: { placeId: spawt.place_id } })}
          style={{ minHeight: 48, justifyContent: "center" }}>
          <Text style={{ ...theme.typography.preset.h3, color: theme.colors.brand.accent }}>{t("reviewProducts.chooseProducts")}</Text>
        </MotionPressable> : null}
        <MotionPressable onPress={close} style={{ minHeight: 44, justifyContent: "center" }}><Text style={{ color: theme.colors.brand.accent }}>{t("common.back")}</Text></MotionPressable>
      </View>
    </SafeAreaView>
  );

  return (
    <StructuredReview placeId={spawt.place_id} placeName={placeName} verifiedAt={spawt.is_verified ? spawt.arrived_at : null}
      draft={draft} setDraft={setDraft} ready={ready} submitting={submitting} addingPhoto={addingPhoto} error={error}
      review={review} showServiceWait={allowWait} showPrice={structuredFlag} showAmbiances={ambiancesFlag}
      onAddPhoto={productKey => void addPhoto(productKey)} onSubmit={() => void submit()}
      onClose={() => void leave(false)} onPrivate={() => void leave(true)} />
  );
}
