\set ON_ERROR_STOP on
-- 0117 : une ligne du répertoire expose ses spawts publiés, et rien d'autre.
BEGIN;
CREATE FUNCTION pg_temp.i(n int) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT md5('directory-links/'||n)::uuid $$;
CREATE FUNCTION pg_temp.check_that(ok boolean,msg text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'Failed: %',msg; END IF; END $$;

INSERT INTO public.cities(code,name,country,default_lat,default_lng,communes,is_active)
VALUES ('qa_repertoire','Ville répertoire','CI',5,-4,'[]',false);
INSERT INTO public.places(id,name,city,city_code,neighborhood,descriptive_address,is_published) VALUES
(pg_temp.i(1),'Maquis publié','Ville répertoire','qa_repertoire','Cocody','',true),
(pg_temp.i(2),'Second lieu publié','Ville répertoire','qa_repertoire','Cocody','',true),
(pg_temp.i(3),'Lieu en brouillon','Ville répertoire','qa_repertoire','Cocody','',false);
INSERT INTO public.research_records(record_id,source_id,source_native_id,record_type,place_name,facts,place_id,review_status) VALUES
('qa-rep-1','qa','1','np_repertoire','Maquis publié',
  jsonb_build_object('Lieu','Maquis publié','Zone','Cocody','Contact','+225 00 00 00 00'),pg_temp.i(1),'linked'),
('qa-rep-2','qa','2','np_repertoire','Groupe',
  jsonb_build_object('Lieu','Groupe','Zone','Cocody','spawt_ids',jsonb_build_array(pg_temp.i(1),pg_temp.i(2),'pas-un-uuid')),pg_temp.i(1),'linked'),
('qa-rep-3','qa','3','np_repertoire','Brouillon',
  jsonb_build_object('Lieu','Brouillon','Zone','Cocody'),pg_temp.i(3),'linked'),
('qa-rep-4','qa','4','np_repertoire','Rejeté',
  jsonb_build_object('Lieu','Rejeté','Zone','Cocody'),pg_temp.i(1),'rejected'),
('qa-rep-5','qa','5','np_fiche_publique','Autre source',
  jsonb_build_object('Lieu','Autre source','Zone','Cocody'),pg_temp.i(1),'linked');

SET LOCAL ROLE anon;
SELECT pg_temp.check_that((SELECT count(*) = 1 AND bool_and(place_id = pg_temp.i(1) AND area = 'Cocody')
  FROM public.directory_place_links WHERE name = 'Maquis publié'), 'a linked line opens its published spawt');
SELECT pg_temp.check_that((SELECT count(*) = 2 FROM public.directory_place_links WHERE name = 'Groupe'),
  'a grouped line lists each published spawt once');
SELECT pg_temp.check_that(NOT EXISTS (SELECT 1 FROM public.directory_place_links
  WHERE name IN ('Brouillon','Rejeté','Autre source')), 'drafts, rejected links and other sources stay hidden');
SELECT pg_temp.check_that((SELECT array_agg(column_name::text ORDER BY column_name::text) FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'directory_place_links') = ARRAY['area','name','place_id','place_name'],
  'the view exposes no contact, price or source');
ROLLBACK;
