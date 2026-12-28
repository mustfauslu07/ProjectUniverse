-- Project Universe V2.1 read-only security audit.
-- Run in Supabase SQL Editor with the postgres role after migrations 0001-0017.
-- It does not modify customer data.
DO $$
DECLARE
  v_table text;
  v_rls boolean;
  v_expected text[] := ARRAY[
    'universes','memories','media_assets','universe_access_secrets','orders','customer_profiles',
    'universe_access_sessions','universe_access_attempts','universe_opening_secrets',
    'universe_opening_sessions','universe_opening_attempts','universe_replies',
    'universe_reply_rate_limits','universe_revisions'
  ];
BEGIN
  FOREACH v_table IN ARRAY v_expected LOOP
    IF to_regclass('public.' || v_table) IS NULL THEN
      RAISE EXCEPTION 'FAIL: required table public.% is missing. Apply migrations 0001-0017 in order.', v_table;
    END IF;
    SELECT c.relrowsecurity INTO v_rls
    FROM pg_catalog.pg_class c WHERE c.oid = to_regclass('public.' || v_table);
    IF NOT coalesce(v_rls, false) THEN
      RAISE EXCEPTION 'FAIL: Row Level Security is disabled on public.%.', v_table;
    END IF;
    RAISE NOTICE 'PASS: RLS enabled on public.%', v_table;
  END LOOP;

  IF has_table_privilege('anon','public.universes','SELECT')
     OR has_table_privilege('anon','public.orders','SELECT')
     OR has_table_privilege('anon','public.universe_replies','SELECT')
     OR has_table_privilege('anon','public.universe_revisions','SELECT') THEN
    RAISE EXCEPTION 'FAIL: anon has direct SELECT access to a private application table.';
  END IF;
  IF has_table_privilege('authenticated','public.orders','INSERT')
     OR has_table_privilege('authenticated','public.orders','UPDATE')
     OR has_table_privilege('authenticated','public.orders','DELETE') THEN
    RAISE EXCEPTION 'FAIL: authenticated has direct write privileges on public.orders.';
  END IF;

  FOREACH v_table IN ARRAY ARRAY[
    'universe_opening_secrets','universe_opening_sessions','universe_opening_attempts','universe_reply_rate_limits'
  ] LOOP
    IF has_table_privilege('anon','public.' || v_table,'SELECT')
       OR has_table_privilege('authenticated','public.' || v_table,'SELECT')
       OR has_table_privilege('authenticated','public.' || v_table,'INSERT')
       OR has_table_privilege('authenticated','public.' || v_table,'UPDATE')
       OR has_table_privilege('authenticated','public.' || v_table,'DELETE') THEN
      RAISE EXCEPTION 'FAIL: private control table public.% is directly accessible.', v_table;
    END IF;
  END LOOP;

  IF has_table_privilege('authenticated','public.universe_replies','INSERT')
     OR has_table_privilege('authenticated','public.universe_replies','UPDATE') THEN
    RAISE EXCEPTION 'FAIL: authenticated can directly create or alter recipient replies.';
  END IF;
  IF NOT has_table_privilege('authenticated','public.universe_replies','SELECT')
     OR NOT has_table_privilege('authenticated','public.universe_replies','DELETE')
     OR NOT has_table_privilege('authenticated','public.universe_revisions','SELECT') THEN
    RAISE EXCEPTION 'FAIL: expected owner-only reply/history permissions are missing.';
  END IF;

  IF has_function_privilege('anon','public.verify_universe_opening(text,text,text,text,text)','EXECUTE')
     OR has_function_privilege('authenticated','public.verify_universe_opening(text,text,text,text,text)','EXECUTE')
     OR NOT has_function_privilege('service_role','public.verify_universe_opening(text,text,text,text,text)','EXECUTE') THEN
    RAISE EXCEPTION 'FAIL: opening verification RPC grants are unsafe.';
  END IF;
  IF has_function_privilege('anon','public.authorize_universe_reply(text,text,text,text)','EXECUTE')
     OR has_function_privilege('authenticated','public.authorize_universe_reply(text,text,text,text)','EXECUTE')
     OR NOT has_function_privilege('service_role','public.authorize_universe_reply(text,text,text,text)','EXECUTE') THEN
    RAISE EXCEPTION 'FAIL: reply authorization RPC grants are unsafe.';
  END IF;
  RAISE NOTICE 'PASS: direct table access and service-role-only verification RPCs are restricted.';
END $$;

DO $$
DECLARE v_is_public boolean;
BEGIN
  SELECT b.public INTO v_is_public FROM storage.buckets b WHERE b.id = 'universe-media';
  IF v_is_public IS NULL THEN RAISE EXCEPTION 'FAIL: private universe-media bucket is missing.'; END IF;
  IF v_is_public THEN RAISE EXCEPTION 'FAIL: universe-media bucket must remain private.'; END IF;
  RAISE NOTICE 'PASS: universe-media Storage bucket is private.';
END $$;

SELECT
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled,
  c.relforcerowsecurity AS force_rls,
  count(p.policyname) AS policy_count,
  string_agg(p.policyname, ', ' ORDER BY p.policyname) AS policies
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
LEFT JOIN pg_catalog.pg_policies p ON p.schemaname = n.nspname AND p.tablename = c.relname
WHERE n.nspname = 'public'
  AND c.relname IN (
    'universes','memories','media_assets','universe_access_secrets','orders','customer_profiles',
    'universe_access_sessions','universe_access_attempts','universe_opening_secrets',
    'universe_opening_sessions','universe_opening_attempts','universe_replies',
    'universe_reply_rate_limits','universe_revisions'
  )
GROUP BY c.relname, c.relrowsecurity, c.relforcerowsecurity
ORDER BY c.relname;
