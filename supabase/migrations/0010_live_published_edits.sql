-- 0010: allow owners to edit published universes without changing public links or expiry.
-- The existing validated RPC bodies are preserved; only their draft-only state check is widened.

DO $migration$
DECLARE
  v_signature text;
  v_definition text;
  v_updated text;
  v_signatures text[] := ARRAY[
    'public.save_universe_draft(uuid,jsonb,jsonb)',
    'public.register_universe_photo(uuid,text,text)',
    'public.attach_universe_photos(uuid,jsonb)',
    'public.cleanup_universe_photo_assets(uuid,uuid[])'
  ];
BEGIN
  FOREACH v_signature IN ARRAY v_signatures LOOP
    v_definition := pg_catalog.pg_get_functiondef(v_signature::regprocedure);

    IF (pg_catalog.length(v_definition) - pg_catalog.length(replace(v_definition, 'status = ''draft''', ''))) / pg_catalog.length('status = ''draft''') <> 1 THEN
      RAISE EXCEPTION 'Beklenen draft durum kontrolü tam bir kez bulunamadı: %', v_signature;
    END IF;

    v_updated := replace(
      v_definition,
      'status = ''draft''',
      'status IN (''draft'', ''published'')'
    );
    EXECUTE v_updated;
  END LOOP;
END;
$migration$;

-- A published universe owner may upload a replacement photo to that same universe.
DROP POLICY IF EXISTS "owners_upload_photos_to_own_drafts" ON storage.objects;
CREATE POLICY "owners_upload_photos_to_own_editable_universes"
ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'universe-media'
  AND cardinality(storage.foldername(name)) = 2
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
  AND storage.filename(name) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.jpg$'
  AND EXISTS (
    SELECT 1
    FROM public.universes u
    WHERE u.id::text = (storage.foldername(name))[2]
      AND u.owner_id = (SELECT auth.uid())
      AND u.status IN ('draft', 'published')
  )
);

-- Storage deletion is allowed only after the asset metadata has been detached/deleted
-- by the validated cleanup RPC. Referenced photos cannot be deleted directly.
DROP POLICY IF EXISTS "owners_delete_own_draft_photos" ON storage.objects;
CREATE POLICY "owners_delete_unreferenced_own_universe_photos"
ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'universe-media'
  AND owner_id = (SELECT auth.uid())::text
  AND cardinality(storage.foldername(name)) = 2
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND EXISTS (
    SELECT 1
    FROM public.universes u
    WHERE u.id::text = (storage.foldername(name))[2]
      AND u.owner_id = (SELECT auth.uid())
      AND u.status IN ('draft', 'published')
  )
  AND NOT EXISTS (
    SELECT 1
    FROM public.media_assets ma
    WHERE ma.storage_path = name
      AND ma.owner_id = (SELECT auth.uid())
      AND ma.universe_id::text = (storage.foldername(name))[2]
  )
);