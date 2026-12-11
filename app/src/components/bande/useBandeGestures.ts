// Les deux gestes de la Bande (bêta 2) : « Utile » sur un avis, « Enregistrer » sur un lieu.
//
// « Utile » n'existe qu'avec la table `review_useful` (migration 0106) : tant qu'elle manque, le geste
// se cache. La bulle du Chat ne confirme qu'après la réponse du serveur ; un échec rend l'état d'avant.
// « Enregistrer » reprend les envies de la 63 (`toggleSaved` du store, AsyncStorage puis base).

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { isUsefulAvailable, listMyUseful, setUseful } from "../../lib/bande-social-data";
import { mokaSays } from "../../lib/moka-says";
import { useSpawterStore } from "../../store/spawter-store";

export interface UsefulState {
  available: boolean;
  isOn: (reviewId: string) => boolean;
  toggle: (reviewId: string, authorName: string) => void;
}

export function useUseful(reviewIds: readonly string[]): UsefulState {
  const { t } = useTranslation();
  const [available, setAvailable] = useState(false);
  const [mine, setMine] = useState<ReadonlySet<string>>(new Set());
  const busy = useRef(new Set<string>());
  const key = [...new Set(reviewIds)].sort().join(",");

  useEffect(() => {
    let alive = true;
    void isUsefulAvailable().then((ok) => { if (alive) setAvailable(ok); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!available || !key) return undefined;
    let alive = true;
    void listMyUseful(key.split(",")).then((read) => {
      if (alive && read) setMine((prev) => new Set([...prev, ...read]));
    });
    return () => { alive = false; };
  }, [available, key]);

  const toggle = useCallback((reviewId: string, authorName: string) => {
    if (busy.current.has(reviewId)) return;
    busy.current.add(reviewId);
    const wanted = !mine.has(reviewId);
    const apply = (on: boolean) => setMine((prev) => {
      const next = new Set(prev);
      if (on) next.add(reviewId); else next.delete(reviewId);
      return next;
    });
    apply(wanted);
    void setUseful(reviewId, wanted).then((confirmed) => {
      busy.current.delete(reviewId);
      if (confirmed === null) {
        apply(!wanted);
        mokaSays(t("betaSocial.useful_failed"), "erreur");
        return;
      }
      apply(confirmed);
      if (confirmed) mokaSays(t("betaSocial.useful_thanks", { name: authorName }), "merci");
    });
  }, [mine, t]);

  return { available, isOn: (id) => mine.has(id), toggle };
}

export function useSaveGesture() {
  const { t } = useTranslation();
  const savedPlaceIds = useSpawterStore((s) => s.savedPlaceIds);
  const toggleSaved = useSpawterStore((s) => s.toggleSaved);
  const save = useCallback((placeId: string) => {
    void toggleSaved(placeId).then((added) => {
      if (added) mokaSays(t("betaSocial.saved_moka"), "recommande");
    }).catch(() => mokaSays(t("betaSocial.saved_failed"), "erreur"));
  }, [toggleSaved, t]);
  return { isSaved: (placeId: string) => savedPlaceIds.has(placeId), save };
}
