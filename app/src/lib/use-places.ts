import { useContentRevision } from "./content-sync";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { listPlaces, type PlaceWithAdn } from "./data-source";
import { rememberPlaces } from "./place-preview";

import { useMenuBudgets, withMenuBudget } from "./use-menu-budgets";

/** A failed refresh keeps the last readable inventory; it never invents an empty one. */
export function usePlaces(enabled = true) {
  const contentRevision = useContentRevision();
  const [places, setPlaces] = useState<PlaceWithAdn[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);

  const reload = useCallback(async () => {
    const current = ++request.current;
    setLoading(true);
    setFailed(false);
    try {
      const data = await listPlaces();
      rememberPlaces(data);
      if (request.current === current) setPlaces(data);
    } catch {
      if (request.current === current) setFailed(true);
    } finally {
      if (request.current === current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enabled) void reload();
    else setLoading(false);
    return () => { request.current += 1; };
  }, [enabled, reload, contentRevision]);

  const budgets = useMenuBudgets(enabled && places.length > 0);
  const pricedPlaces = useMemo(() => places.map(place => withMenuBudget(place, budgets)), [places, budgets]);
  return { places: pricedPlaces, loading, failed, reload };
}
