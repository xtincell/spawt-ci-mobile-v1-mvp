BEGIN;
-- Progression (bêta 2, drapeau beta-progression) : le duel du Palais et le top personnel.
--
-- Après un avis, « Tu préfères lequel ? » oppose le lieu qu'on vient de noter à un lieu du même
-- genre déjà spawté. Chaque duel joué est gardé ici ; le top qui en sort aussi. Les deux sont
-- privés : chacun ne voit, n'écrit et n'efface que les siens. Ils ne touchent jamais la note de
-- la Bande ni aucun compteur public.
--
-- Additive : l'app de la 63 ne lit rien de tout cela, et la bêta garde ses duels sur le téléphone
-- tant que cette migration n'est pas appliquée (palais-duels-store.ts).

-- 1. Les duels joués. Un duel ne se modifie pas : il se rejoue au prochain avis.
CREATE TABLE public.palais_duels (
  id uuid PRIMARY KEY,
  spawter_id uuid NOT NULL REFERENCES public.spawters(id) ON DELETE CASCADE,
  spawt_id uuid REFERENCES public.spawt_checkin(id) ON DELETE SET NULL,
  place_a uuid NOT NULL REFERENCES public.places(id) ON DELETE CASCADE,
  place_b uuid NOT NULL REFERENCES public.places(id) ON DELETE CASCADE,
  -- NULL : « Trop dur à dire ». « Passer » n'est pas gardé.
  winner uuid,
  category text NOT NULL CHECK (category IN ('lourd','ca_va','bof')),
  genre text NOT NULL CHECK (genre IN ('ivoirienne','ouest_africaine','francaise','italienne','asiatique','libanaise','fusion','burger_pizza','patisserie','cafe')),
  verified boolean NOT NULL DEFAULT false,
  -- Le poids du signal vers le Palais : 0,01, moitié sans visite vérifiée.
  weight numeric(6,4) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT palais_duels_two_places CHECK (place_a <> place_b),
  CONSTRAINT palais_duels_winner CHECK (winner IS NULL OR winner = place_a OR winner = place_b),
  CONSTRAINT palais_duels_weight CHECK ((verified AND weight = 0.01) OR (NOT verified AND weight = 0.005))
);
CREATE INDEX palais_duels_owner ON public.palais_duels(spawter_id, created_at DESC);
COMMENT ON TABLE public.palais_duels IS 'Duels du Palais (bêta 2) : « Tu préfères lequel ? » après un avis. Privés à leur auteur.';

-- 2. Le top personnel : l'ordre des lieux, catégorie d'abord, puis l'ordre des duels.
CREATE TABLE public.spawter_place_rank (
  spawter_id uuid NOT NULL REFERENCES public.spawters(id) ON DELETE CASCADE,
  place_id uuid NOT NULL REFERENCES public.places(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('lourd','ca_va','bof')),
  position integer NOT NULL CHECK (position >= 1),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (spawter_id, place_id)
);
CREATE INDEX spawter_place_rank_order ON public.spawter_place_rank(spawter_id, position);
COMMENT ON TABLE public.spawter_place_rank IS 'Top personnel (bêta 2), rangé par les duels, jamais par une note. Privé à son auteur.';

-- 3. Rien d'inventé : un duel ou une ligne du top ne porte que des lieux que le Spawter a spawtés,
-- et « vérifié » n'est vrai que si les deux visites le sont. Quarante duels par jour au plus.
CREATE FUNCTION public.progression_place_spawted(p_spawter uuid, p_place uuid, p_verified boolean)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM public.spawt_checkin s
   WHERE s.spawter_id = p_spawter AND s.place_id = p_place AND NOT s.is_cancelled AND NOT s.is_seed
     AND s.deleted_at IS NULL AND (NOT p_verified OR s.is_verified))
$$;
REVOKE ALL ON FUNCTION public.progression_place_spawted(uuid, uuid, boolean) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.assert_palais_duel_places() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_TABLE_NAME = 'palais_duels' THEN
    IF NOT (public.progression_place_spawted(NEW.spawter_id, NEW.place_a, false) AND public.progression_place_spawted(NEW.spawter_id, NEW.place_b, false)) THEN
      RAISE EXCEPTION 'duel_place_not_spawted' USING ERRCODE = '23514';
    END IF;
    IF NEW.verified AND NOT (public.progression_place_spawted(NEW.spawter_id, NEW.place_a, true) AND public.progression_place_spawted(NEW.spawter_id, NEW.place_b, true)) THEN
      RAISE EXCEPTION 'duel_not_verified' USING ERRCODE = '23514';
    END IF;
    IF (SELECT count(*) FROM public.palais_duels WHERE spawter_id = NEW.spawter_id AND id <> NEW.id AND created_at > now() - interval '1 day') >= 40 THEN
      RAISE EXCEPTION 'duel_rate_limit' USING ERRCODE = 'P0001';
    END IF;
  ELSIF NOT public.progression_place_spawted(NEW.spawter_id, NEW.place_id, false) THEN
    RAISE EXCEPTION 'rank_place_not_spawted' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.assert_palais_duel_places() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER palais_duels_places BEFORE INSERT ON public.palais_duels
  FOR EACH ROW EXECUTE FUNCTION public.assert_palais_duel_places();
CREATE TRIGGER spawter_place_rank_places BEFORE INSERT OR UPDATE OF place_id, spawter_id ON public.spawter_place_rank
  FOR EACH ROW EXECUTE FUNCTION public.assert_palais_duel_places();

-- 4. Chacun ne voit que les siens. Les duels s'ajoutent et s'effacent, ils ne se réécrivent pas.
ALTER TABLE public.palais_duels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spawter_place_rank ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.palais_duels, public.spawter_place_rank FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.palais_duels TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.spawter_place_rank TO authenticated;
CREATE POLICY palais_duels_own_read ON public.palais_duels FOR SELECT TO authenticated USING (spawter_id = auth.uid());
CREATE POLICY palais_duels_own_insert ON public.palais_duels FOR INSERT TO authenticated WITH CHECK (spawter_id = auth.uid());
CREATE POLICY palais_duels_own_delete ON public.palais_duels FOR DELETE TO authenticated USING (spawter_id = auth.uid());
CREATE POLICY spawter_place_rank_own_read ON public.spawter_place_rank FOR SELECT TO authenticated USING (spawter_id = auth.uid());
CREATE POLICY spawter_place_rank_own_insert ON public.spawter_place_rank FOR INSERT TO authenticated WITH CHECK (spawter_id = auth.uid());
CREATE POLICY spawter_place_rank_own_update ON public.spawter_place_rank FOR UPDATE TO authenticated
  USING (spawter_id = auth.uid()) WITH CHECK (spawter_id = auth.uid());
CREATE POLICY spawter_place_rank_own_delete ON public.spawter_place_rank FOR DELETE TO authenticated USING (spawter_id = auth.uid());

NOTIFY pgrst, 'reload schema';
COMMIT;
