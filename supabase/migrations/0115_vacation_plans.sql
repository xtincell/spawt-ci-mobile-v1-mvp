-- Carnet privé de vacances. La version opaque sert à détecter deux appareils
-- modifiant le même carnet hors ligne. Aucune donnée ne passe dans une vue publique.
CREATE TABLE public.vacation_plans (
  spawter_id uuid PRIMARY KEY REFERENCES public.spawters(id) ON DELETE CASCADE,
  revision uuid NOT NULL,
  plan jsonb NOT NULL CHECK (
    jsonb_typeof(plan) = 'object' AND plan ?& ARRAY['start','end','budget','items']
    AND jsonb_typeof(plan->'items') = 'array' AND jsonb_array_length(plan->'items') <= 300
    AND octet_length(plan::text) <= 1048576
  )
);
ALTER TABLE public.vacation_plans ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.vacation_plans FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE(revision, plan) ON public.vacation_plans TO authenticated;
CREATE POLICY vacation_plans_private ON public.vacation_plans FOR ALL TO authenticated
USING ((SELECT auth.uid()) = spawter_id)
WITH CHECK ((SELECT auth.uid()) = spawter_id AND EXISTS (
  SELECT 1 FROM public.spawters s WHERE s.id = (SELECT auth.uid()) AND NOT s.is_banned
));
