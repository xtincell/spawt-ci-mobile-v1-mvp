BEGIN;
-- Fiche fraîche (bêta 1, drapeau beta-fiche-fraiche) : des horaires datés et sourcés, et le
-- signalement en un geste (« C'est fermé », « Horaires changés », « Prix changés »).
--
-- Une table dédiée plutôt que place_contributions : la 63 en production lit place_contribution_rules
-- et exige exactement deux règles (contributionRewards) ; une troisième sorte la casserait. Un
-- signalement n'a pas non plus de preuve à joindre ni de valeur proposée : l'équipe vérifie, puis
-- corrige la fiche elle-même.

-- 1. Les horaires datés : quand ils ont été vus, et par qui. Les deux vont ensemble.
ALTER TABLE public.places
  ADD COLUMN hours_confirmed_at timestamptz,
  ADD COLUMN hours_source text,
  ADD CONSTRAINT places_hours_source_check CHECK (hours_source IS NULL OR hours_source IN ('equipe','lieu','signalement')),
  ADD CONSTRAINT places_hours_dated_check CHECK ((hours_confirmed_at IS NULL) = (hours_source IS NULL));
COMMENT ON COLUMN public.places.hours_confirmed_at IS 'Date à laquelle les horaires publiés ont été vus (fiche : « Horaires vus il y a 3 jours »).';
COMMENT ON COLUMN public.places.hours_source IS 'Qui les a vus : equipe, lieu (donnés par le lieu) ou signalement (Spawter, vérifié par l''équipe).';

-- 2. Les signalements : une ligne par geste, privée à son auteur et à l'équipe.
CREATE TABLE public.place_freshness_reports (
  id uuid PRIMARY KEY,
  place_id uuid NOT NULL REFERENCES public.places(id) ON DELETE CASCADE,
  spawter_id uuid NOT NULL REFERENCES public.spawters(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('ferme','horaires','prix')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','rejected')),
  reviewed_by uuid REFERENCES public.spawt_staff(id),
  reviewed_at timestamptz,
  review_note text NOT NULL DEFAULT '' CHECK (char_length(review_note) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT place_freshness_reports_review_check CHECK ((status = 'pending') = (reviewed_at IS NULL))
);
CREATE INDEX place_freshness_reports_queue ON public.place_freshness_reports(status, created_at DESC);
CREATE INDEX place_freshness_reports_owner ON public.place_freshness_reports(spawter_id, created_at DESC);
CREATE INDEX place_freshness_reports_place ON public.place_freshness_reports(place_id, created_at DESC);
-- Le même signalement ne s'empile pas : un seul en attente par personne, lieu et sorte.
CREATE UNIQUE INDEX place_freshness_reports_once ON public.place_freshness_reports(spawter_id, place_id, kind) WHERE status = 'pending';
ALTER TABLE public.place_freshness_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.place_freshness_reports FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.place_freshness_reports TO authenticated;
CREATE POLICY freshness_reports_read ON public.place_freshness_reports FOR SELECT TO authenticated
  USING (spawter_id = auth.uid() OR public.is_active_staff());

-- 3. Signaler : seul chemin d'écriture pour un Spawter. Idempotent par identifiant client.
CREATE FUNCTION public.report_place_freshness(p_id uuid, p_place_id uuid, p_kind text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE owner_id uuid := auth.uid(); existing public.place_freshness_reports;
BEGIN
  IF owner_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.spawters WHERE id = owner_id AND NOT is_banned) THEN
    RAISE EXCEPTION 'account_required' USING ERRCODE = '42501'; END IF;
  IF p_id IS NULL OR p_place_id IS NULL OR p_kind IS NULL OR p_kind NOT IN ('ferme','horaires','prix') THEN
    RAISE EXCEPTION 'invalid_report' USING ERRCODE = '22023'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(owner_id::text, 103));
  SELECT * INTO existing FROM public.place_freshness_reports WHERE id = p_id;
  IF FOUND THEN
    IF existing.spawter_id = owner_id AND existing.place_id = p_place_id AND existing.kind = p_kind THEN RETURN existing.id; END IF;
    RAISE EXCEPTION 'report_conflict' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.places WHERE id = p_place_id AND is_published) THEN
    RAISE EXCEPTION 'published_place_required' USING ERRCODE = '22023'; END IF;
  SELECT * INTO existing FROM public.place_freshness_reports
   WHERE spawter_id = owner_id AND place_id = p_place_id AND kind = p_kind AND status = 'pending';
  IF FOUND THEN RETURN existing.id; END IF;
  IF (SELECT count(*) FROM public.place_freshness_reports WHERE spawter_id = owner_id AND status = 'pending') >= 10
   OR (SELECT count(*) FROM public.place_freshness_reports WHERE spawter_id = owner_id AND created_at > now() - interval '1 day') >= 30 THEN
    RAISE EXCEPTION 'report_rate_limit' USING ERRCODE = 'P0001'; END IF;
  INSERT INTO public.place_freshness_reports (id, place_id, spawter_id, kind) VALUES (p_id, p_place_id, owner_id, p_kind);
  RETURN p_id;
END $$;
REVOKE ALL ON FUNCTION public.report_place_freshness(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_place_freshness(uuid, uuid, text) TO authenticated;

-- 4. Traiter (équipe) : confirmer ou écarter. Confirmer un signalement d'horaires veut dire que
-- l'équipe a revu les horaires de la fiche : ils sont datés du jour, source « signalement ».
-- Le lieu fermé et le prix changé restent des corrections faites par l'équipe dans la fiche.
CREATE FUNCTION public.review_place_freshness_report(p_id uuid, p_decision text, p_note text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE r public.place_freshness_reports;
BEGIN
  IF NOT public.is_active_staff() THEN RAISE EXCEPTION 'staff_required' USING ERRCODE = '42501'; END IF;
  IF p_decision IS NULL OR p_decision NOT IN ('confirmed','rejected') OR p_note IS NULL OR char_length(p_note) > 1000
   OR (p_decision = 'rejected' AND char_length(btrim(p_note)) < 5) THEN
    RAISE EXCEPTION 'invalid_decision' USING ERRCODE = '22023'; END IF;
  SELECT * INTO r FROM public.place_freshness_reports WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'report_missing' USING ERRCODE = '22023'; END IF;
  IF r.status <> 'pending' THEN
    IF r.status <> p_decision THEN RAISE EXCEPTION 'report_already_reviewed' USING ERRCODE = '22023'; END IF;
    RETURN jsonb_build_object('id', r.id, 'status', r.status);
  END IF;
  UPDATE public.place_freshness_reports
     SET status = p_decision, reviewed_by = auth.uid(), reviewed_at = now(), review_note = btrim(p_note)
   WHERE id = r.id;
  IF p_decision = 'confirmed' AND r.kind = 'horaires' THEN
    UPDATE public.places SET hours_confirmed_at = now(), hours_source = 'signalement' WHERE id = r.place_id;
  END IF;
  RETURN jsonb_build_object('id', r.id, 'status', p_decision);
END $$;
REVOKE ALL ON FUNCTION public.review_place_freshness_report(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_place_freshness_report(uuid, text, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
