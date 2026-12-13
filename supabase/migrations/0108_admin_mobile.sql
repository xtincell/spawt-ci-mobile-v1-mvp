-- 0108 — SPAWT Admin (app mobile de l'équipe).
--
-- Ce que la migration ajoute, sans changer un seul écran de l'app SPAWT :
--   1. Les jetons de notification de l'équipe (staff_push_tokens), à part de ceux des Spawters,
--      réclamés par claim_staff_push_token() ; les réglages par type (staff_notification_prefs) ;
--      le journal des envois (staff_notifications).
--   2. notify_staff() : envoie une notification Expo aux téléphones de l'équipe, depuis la base
--      (pg_net), au moment où la ligne arrive. Une erreur d'envoi ne bloque JAMAIS l'écriture
--      du Spawter qui l'a déclenchée.
--   3. Dix déclencheurs, seulement pour ce qui demande une action de l'équipe.
--   4. Les revendications de fiche (place_claims) et leur décision (review_place_claim).
--   5. Le logo d'un lieu (places.logo_url), que l'app lit déjà sans que la colonne existe.
--   6. L'écriture de l'équipe dans le seau public place-covers (photos de couverture, logos).
--   7. Le renfort de connexion : une session ouverte par un code (SMS ou lien) n'a jamais les
--      droits d'équipe. En production, la connexion par numéro accepte le code 123456 pour
--      n'importe quel numéro ; les comptes d'équipe n'ont pas de numéro, ceci reste vrai même
--      si un numéro leur était ajouté un jour.
--   8. staff_notify_test() : une notification d'essai vers ses propres téléphones.
--
-- Pièges du dépôt respectés : on ne retire JAMAIS EXECUTE de is_active_staff/is_admin_staff à
-- authenticated (prédicats de policies, cf. 0058/0061) ; CREATE OR REPLACE garde leurs droits.

-- ── 7. Renfort de connexion ─────────────────────────────────────────────────
-- Méthodes vues en production (auth.mfa_amr_claims, 13/12/2026) : « otp » (connexion par numéro,
-- 402 sessions) et « password » (24, l'équipe). La réinitialisation du mot de passe (« recovery »)
-- reste permise : la page web de l'équipe en a besoin.
CREATE OR REPLACE FUNCTION public.session_par_code()
RETURNS boolean LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT coalesce(
    (SELECT bool_or(m->>'method' IN ('otp', 'sms', 'magiclink'))
       FROM jsonb_array_elements(
         CASE WHEN jsonb_typeof(nullif(current_setting('request.jwt.claims', true), '')::jsonb -> 'amr') = 'array'
              THEN nullif(current_setting('request.jwt.claims', true), '')::jsonb -> 'amr' ELSE '[]'::jsonb END) m),
    false)
$$;
COMMENT ON FUNCTION public.session_par_code() IS 'Vrai si la session a été ouverte par un code (SMS ou lien) : jamais de droits d''équipe dans ce cas (0108).';
GRANT EXECUTE ON FUNCTION public.session_par_code() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_active_staff(uid uuid DEFAULT auth.uid())
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT NOT public.session_par_code() AND EXISTS (
    SELECT 1 FROM public.spawt_staff WHERE id = uid AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin_staff(uid uuid DEFAULT auth.uid())
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT NOT public.session_par_code() AND EXISTS (
    SELECT 1 FROM public.spawt_staff WHERE id = uid AND role = 'admin' AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.current_staff()
RETURNS TABLE(id uuid, display_name text, role text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT s.id, s.display_name, s.role
    FROM public.spawt_staff s
   WHERE s.id = auth.uid() AND s.is_active AND NOT public.session_par_code();
$$;

-- ── 1. Jetons, réglages, journal ────────────────────────────────────────────
CREATE TABLE public.staff_push_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES public.spawt_staff(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE CHECK (token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{8,}\]$'),
  platform text NOT NULL CHECK (platform IN ('android', 'ios')),
  device_label text CHECK (device_label IS NULL OR char_length(device_label) <= 80),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX staff_push_tokens_staff ON public.staff_push_tokens (staff_id);
ALTER TABLE public.staff_push_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.staff_push_tokens FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.staff_push_tokens TO authenticated;
CREATE POLICY staff_push_tokens_own_read ON public.staff_push_tokens FOR SELECT TO authenticated
  USING (staff_id = auth.uid() AND public.is_active_staff());
CREATE POLICY staff_push_tokens_own_delete ON public.staff_push_tokens FOR DELETE TO authenticated
  USING (staff_id = auth.uid());

-- Un téléphone qui change de main (déconnexion d'Alexandre, connexion de Stéphanie) bascule au
-- membre connecté : l'écriture passe par cette fonction, comme claim_push_token pour les Spawters.
CREATE OR REPLACE FUNCTION public.claim_staff_push_token(p_token text, p_platform text, p_label text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.is_active_staff() THEN RAISE EXCEPTION 'staff_required' USING ERRCODE = '42501'; END IF;
  INSERT INTO public.staff_push_tokens (staff_id, token, platform, device_label)
  VALUES (auth.uid(), btrim(p_token), p_platform, left(p_label, 80))
  ON CONFLICT (token) DO UPDATE SET staff_id = auth.uid(), platform = EXCLUDED.platform,
    device_label = EXCLUDED.device_label, updated_at = now();
END $$;
REVOKE ALL ON FUNCTION public.claim_staff_push_token(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_staff_push_token(text, text, text) TO authenticated;

CREATE TABLE public.staff_notification_prefs (
  staff_id uuid PRIMARY KEY REFERENCES public.spawt_staff(id) ON DELETE CASCADE,
  muted text[] NOT NULL DEFAULT '{}' CHECK (muted <@ ARRAY['avis_signale','avis_photo','bug','retour','changement','proposition','lieu_propose','suppression','paiement','revendication']::text[]),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.staff_notification_prefs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.staff_notification_prefs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.staff_notification_prefs TO authenticated;
CREATE POLICY staff_prefs_own_read ON public.staff_notification_prefs FOR SELECT TO authenticated
  USING (staff_id = auth.uid() AND public.is_active_staff());
CREATE POLICY staff_prefs_own_insert ON public.staff_notification_prefs FOR INSERT TO authenticated
  WITH CHECK (staff_id = auth.uid() AND public.is_active_staff());
CREATE POLICY staff_prefs_own_update ON public.staff_notification_prefs FOR UPDATE TO authenticated
  USING (staff_id = auth.uid() AND public.is_active_staff()) WITH CHECK (staff_id = auth.uid());

CREATE TABLE public.staff_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  lien text NOT NULL DEFAULT '/',
  entity_id uuid,
  tokens integer NOT NULL DEFAULT 0,
  request_ids bigint[] NOT NULL DEFAULT '{}',
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX staff_notifications_recent ON public.staff_notifications (created_at DESC);
ALTER TABLE public.staff_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.staff_notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.staff_notifications TO authenticated;
CREATE POLICY staff_notifications_read ON public.staff_notifications FOR SELECT TO authenticated
  USING (public.is_active_staff());

-- ── 2. Envoi ────────────────────────────────────────────────────────────────
-- Expo accepte 100 messages par requête ; l'équipe en a quelques-uns. Les réponses d'Expo restent
-- dans net._http_response (pg_net), pour vérifier ce qui a été accepté.
CREATE OR REPLACE FUNCTION public.notify_staff(
  p_kind text, p_title text, p_body text, p_lien text, p_entity uuid DEFAULT NULL,
  p_admin_only boolean DEFAULT false, p_only_staff uuid DEFAULT NULL)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_tokens text[];
  v_msgs jsonb;
  v_ids bigint[] := '{}';
  v_i integer := 1;
  v_n integer;
BEGIN
  SELECT coalesce(array_agg(t.token ORDER BY t.updated_at DESC), '{}') INTO v_tokens
    FROM public.staff_push_tokens t
    JOIN public.spawt_staff s ON s.id = t.staff_id AND s.is_active
    LEFT JOIN public.staff_notification_prefs p ON p.staff_id = s.id
   WHERE (NOT p_admin_only OR s.role = 'admin')
     AND (p_only_staff IS NULL OR s.id = p_only_staff)
     AND NOT (p_kind = ANY (coalesce(p.muted, '{}')));
  v_n := coalesce(array_length(v_tokens, 1), 0);
  WHILE v_i <= v_n LOOP
    SELECT jsonb_agg(jsonb_build_object(
             'to', tok, 'title', left(p_title, 120), 'body', left(coalesce(p_body, ''), 240),
             'data', jsonb_build_object('lien', p_lien, 'kind', p_kind, 'id', p_entity),
             'sound', 'default', 'channelId', 'equipe', 'priority', 'high'))
      INTO v_msgs
      FROM unnest(v_tokens[v_i : v_i + 99]) tok;
    v_ids := v_ids || net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := v_msgs,
      headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb,
      timeout_milliseconds := 8000);
    v_i := v_i + 100;
  END LOOP;
  INSERT INTO public.staff_notifications (kind, title, body, lien, entity_id, tokens, request_ids)
  VALUES (p_kind, left(p_title, 120), left(coalesce(p_body, ''), 240), p_lien, p_entity, v_n, v_ids);
  RETURN v_n;
EXCEPTION WHEN OTHERS THEN
  -- Jamais d'échec pour l'écriture qui a déclenché l'envoi : on note l'erreur et on continue.
  BEGIN
    INSERT INTO public.staff_notifications (kind, title, body, lien, entity_id, tokens, error)
    VALUES (p_kind, left(coalesce(p_title, ''), 120), '', coalesce(p_lien, '/'), p_entity, 0, left(SQLERRM, 500));
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
  RETURN 0;
END $$;
REVOKE ALL ON FUNCTION public.notify_staff(text, text, text, text, uuid, boolean, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.staff_notify_test()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.is_active_staff() THEN RAISE EXCEPTION 'staff_required' USING ERRCODE = '42501'; END IF;
  RETURN public.notify_staff('essai', 'Essai SPAWT Admin', 'Si tu lis ceci, les notifications de l''équipe marchent.', '/notifications', NULL, false, auth.uid());
END $$;
REVOKE ALL ON FUNCTION public.staff_notify_test() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.staff_notify_test() TO authenticated;

-- ── 4. Revendications de fiche ──────────────────────────────────────────────
CREATE TABLE public.place_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  place_id uuid NOT NULL REFERENCES public.places(id) ON DELETE CASCADE,
  claimant_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  contact_name text NOT NULL CHECK (char_length(btrim(contact_name)) BETWEEN 2 AND 80),
  contact_phone text CHECK (contact_phone IS NULL OR char_length(contact_phone) <= 30),
  role text CHECK (role IS NULL OR char_length(role) <= 60),
  message text CHECK (message IS NULL OR char_length(message) <= 1000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by uuid REFERENCES public.spawt_staff(id),
  reviewed_at timestamptz,
  review_note text NOT NULL DEFAULT '' CHECK (char_length(review_note) <= 1000),
  b2b_account_id uuid REFERENCES public.b2b_accounts(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((status = 'pending') = (reviewed_at IS NULL))
);
CREATE UNIQUE INDEX place_claims_once ON public.place_claims (claimant_id, place_id) WHERE status = 'pending';
CREATE INDEX place_claims_queue ON public.place_claims (status, created_at DESC);
ALTER TABLE public.place_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.place_claims FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.place_claims TO authenticated;
CREATE POLICY place_claims_insert_own ON public.place_claims FOR INSERT TO authenticated
  WITH CHECK (claimant_id = auth.uid() AND status = 'pending' AND reviewed_by IS NULL AND b2b_account_id IS NULL);
CREATE POLICY place_claims_read ON public.place_claims FOR SELECT TO authenticated
  USING (claimant_id = auth.uid() OR public.is_active_staff());

-- Accepter relie le demandeur au lieu par un compte Pro (b2b_accounts) : réservé aux admins,
-- comme toute écriture dans b2b_accounts. Refuser : tout membre actif, avec un motif.
CREATE OR REPLACE FUNCTION public.review_place_claim(p_id uuid, p_decision text, p_note text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE c public.place_claims; v_b2b uuid;
BEGIN
  IF NOT public.is_active_staff() THEN RAISE EXCEPTION 'staff_required' USING ERRCODE = '42501'; END IF;
  IF p_decision IS NULL OR p_decision NOT IN ('approved', 'rejected') OR p_note IS NULL OR char_length(p_note) > 1000
     OR (p_decision = 'rejected' AND char_length(btrim(p_note)) < 5) THEN
    RAISE EXCEPTION 'invalid_decision' USING ERRCODE = '22023';
  END IF;
  IF p_decision = 'approved' AND NOT public.is_admin_staff() THEN RAISE EXCEPTION 'admin_required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO c FROM public.place_claims WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'claim_missing' USING ERRCODE = '22023'; END IF;
  IF c.status <> 'pending' THEN
    IF c.status <> p_decision THEN RAISE EXCEPTION 'claim_already_reviewed' USING ERRCODE = '22023'; END IF;
    RETURN jsonb_build_object('id', c.id, 'status', c.status);
  END IF;
  IF p_decision = 'approved' THEN
    IF EXISTS (SELECT 1 FROM public.b2b_accounts WHERE auth_user_id = c.claimant_id) THEN
      RAISE EXCEPTION 'claimant_already_linked' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.b2b_accounts (auth_user_id, place_id, role, contact_name, contact_phone)
    VALUES (c.claimant_id, c.place_id, 'pro', c.contact_name, c.contact_phone) RETURNING id INTO v_b2b;
    INSERT INTO public.admin_audit_log (spawt_staff_id, action, entity_type, entity_id, payload_after, reason)
    VALUES (auth.uid(), 'b2b_link', 'b2b_account', v_b2b, jsonb_build_object('place_id', c.place_id, 'claim_id', c.id), btrim(p_note));
  END IF;
  UPDATE public.place_claims
     SET status = p_decision, reviewed_by = auth.uid(), reviewed_at = now(), review_note = btrim(p_note), b2b_account_id = v_b2b
   WHERE id = c.id;
  RETURN jsonb_build_object('id', c.id, 'status', p_decision, 'b2b_account_id', v_b2b);
END $$;
REVOKE ALL ON FUNCTION public.review_place_claim(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_place_claim(uuid, text, text) TO authenticated;

-- ── 5. Logo d'un lieu ───────────────────────────────────────────────────────
ALTER TABLE public.places ADD COLUMN IF NOT EXISTS logo_url text
  CHECK (logo_url IS NULL OR (logo_url ~ '^https://' AND char_length(logo_url) <= 1000));
COMMENT ON COLUMN public.places.logo_url IS 'Logo du lieu (macaron de l''app). Posé par l''équipe depuis SPAWT Admin (0108).';

-- ── 6. Photos de couverture et logos posés par l'équipe ─────────────────────
-- Chemin imposé : <id du lieu>/<fichier>. Le seau reste public en lecture, comme aujourd'hui.
CREATE POLICY place_covers_staff_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'place-covers' AND public.is_active_staff()
    AND (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$');
CREATE POLICY place_covers_staff_update ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'place-covers' AND public.is_active_staff())
  WITH CHECK (bucket_id = 'place-covers' AND public.is_active_staff());
CREATE POLICY place_covers_staff_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'place-covers' AND public.is_active_staff());

-- ── 3. Déclencheurs : seulement ce qui demande une action de l'équipe ───────
CREATE OR REPLACE FUNCTION public.notify_staff_on_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_lieu text; v_txt text;
BEGIN
  BEGIN
    IF TG_TABLE_NAME = 'review_reports' THEN
      SELECT p.name INTO v_lieu FROM public.spawt_checkin c JOIN public.places p ON p.id = c.place_id WHERE c.id = NEW.spawt_checkin_id;
      PERFORM public.notify_staff('avis_signale', 'Avis signalé' || coalesce(' · ' || v_lieu, ''),
        'Motif : ' || CASE NEW.reason_code WHEN 'fake_review' THEN 'avis suspect' WHEN 'hater' THEN 'méchanceté gratuite'
                                           WHEN 'gatekeeping' THEN 'fausses infos' ELSE 'autre' END,
        '/signalements', NEW.id);
    ELSIF TG_TABLE_NAME = 'spawt_checkin' THEN
      IF NEW.is_seed IS NOT TRUE AND NEW.deleted_at IS NULL AND NEW.note_etoiles IS NOT NULL
         AND coalesce(cardinality(NEW.photos), 0) > 0
         AND (TG_OP = 'INSERT' OR OLD.note_etoiles IS NULL OR coalesce(cardinality(OLD.photos), 0) = 0) THEN
        SELECT name INTO v_lieu FROM public.places WHERE id = NEW.place_id;
        PERFORM public.notify_staff('avis_photo', 'Avis avec photo' || coalesce(' · ' || v_lieu, ''),
          NEW.note_etoiles || ' étoile' || CASE WHEN NEW.note_etoiles > 1 THEN 's' ELSE '' END || ', à relire', '/avis', NEW.id);
      END IF;
    ELSIF TG_TABLE_NAME = 'app_feedback' THEN
      v_txt := left(regexp_replace(NEW.message, '\s+', ' ', 'g'), 80);
      IF NEW.kind = 'bug' THEN
        PERFORM public.notify_staff('bug', 'Bug signalé', '« ' || v_txt || ' »', '/retours', NEW.id);
      ELSE
        PERFORM public.notify_staff('retour', CASE NEW.kind WHEN 'idea' THEN 'Idée reçue' ELSE 'Avis sur l''app' END, '« ' || v_txt || ' »', '/retours', NEW.id);
      END IF;
    ELSIF TG_TABLE_NAME = 'place_freshness_reports' THEN
      SELECT name INTO v_lieu FROM public.places WHERE id = NEW.place_id;
      PERFORM public.notify_staff('changement', 'Quelque chose a changé ?',
        coalesce(v_lieu, 'Un lieu') || ' : ' || CASE NEW.kind WHEN 'ferme' THEN 'fermé ?' WHEN 'horaires' THEN 'horaires' ELSE 'prix' END,
        '/changements', NEW.id);
    ELSIF TG_TABLE_NAME = 'place_contributions' THEN
      SELECT name INTO v_lieu FROM public.places WHERE id = NEW.place_id;
      PERFORM public.notify_staff('proposition', 'Proposition sur une fiche',
        coalesce(v_lieu, 'Un lieu') || ' : ' || CASE NEW.kind WHEN 'menu' THEN 'menu en photo' WHEN 'location' THEN 'position' ELSE NEW.kind END,
        '/propositions', NEW.id);
    ELSIF TG_TABLE_NAME = 'place_suggestions' THEN
      PERFORM public.notify_staff('lieu_propose', 'Nouveau lieu proposé', left(NEW.name, 80) || coalesce(', ' || NEW.neighborhood, ''), '/lieux-proposes', NEW.id);
    ELSIF TG_TABLE_NAME = 'spawters' THEN
      IF OLD.deletion_requested_at IS NULL AND NEW.deletion_requested_at IS NOT NULL THEN
        PERFORM public.notify_staff('suppression', 'Demande de suppression de compte', 'Un Spawter demande la suppression de son compte.', '/spawters', NEW.id, true);
      END IF;
    ELSIF TG_TABLE_NAME = 'payment_requests' THEN
      PERFORM public.notify_staff('paiement', 'Paiement Gold à valider', NEW.amount_declare || ' F · ' || NEW.plan, '/paiements', NEW.id, true);
    ELSIF TG_TABLE_NAME = 'place_claims' THEN
      SELECT name INTO v_lieu FROM public.places WHERE id = NEW.place_id;
      PERFORM public.notify_staff('revendication', 'Revendication de fiche', coalesce(v_lieu, 'Un lieu') || ' : un restaurateur demande sa fiche', '/revendications', NEW.id);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    NULL; -- l'écriture du Spawter passe toujours
  END;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.notify_staff_on_event() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER notify_staff_review_report AFTER INSERT ON public.review_reports
  FOR EACH ROW EXECUTE FUNCTION public.notify_staff_on_event();
CREATE TRIGGER notify_staff_review_photo AFTER INSERT OR UPDATE OF note_etoiles, photos ON public.spawt_checkin
  FOR EACH ROW EXECUTE FUNCTION public.notify_staff_on_event();
CREATE TRIGGER notify_staff_feedback AFTER INSERT ON public.app_feedback
  FOR EACH ROW EXECUTE FUNCTION public.notify_staff_on_event();
CREATE TRIGGER notify_staff_freshness AFTER INSERT ON public.place_freshness_reports
  FOR EACH ROW EXECUTE FUNCTION public.notify_staff_on_event();
CREATE TRIGGER notify_staff_contribution AFTER INSERT ON public.place_contributions
  FOR EACH ROW EXECUTE FUNCTION public.notify_staff_on_event();
CREATE TRIGGER notify_staff_suggestion AFTER INSERT ON public.place_suggestions
  FOR EACH ROW EXECUTE FUNCTION public.notify_staff_on_event();
CREATE TRIGGER notify_staff_deletion AFTER UPDATE OF deletion_requested_at ON public.spawters
  FOR EACH ROW EXECUTE FUNCTION public.notify_staff_on_event();
CREATE TRIGGER notify_staff_payment AFTER INSERT ON public.payment_requests
  FOR EACH ROW EXECUTE FUNCTION public.notify_staff_on_event();
CREATE TRIGGER notify_staff_claim AFTER INSERT ON public.place_claims
  FOR EACH ROW EXECUTE FUNCTION public.notify_staff_on_event();

NOTIFY pgrst, 'reload schema';
