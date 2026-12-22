\set ON_ERROR_STOP on
BEGIN;
CREATE FUNCTION pg_temp.did_pass(ok boolean, msg text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'Failed: %',msg; END IF; END $$;

INSERT INTO auth.users(id,email) VALUES ('11800000-0000-4000-8000-000000000001','qa-directory@spawt.local');
INSERT INTO public.spawt_staff(id,email,display_name,role,is_active)
VALUES ('11800000-0000-4000-8000-000000000001','qa-directory@spawt.local','Répertoire','operator',true);
INSERT INTO public.cities(code,name,country,default_lat,default_lng,communes,is_active)
VALUES ('qa_reimport','Ville réimport','CI',5,-4,'[]',false);
INSERT INTO public.places(id,name,city,city_code,neighborhood,descriptive_address,is_published) VALUES
('11800000-0000-4000-8000-000000000002','Adresse A','Ville réimport','qa_reimport','Cocody','',true),
('11800000-0000-4000-8000-000000000003','Adresse B','Ville réimport','qa_reimport','Cocody','',true);
INSERT INTO public.research_records(record_id,source_id,source_native_id,record_type,place_name,
  source_url,published_at,collected_at,facts,place_id,review_status) VALUES
('dir-118','qa-118','directory','np_repertoire','Groupe 118','https://example.org/118','2026-12-18','2026-12-19',
 '{"Lieu":"Groupe 118","Zone":"Cocody","spawt_ids":["11800000-0000-4000-8000-000000000003"],"Contact":"privé","category":"avant"}',
 '11800000-0000-4000-8000-000000000002','linked'),
('other-118','qa-118','other','review','Autre',NULL,NULL,NULL,'{"rating":1}',NULL,'pending');

SELECT pg_temp.did_pass(NOT has_function_privilege('anon','public.import_research_records(jsonb)','EXECUTE'),
  'anonymous cannot import');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','11800000-0000-4000-8000-000000000009',true);
DO $$ BEGIN
  PERFORM public.import_research_records('[]');
  RAISE EXCEPTION 'nonstaff import allowed';
EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
SELECT set_config('request.jwt.claim.sub','11800000-0000-4000-8000-000000000001',true);
SELECT public.import_research_records('[
  {"record_id":"new-id","source_id":"qa-118","source_native_id":"directory","record_type":"np_repertoire",
   "collected_at":"2026-12-21","category":"après","Lieu":"Autre","Zone":"Autre","spawt_ids":[],"Contact":"à ignorer",
   "facts":{"Lieu":"Autre"},"body":"à ignorer","review_status":"rejected","place_id":null},
  {"record_id":"dir-118","source_id":"qa-118","source_native_id":"directory","record_type":"np_repertoire",
   "collected_at":"2026-12-20","category":"périmée"},
  {"record_id":"fresh-118","source_id":"qa-118","source_native_id":"fresh","record_type":"np_repertoire",
   "Lieu":"Autre","Zone":"Autre","spawt_ids":["11800000-0000-4000-8000-000000000002"],"review_status":"linked","category":"ok"},
  {"record_id":"other-118","source_id":"qa-118","source_native_id":"other","record_type":"review","category":"ok"}
]');
SELECT pg_temp.did_pass((SELECT review_status='linked' AND place_id='11800000-0000-4000-8000-000000000002'
    AND source_url='https://example.org/118' AND published_at='2026-12-18' AND collected_at='2026-12-21'
    AND place_name='Groupe 118'
    AND facts='{"Lieu":"Groupe 118","Zone":"Cocody","spawt_ids":["11800000-0000-4000-8000-000000000003"],"Contact":"privé","category":"après"}'::jsonb
  FROM public.research_records WHERE record_id='dir-118'),'directory retains editorial links and metadata, accepting only fresh safe updates');
SELECT pg_temp.did_pass((SELECT count(*)=2 FROM public.research_records WHERE record_id IN ('fresh-118','other-118')
  AND review_status='pending' AND place_id IS NULL AND facts='{"category":"ok"}'::jsonb),
  'no imported links on insert and other record types retain their replacement semantics');
SET LOCAL ROLE anon;
SELECT pg_temp.did_pass((SELECT count(*)=2 AND bool_and(area='Cocody') FROM public.directory_place_links
  WHERE name='Groupe 118'),'both approved links survive reimport');
ROLLBACK;
