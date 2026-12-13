-- Tests de 0108 (SPAWT Admin). BEGIN … ROLLBACK : rien ne reste.
-- Exécution : sur une base jetable au schéma de production, 0108 appliquée, avec pg_net imité
-- (net.http_post qui note chaque appel dans net.appels et peut simuler une panne via net.panne) :
-- aucun envoi réel n'est possible. Les lectures de net.appels se font hors du rôle authenticated.
--
-- Prouve :
--   1. Une session ouverte par code (amr « otp ») n'a aucun droit d'équipe ; mot de passe : oui.
--   2. Le jeton d'un téléphone se réclame par un membre actif seulement, et bascule d'un membre à
--      l'autre ; personne ne lit les jetons d'un autre.
--   3. Un bug signalé par un Spawter part vers les téléphones de l'équipe (un appel pg_net vers
--      Expo), sauf pour le membre qui a coupé ce type ; panne de pg_net : l'écriture du Spawter passe.
--   4. Revendication : le demandeur dépose pour lui seul ; refuser exige un motif ; accepter est
--      réservé aux admins et crée le compte Pro, avec une ligne au journal.
--   5. Écriture dans place-covers : équipe oui, Spawter non, session par code non.
--   6. Un avis réel avec photo prévient l'équipe ; un avis d'amorçage non.

\set ON_ERROR_STOP on
BEGIN;

-- ── Données d'essai (superutilisateur) ─────────────────────────────────────
INSERT INTO auth.users (id, email) VALUES
  ('a0000000-0000-4000-8000-000000000001', 'admin@test.invalid'),
  ('a0000000-0000-4000-8000-000000000002', 'moderation@test.invalid'),
  ('a0000000-0000-4000-8000-000000000003', 'spawter@test.invalid'),
  ('a0000000-0000-4000-8000-000000000004', 'resto@test.invalid');
INSERT INTO public.spawt_staff (id, email, display_name, role) VALUES
  ('a0000000-0000-4000-8000-000000000001', 'admin@test.invalid', 'Admin essai', 'admin'),
  ('a0000000-0000-4000-8000-000000000002', 'moderation@test.invalid', 'Modération essai', 'moderator');
INSERT INTO public.spawters (id, display_name) VALUES
  ('a0000000-0000-4000-8000-000000000003', 'Spawter essai'),
  ('a0000000-0000-4000-8000-000000000004', 'Restaurateur essai');
INSERT INTO storage.buckets (id, name, public) VALUES ('place-covers', 'place-covers', true) ON CONFLICT DO NOTHING;
INSERT INTO public.cities (code, name, country, is_active) VALUES ('abidjan', 'Abidjan', 'CI', true) ON CONFLICT DO NOTHING;
INSERT INTO public.places (id, name, descriptive_address, neighborhood) VALUES
  ('b0000000-0000-4000-8000-000000000001', 'Lieu essai', 'Rue essai', 'Cocody');
INSERT INTO public.staff_push_tokens (staff_id, token, platform) VALUES
  ('a0000000-0000-4000-8000-000000000001', 'ExponentPushToken[ESSAI-ADMIN-0001]', 'android'),
  ('a0000000-0000-4000-8000-000000000002', 'ExponentPushToken[ESSAI-MODO-00002]', 'android');

CREATE TEMP TABLE resultats (n serial, test text, ok boolean);
GRANT ALL ON resultats TO authenticated;
GRANT ALL ON SEQUENCE resultats_n_seq TO authenticated;

-- ── 1. Renfort de connexion ────────────────────────────────────────────────
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated","amr":[{"method":"password","timestamp":1}]}', true);
INSERT INTO resultats(test, ok) SELECT '1a mot de passe : membre actif', public.is_active_staff() AND public.is_admin_staff() AND (SELECT count(*) FROM public.current_staff()) = 1;
SELECT set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated","amr":[{"method":"otp","timestamp":1}]}', true);
INSERT INTO resultats(test, ok) SELECT '1b session par code : aucun droit', NOT public.is_active_staff() AND NOT public.is_admin_staff() AND (SELECT count(*) FROM public.current_staff()) = 0;
SELECT set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated","amr":[{"method":"recovery","timestamp":1}]}', true);
INSERT INTO resultats(test, ok) SELECT '1c réinitialisation du mot de passe : permise', public.is_active_staff();
SELECT set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
INSERT INTO resultats(test, ok) SELECT '1d jeton sans amr : inchangé', public.is_active_staff();
RESET ROLE;

-- ── 2. Jetons de l'équipe ──────────────────────────────────────────────────
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000003","role":"authenticated","amr":[{"method":"otp","timestamp":1}]}', true);
DO $$ BEGIN
  BEGIN
    PERFORM public.claim_staff_push_token('ExponentPushToken[SPAWTER-PIRATE-01]', 'android', NULL);
    INSERT INTO resultats(test, ok) VALUES ('2a un Spawter ne peut pas réclamer un jeton d''équipe', false);
  EXCEPTION WHEN insufficient_privilege THEN
    INSERT INTO resultats(test, ok) VALUES ('2a un Spawter ne peut pas réclamer un jeton d''équipe', true);
  END;
END $$;
INSERT INTO resultats(test, ok) SELECT '2b un Spawter ne lit aucun jeton d''équipe', (SELECT count(*) FROM public.staff_push_tokens) = 0;
SELECT set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000002","role":"authenticated","amr":[{"method":"password","timestamp":1}]}', true);
SELECT public.claim_staff_push_token('ExponentPushToken[ESSAI-ADMIN-0001]', 'android', 'Téléphone partagé');
INSERT INTO resultats(test, ok) SELECT '2c le jeton bascule au membre connecté et il ne lit que les siens',
  (SELECT count(*) FROM public.staff_push_tokens) = 2
  AND NOT EXISTS (SELECT 1 FROM public.staff_push_tokens WHERE staff_id <> 'a0000000-0000-4000-8000-000000000002');
RESET ROLE;
-- Le jeton revient à l'admin pour la suite.
UPDATE public.staff_push_tokens SET staff_id = 'a0000000-0000-4000-8000-000000000001' WHERE token = 'ExponentPushToken[ESSAI-ADMIN-0001]';

-- ── 3. Un bug signalé prévient l'équipe ────────────────────────────────────
INSERT INTO public.staff_notification_prefs (staff_id, muted) VALUES ('a0000000-0000-4000-8000-000000000002', ARRAY['bug']);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000003","role":"authenticated","amr":[{"method":"otp","timestamp":1}]}', true);
RESET ROLE;
-- app_feedback n'a pas de politique d'insertion pour les Spawters (l'app passe par une fonction) :
-- on insère en superutilisateur, le déclencheur est le même.
INSERT INTO public.app_feedback (id, spawter_id, kind, message, context)
VALUES ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003', 'bug', 'L''écran se fige quand j''ouvre la carte', 'app');
INSERT INTO resultats(test, ok) SELECT '3a un appel Expo, vers le seul membre qui n''a pas coupé les bugs',
  (SELECT count(*) FROM net.appels WHERE url = 'https://exp.host/--/api/v2/push/send') = 1
  AND (SELECT jsonb_array_length(body) FROM net.appels ORDER BY id DESC LIMIT 1) = 1
  AND (SELECT body->0->>'to' FROM net.appels ORDER BY id DESC LIMIT 1) = 'ExponentPushToken[ESSAI-ADMIN-0001]'
  AND (SELECT body->0->'data'->>'lien' FROM net.appels ORDER BY id DESC LIMIT 1) = '/retours';
INSERT INTO resultats(test, ok) SELECT '3b l''envoi est noté au journal des alertes',
  EXISTS (SELECT 1 FROM public.staff_notifications WHERE kind = 'bug' AND tokens = 1 AND error IS NULL);
UPDATE net.panne SET active = true;
INSERT INTO public.app_feedback (id, spawter_id, kind, message, context)
VALUES ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000003', 'idea', 'Une idée pour la carte des lieux', 'app');
INSERT INTO resultats(test, ok) SELECT '3c panne de pg_net : le retour du Spawter est bien enregistré',
  EXISTS (SELECT 1 FROM public.app_feedback WHERE id = 'c0000000-0000-4000-8000-000000000002')
  AND EXISTS (SELECT 1 FROM public.staff_notifications WHERE kind = 'retour' AND error IS NOT NULL);
UPDATE net.panne SET active = false;

-- ── 4. Revendications ──────────────────────────────────────────────────────
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000004","role":"authenticated","amr":[{"method":"password","timestamp":1}]}', true);
INSERT INTO public.place_claims (id, place_id, contact_name, contact_phone, role, message)
VALUES ('d0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'Gérant essai', '+2250700000000', 'gérant', 'C''est mon lieu');
DO $$ BEGIN
  BEGIN
    INSERT INTO public.place_claims (place_id, claimant_id, contact_name)
    VALUES ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003', 'Usurpateur');
    INSERT INTO resultats(test, ok) VALUES ('4a on ne dépose pas pour un autre', false);
  EXCEPTION WHEN insufficient_privilege THEN
    INSERT INTO resultats(test, ok) VALUES ('4a on ne dépose pas pour un autre', true);
  END;
END $$;
SELECT set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000002","role":"authenticated","amr":[{"method":"password","timestamp":1}]}', true);
DO $$ BEGIN
  BEGIN
    PERFORM public.review_place_claim('d0000000-0000-4000-8000-000000000001', 'rejected', 'non');
    INSERT INTO resultats(test, ok) VALUES ('4c refuser exige un motif', false);
  EXCEPTION WHEN invalid_parameter_value THEN
    INSERT INTO resultats(test, ok) VALUES ('4c refuser exige un motif', true);
  END;
  BEGIN
    PERFORM public.review_place_claim('d0000000-0000-4000-8000-000000000001', 'approved', '');
    INSERT INTO resultats(test, ok) VALUES ('4d accepter est réservé aux admins', false);
  EXCEPTION WHEN insufficient_privilege THEN
    INSERT INTO resultats(test, ok) VALUES ('4d accepter est réservé aux admins', true);
  END;
END $$;
SELECT set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated","amr":[{"method":"password","timestamp":1}]}', true);
SELECT public.review_place_claim('d0000000-0000-4000-8000-000000000001', 'approved', 'Vérifié par téléphone');
RESET ROLE;
INSERT INTO resultats(test, ok) SELECT '4b le dépôt prévient l''équipe', (SELECT count(*) FROM net.appels WHERE body->0->'data'->>'kind' = 'revendication') = 1;
INSERT INTO resultats(test, ok) SELECT '4e l''admin accepte : compte Pro créé et journal écrit',
  EXISTS (SELECT 1 FROM public.b2b_accounts WHERE auth_user_id = 'a0000000-0000-4000-8000-000000000004' AND place_id = 'b0000000-0000-4000-8000-000000000001' AND role = 'pro')
  AND EXISTS (SELECT 1 FROM public.place_claims WHERE id = 'd0000000-0000-4000-8000-000000000001' AND status = 'approved' AND b2b_account_id IS NOT NULL)
  AND EXISTS (SELECT 1 FROM public.admin_audit_log WHERE action = 'b2b_link' AND spawt_staff_id = 'a0000000-0000-4000-8000-000000000001');

-- ── 5. Photos de couverture et logos ───────────────────────────────────────
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated","amr":[{"method":"password","timestamp":1}]}', true);
INSERT INTO storage.objects (bucket_id, name) VALUES ('place-covers', 'b0000000-0000-4000-8000-000000000001/cover-1.jpg');
INSERT INTO resultats(test, ok) VALUES ('5a l''équipe pose une photo de couverture', true);
UPDATE public.places SET logo_url = 'https://api.spawt.online/storage/v1/object/public/place-covers/b0000000-0000-4000-8000-000000000001/logo-1.png' WHERE id = 'b0000000-0000-4000-8000-000000000001';
INSERT INTO resultats(test, ok) SELECT '5b l''équipe pose un logo', (SELECT logo_url IS NOT NULL FROM public.places WHERE id = 'b0000000-0000-4000-8000-000000000001');
SELECT set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated","amr":[{"method":"otp","timestamp":1}]}', true);
DO $$ BEGIN
  BEGIN
    INSERT INTO storage.objects (bucket_id, name) VALUES ('place-covers', 'b0000000-0000-4000-8000-000000000001/cover-2.jpg');
    INSERT INTO resultats(test, ok) VALUES ('5c session par code : pas d''écriture', false);
  EXCEPTION WHEN insufficient_privilege THEN
    INSERT INTO resultats(test, ok) VALUES ('5c session par code : pas d''écriture', true);
  END;
END $$;
SELECT set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000003","role":"authenticated","amr":[{"method":"password","timestamp":1}]}', true);
DO $$ BEGIN
  BEGIN
    INSERT INTO storage.objects (bucket_id, name) VALUES ('place-covers', 'b0000000-0000-4000-8000-000000000001/cover-3.jpg');
    INSERT INTO resultats(test, ok) VALUES ('5d un Spawter n''écrit pas dans place-covers', false);
  EXCEPTION WHEN insufficient_privilege THEN
    INSERT INTO resultats(test, ok) VALUES ('5d un Spawter n''écrit pas dans place-covers', true);
  END;
END $$;
RESET ROLE;
DO $$ BEGIN
  BEGIN
    UPDATE public.places SET logo_url = 'http://exemple.invalid/logo.png' WHERE id = 'b0000000-0000-4000-8000-000000000001';
    INSERT INTO resultats(test, ok) VALUES ('5e un logo hors https est refusé', false);
  EXCEPTION WHEN check_violation THEN
    INSERT INTO resultats(test, ok) VALUES ('5e un logo hors https est refusé', true);
  END;
END $$;

-- ── 6. Avis avec photo ─────────────────────────────────────────────────────
-- Les autres déclencheurs des avis (antifraude, Paws, badges…) sont mis de côté le temps du test :
-- seul celui de 0108 est jugé ici.
ALTER TABLE public.spawt_checkin DISABLE TRIGGER USER;
ALTER TABLE public.spawt_checkin ENABLE TRIGGER notify_staff_review_photo;
INSERT INTO public.spawt_checkin (spawter_id, place_id, arrived_at, check_in_type, geolocation_source, note_etoiles, photos, is_seed, seed_batch_id)
VALUES ('a0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001', now(), 'manual', 'manual', 4, ARRAY['https://exemple.invalid/a.jpg'], true, gen_random_uuid());
INSERT INTO resultats(test, ok) SELECT '6a un avis d''amorçage ne prévient pas', (SELECT count(*) FROM net.appels WHERE body->0->'data'->>'kind' = 'avis_photo') = 0;
INSERT INTO public.spawt_checkin (spawter_id, place_id, arrived_at, check_in_type, geolocation_source, note_etoiles, photos, is_seed)
VALUES ('a0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001', now(), 'manual', 'manual', 4, ARRAY['https://exemple.invalid/b.jpg'], false);
INSERT INTO resultats(test, ok) SELECT '6b un avis réel avec photo prévient l''équipe', (SELECT count(*) FROM net.appels WHERE body->0->'data'->>'kind' = 'avis_photo') = 1;
ALTER TABLE public.spawt_checkin ENABLE TRIGGER USER;

-- ── Bilan ──────────────────────────────────────────────────────────────────
DO $$
DECLARE r record; echecs integer := 0;
BEGIN
  FOR r IN SELECT * FROM resultats ORDER BY n LOOP
    RAISE NOTICE '% %', CASE WHEN r.ok THEN 'OK   ' ELSE 'ÉCHEC' END, r.test;
    IF NOT r.ok THEN echecs := echecs + 1; END IF;
  END LOOP;
  IF echecs > 0 THEN RAISE EXCEPTION '% test(s) en échec', echecs; END IF;
END $$;

ROLLBACK;
