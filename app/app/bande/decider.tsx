// Décider ensemble (bêta 2, drapeau `beta-social`), maquette `bande-decider`.
//
// Reprend le Crew de la 63 (session de 2 h, code de 5 lettres, propositions, votes, « On tranche ») :
//   1. avec qui : ceux qui ont déjà décidé avec toi dans un Crew (jamais ton répertoire) ;
//   2. les envies en commun d'abord, puis celles de l'autre, puis les tiennes ; « Autre lieu » ouvre
//      la recherche du Crew ;
//   3. de 2 à 4 lieux cochés (sélection : fond noir, liseré or) ;
//   4. « Envoyer sur WhatsApp » relit les propositions avant de partager le code du vote dans l'app.
// Les envies des autres attendent la migration 0106 (`crew_envies`) : sans elle, seules les tiennes
// s'affichent. Un code reçu de vive voix se saisit ici (« J'ai un code »).

import { MotionPressable, MotionView } from "../../src/motion";
import { useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../src/theme/ThemeProvider";
import { Ico } from "../../src/components/primitives/Ico";
import { SpawterAvatar } from "../../src/components/SpawterAvatar";
import { CrewBlock } from "../../src/components/crew/CrewBlock";
import { CrewPlacePicker } from "../../src/components/crew/CrewPlacePicker";
import { FicheButton } from "../../src/components/place/FicheButton";
import { BandeGate, BandePage } from "../../src/components/bande/BandeGate";
import { BandeCheck, BandeH2, BandePicto, BandeTile, BandeTop, PlaceThumb, PressVeil } from "../../src/components/bande/BandeParts";
import { listCrewEnvies, listCrewMates } from "../../src/lib/bande-social-data";
import {
  CHOICES_MAX, CHOICES_MIN, canSendChoices, envieSections, formatNote, toggleChoice, type Voice,
} from "../../src/lib/bande-social";
import { useBandeNotes } from "../../src/lib/bande-note";
import { openWhatsAppWithMessage } from "../../src/lib/crew/crew-session";
import type { CrewSessionRef } from "../../src/lib/crew/crew-types";
import { normalizeCrewInviteCode } from "../../src/lib/share-links";
import { mokaSays } from "../../src/lib/moka-says";
import { track } from "../../src/lib/analytics";
import { usePlaces } from "../../src/lib/use-places";
import type { PlaceWithAdn } from "../../src/lib/data-source";
import { useCrewStore } from "../../src/store/crew-store";
import { useSpawterStore } from "../../src/store/spawter-store";
import { useFlag } from "../../src/store/feature-flags";

export default function DeciderScreen() {
  const owner = useSpawterStore((s) => s.spawter?.id);
  return <BandeGate><Decider key={owner} /></BandeGate>;
}

function Decider() {
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const crewEnabled = useFlag("mode-crew");
  const spawter = useSpawterStore((s) => s.spawter);
  const savedPlaceIds = useSpawterStore((s) => s.savedPlaceIds);
  const { places } = usePlaces();
  const byId = useMemo(() => new Map(places.map((p) => [p.id, p] as const)), [places]);
  const noteOf = useBandeNotes(places.map((p) => p.adn));
  const [mates, setMates] = useState<Voice[]>([]);
  const [withIds, setWithIds] = useState<string[]>([]);
  const [envies, setEnvies] = useState<Record<string, string[]>>({});
  const [extra, setExtra] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [picker, setPicker] = useState(false);
  const [joining, setJoining] = useState(false);
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);
  const pending = useRef<CrewSessionRef | null>(null);
  const chosenNames = useRef(new Map<string, string>());
  const active = useRef(false);
  useEffect(() => {
    active.current = crewEnabled;
    return () => { active.current = false; };
  }, [crewEnabled]);
  const [error, setError] = useState<string | null>(null);
  const me = spawter?.id ?? null;

  useEffect(() => {
    if (!me) return undefined;
    let alive = true;
    void listCrewMates(me).then((read) => { if (alive) setMates(read); });
    return () => { alive = false; };
  }, [me]);

  useEffect(() => {
    if (!withIds.length) { setEnvies({}); return undefined; }
    let alive = true;
    void listCrewEnvies(withIds).then((read) => { if (alive) setEnvies(read ?? {}); });
    return () => { alive = false; };
  }, [withIds]);

  const sections = useMemo(() => {
    const own = [...savedPlaceIds].filter((id) => byId.has(id));
    const others = Object.fromEntries(Object.entries(envies).map(([k, v]) => [k, v.filter((id) => byId.has(id))]));
    return envieSections(me ?? "toi", { ...others, [me ?? "toi"]: own }, withIds);
  }, [savedPlaceIds, envies, withIds, me, byId]);
  const extraShown = [...new Set([...extra, ...selected])].filter((id) => !sections.commun.some((c) => c.place_id === id)
    && !sections.others.some((o) => o.places.includes(id)) && !sections.mine.includes(id));
  const nameOf = (id: string) => (id === me ? t("betaSocial.decider.you") : mates.find((m) => m.spawter_id === id)?.display_name ?? t("betaSocial.fil.spawter"));

  if (!crewEnabled) {
    return <BandePage><BandeTop title={t("betaSocial.decider.title")} /><Text style={{ ...preset.body, margin: spacing.base, color: colors.text.secondary }}>{t("betaSocial.decider.unavailable")}</Text></BandePage>;
  }

  const choose = (id: string, name?: string) => {
    if (inFlight.current) return;
    const next = toggleChoice(selected, id);
    if (next.refused) { mokaSays(t("betaSocial.decider.max_moka", { max: CHOICES_MAX }), "curieux"); return; }
    pending.current = null;
    setError(null);
    if (name) chosenNames.current.set(id, name);
    setSelected(next.selected);
  };

  const send = async () => {
    if (!spawter || inFlight.current || !canSendChoices(selected)) return;
    const missing = (id: string) => setError(t("betaSocial.decider.missing", { place: chosenNames.current.get(id) ?? id }));
    const absent = selected.find(id => !byId.has(id));
    if (absent) { missing(absent); return; }
    inFlight.current = true;
    setSending(true);
    setError(null);
    const current = () => active.current && useSpawterStore.getState().spawter?.id === spawter.id;
    const ready = (ref: CrewSessionRef) => {
      const { session, self, offline } = useCrewStore.getState();
      return current() && !offline && self?.id === spawter.id && session?.id === ref.session_id
        && session.host_id === spawter.id && session.code === ref.code && session.status === "open"
        && Date.parse(session.expires_at) > Date.now();
    };
    try {
      const store = useCrewStore.getState();
      let ref = pending.current;
      // Seul le brouillon de cette sélection peut être repris. Après un échec,
      // la relecture couvre aussi l'ajout accepté dont l'accusé s'est perdu.
      if (ref && store.persistedRef?.session_id === ref.session_id && Date.parse(ref.expires_at) > Date.now()
        && (!store.session || (store.session.id === ref.session_id && store.session.status === "open"))) {
        await store.refresh();
      } else {
        ref = await store.start({ id: spawter.id, display_name: spawter.display_name, avatar_url: spawter.avatar_url });
        pending.current = ref;
      }
      if (!ref || !normalizeCrewInviteCode(ref.code)) { setError(t("crew.launch_failed")); return; }
      for (const id of selected) {
        if (!ready(ref)) { setError(t("crew.launch_failed")); return; }
        const state = useCrewStore.getState();
        if (state.proposals.some(p => p.place_id === id)) continue;
        const place = byId.get(id)!;
        const result = await state.propose({ id, name: place.name, neighborhood: place.location.neighborhood }).catch(() => "error");
        if (result !== "ok" && result !== "duplicate") { missing(id); return; }
      }
      if (!current()) return;
      await useCrewStore.getState().refresh();
      if (!ready(ref)) { setError(t("crew.launch_failed")); return; }
      const received = useCrewStore.getState().proposals.map(p => p.place_id);
      const omitted = selected.find(id => !received.includes(id));
      if (omitted) { missing(omitted); return; }
      if (received.length !== selected.length) {
        pending.current = null;
        setError(t("betaSocial.decider.incomplete"));
        return;
      }
      track({ name: "crew_code_shared", properties: { session_id: ref.session_id } });
      openWhatsAppWithMessage(t("betaSocial.decider.message", { code: ref.code }));
      router.push(`/crew/${ref.session_id}`);
    } catch {
      setError(t("crew.launch_failed"));
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  };

  const choice = (id: string, who: string[] | null, index: number) => {
    const place: PlaceWithAdn | undefined = byId.get(id);
    if (!place) return selected.includes(id) ? (
      <MotionPressable key={id} testID={`bande-remove-${id}`} accessibilityRole="button" disabled={sending}
        onPress={() => choose(id)} style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: spacing.md }}>
        <Text style={{ ...preset.body, color: colors.state.danger }}>{t("betaSocial.decider.remove", { place: chosenNames.current.get(id) ?? id })}</Text>
      </MotionPressable>
    ) : null;
    const on = selected.includes(id);
    const note = noteOf ? noteOf(place.adn) : { rating: place.adn.total_reviews > 0 ? place.adn.weighted_rating : null, count: place.adn.total_reviews, pending: false };
    const value = formatNote(note.rating);
    return (
      <MotionPressable scaleTo={0.988}
        key={id}
        testID={`bande-choice-${id}`}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: on }}
        accessibilityLabel={t("betaSocial.decider.choice_aria", { place: place.name })}
        disabled={sending}
        onPress={() => choose(id, place.name)}
        style={{ minHeight: 64, flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: colors.border.hairline }}
      >
        {({ pressed }) => <>
          <PlaceThumb uri={place.cover_photo_url} size={48} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{place.name}</Text>
            {value ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
                <Ico name="star" size={16} color={colors.text.score} filled />
                <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{value}</Text>
                <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("betaSocial.decider.reviews", { count: note.count })}</Text>
              </View>
            ) : note.pending ? null : (
              <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color: colors.text.score }}>{t("home.card_first_review_pill")}</Text>
            )}
            {who && who.length ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <View style={{ flexDirection: "row" }}>
                  {who.map((w, i) => <View key={w} style={{ marginLeft: i ? -4 : 0 }}><SpawterAvatar url={w === me ? spawter?.avatar_url : mates.find((m) => m.spawter_id === w)?.avatar_url} size={24} /></View>)}
                </View>
                <Text style={{ ...preset.small, color: colors.text.secondary }}>{who.map(nameOf).join(t("betaSocial.decider.and"))}</Text>
              </View>
            ) : null}
          </View>
          <BandeCheck on={on} />
          <PressVeil pressed={pressed} />
        </>}
      </MotionPressable>
    );
  };
  const group = (key: string, title: string, rows: (ReactElement | null)[]) => rows.some(Boolean) ? (
    <View key={key}>
      <BandeH2>{title}</BandeH2>
      <View style={{ marginHorizontal: spacing.base, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.paper, overflow: "hidden" }}>
        {rows}
      </View>
    </View>
  ) : null;

  const footer = (
    <View style={{ alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.base, paddingTop: spacing.sm, paddingBottom: spacing.lg, borderTopWidth: 1, borderTopColor: colors.border.hairline, backgroundColor: colors.surface.base }}>
      <Text testID="bande-decider-count" style={{ ...preset.small, color: colors.text.secondary }}>
        {t("betaSocial.decider.count", { count: selected.length, min: CHOICES_MIN, max: CHOICES_MAX })}
      </Text>
      {error ? <Text accessibilityRole="alert" style={{ ...preset.small, color: colors.state.danger }}>{error}</Text> : null}
      <View style={{ alignSelf: "stretch" }}>
        <FicheButton filled testID="bande-decider-send" label={t("betaSocial.decider.send")}
          icon={<Ico name="send" size={20} color={colors.text.inverse} />}
          disabled={!canSendChoices(selected) || sending || !spawter} onPress={() => void send()} />
      </View>
    </View>
  );

  const nothing = !sections.commun.length && !sections.others.length && !sections.mine.length && !extraShown.length;

  return (
    <BandePage testID="bande-decider" footer={footer}>
      <BandeTop title={t("betaSocial.decider.title")} />
      {mates.length ? (
        <View style={{ marginHorizontal: spacing.base, marginTop: spacing.base, gap: spacing.sm }}>
          <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("betaSocial.decider.with_who")}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.base }}>
            {mates.map((m) => {
              const on = withIds.includes(m.spawter_id);
              return (
                <MotionPressable key={m.spawter_id} testID={`bande-mate-${m.spawter_id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                  accessibilityLabel={t("betaSocial.decider.mate_aria", { name: m.display_name })}
                  onPress={() => setWithIds((prev) => (on ? prev.filter((x) => x !== m.spawter_id) : [...prev, m.spawter_id]))}
                  style={({ pressed }) => ({ width: 64, alignItems: "center", gap: spacing.xs, opacity: pressed ? 0.88 : 1 })}>
                  <View style={{ borderRadius: radius.full, borderWidth: 2, borderColor: on ? colors.brand.primary : "transparent", padding: 2 }}>
                    <SpawterAvatar url={m.avatar_url} size={48} />
                    {on ? <MotionView preset="pop" style={{ position: "absolute", right: -2, bottom: -2 }}><BandeCheck on /></MotionView> : null}
                  </View>
                  <Text numberOfLines={1} style={{ ...preset.small, fontFamily: "Gotham-Medium", color: colors.text.primary }}>{m.display_name}</Text>
                </MotionPressable>
              );
            })}
          </View>
        </View>
      ) : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.base, marginHorizontal: spacing.base, marginTop: spacing.md }}>
        <BandePicto icon={{ bande: "lien" }} label={t("betaSocial.decider.picto_link")} />
        <BandePicto icon={{ ico: "clock" }} label={t("betaSocial.decider.picto_time")} />
      </View>

      {group("commun", t("betaSocial.decider.commun"), sections.commun.map((c, i) => choice(c.place_id, c.who, i)))}
      {sections.others.map((o) => group(`o-${o.spawter_id}`, t("betaSocial.decider.envies_of", { name: nameOf(o.spawter_id) }), o.places.map((id, i) => choice(id, null, i))))}
      {group("mine", t("betaSocial.decider.your_envies"), sections.mine.map((id, i) => choice(id, null, i)))}
      {group("extra", t("betaSocial.decider.other_places"), extraShown.map((id, i) => choice(id, null, i)))}
      {nothing ? <Text style={{ ...preset.body, color: colors.text.secondary, marginHorizontal: spacing.base, marginTop: spacing.lg }}>{t("betaSocial.decider.no_envies")}</Text> : null}

      <View style={{ flexDirection: "row", gap: spacing.sm, marginHorizontal: spacing.base, marginTop: spacing.md }}>
        <BandeTile testID="bande-decider-other" icon={{ ico: "search" }} label={t("betaSocial.decider.other")} invite
          accessibilityLabel={t("betaSocial.decider.other_aria")} onPress={() => { if (!sending) setPicker(true); }} />
        <BandeTile testID="bande-decider-code" icon={{ ico: "users" }} label={t("betaSocial.decider.have_code")} invite
          onPress={() => { if (!sending) setJoining((v) => !v); }} />
      </View>
      {joining ? <View pointerEvents={sending ? "none" : "auto"} style={{ marginHorizontal: spacing.base }}><CrewBlock joinOnly /></View> : null}

      <CrewPlacePicker
        visible={picker}
        onClose={() => setPicker(false)}
        alreadyProposedIds={new Set(selected)}
        onSelect={(place) => {
          setPicker(false);
          setExtra((prev) => (prev.includes(place.id) ? prev : [...prev, place.id]));
          if (!selected.includes(place.id)) choose(place.id, place.name);
        }}
      />
    </BandePage>
  );
}
