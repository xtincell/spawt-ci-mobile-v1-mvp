-- 0118 preserves reviewed directory data on refresh. Replacing the existing function keeps its grants.
CREATE OR REPLACE FUNCTION public.import_research_records(p_records jsonb) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER
SET search_path=public,pg_temp AS $$
DECLARE r jsonb; n integer:=0; safe_facts jsonb;
BEGIN
  IF NOT public.is_active_staff() THEN RAISE EXCEPTION 'staff_required' USING ERRCODE='42501'; END IF;
  IF jsonb_typeof(p_records) IS DISTINCT FROM 'array' OR jsonb_array_length(p_records)>500
    OR octet_length(p_records::text)>2000000 THEN RAISE EXCEPTION 'invalid_research_batch'; END IF;
  FOR r IN SELECT value FROM jsonb_array_elements(p_records) LOOP
    IF NULLIF(r->>'record_id','') IS NULL OR NULLIF(r->>'source_id','') IS NULL
      OR NULLIF(r->>'source_native_id','') IS NULL OR NULLIF(r->>'record_type','') IS NULL THEN
      RAISE EXCEPTION 'missing_source_identity';
    END IF;
    -- Explicit allowlist: no source prose, authors, photos or inferred app rights.
    SELECT COALESCE(jsonb_object_agg(key,value),'{}') INTO safe_facts FROM jsonb_each(r)
      WHERE key IN ('latitude','longitude','address_raw','district_raw','city_raw','category','cuisine_raw','menu_urls','source_modified_at','price_range_raw',
       'source_rating','source_review_count','rating','has_review_prose','food_related','target_dining_venue_candidate',
       'abidjan_district_spatial_match','operating_status','operating_status_verified','place_source_native_id','sampling_parameters','business_phone_raw','business_website','opening_hours_raw','last_public_activity_at','date_semantics','source_permanently_closed','source_temporarily_closed','operating_status_origin','geographic_relevance','place_identity_verified','rights_product_use','reuse_scope','parent_place_native_id','website_url','linked_page_url');
    IF r ? 'analysis' THEN
      safe_facts:=safe_facts||jsonb_build_object('lexical_mentions',
        COALESCE((SELECT jsonb_agg(a->>'aspect') FROM jsonb_array_elements(CASE WHEN jsonb_typeof(r#>'{analysis,aspects}')='array' THEN r#>'{analysis,aspects}' ELSE '[]'::jsonb END) a
          WHERE a->>'aspect' IN ('food','service','setting','value','wait','information','occasion','hygiene','access')),'[]'::jsonb));
    END IF;
    INSERT INTO public.research_records(record_id,source_id,source_native_id,record_type,source_url,collected_at,published_at,place_name,facts,imported_by)
    VALUES(r->>'record_id',r->>'source_id',r->>'source_native_id',r->>'record_type',r->>'source_url',
      NULLIF(r->>'collected_at','')::timestamptz,NULLIF(r->>'published_at','')::timestamptz,r->>'place_name',safe_facts,auth.uid())
    ON CONFLICT(source_id,record_type,source_native_id) DO UPDATE SET
      source_url=CASE WHEN research_records.record_type='np_repertoire'
        THEN COALESCE(EXCLUDED.source_url,research_records.source_url) ELSE EXCLUDED.source_url END,
      collected_at=EXCLUDED.collected_at,
      published_at=CASE WHEN research_records.record_type='np_repertoire'
        THEN COALESCE(EXCLUDED.published_at,research_records.published_at) ELSE EXCLUDED.published_at END,
      place_name=CASE WHEN research_records.record_type='np_repertoire'
        THEN COALESCE(EXCLUDED.place_name,research_records.place_name) ELSE EXCLUDED.place_name END,
      -- Only existing editorial data may supply Lieu, Zone and spawt_ids.
      -- EXCLUDED.facts contains just the filtered fields above, never the raw payload.
      facts=CASE WHEN research_records.record_type='np_repertoire'
                       AND jsonb_typeof(research_records.facts)='object'
        THEN research_records.facts || EXCLUDED.facts ELSE EXCLUDED.facts END,
      updated_at=now()
    WHERE EXCLUDED.collected_at >= research_records.collected_at OR research_records.collected_at IS NULL;
    n:=n+1;
  END LOOP;
  INSERT INTO public.editorial_history(actor_id,entity_table,entity_key,after_value)
    VALUES(auth.uid(),'research_import','batch',jsonb_build_object('processed',n));
  RETURN n;
END $$;
