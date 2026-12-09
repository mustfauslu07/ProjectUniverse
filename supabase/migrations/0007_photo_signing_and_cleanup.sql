-- Project Universe: batch signing and safe orphan-photo cleanup.

DROP POLICY IF EXISTS "owners_sign_their_universe_media" ON storage.objects;
CREATE POLICY "owners_sign_their_universe_media"
ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'universe-media'
  AND storage.allow_any_operation(ARRAY[
    'storage.object.sign',
    'storage.object.sign_many'
  ])
  AND owner_id = (SELECT auth.uid())::text
);

DROP POLICY IF EXISTS "visitors_sign_published_unlisted_photos" ON storage.objects;
CREATE POLICY "visitors_sign_published_unlisted_photos"
ON storage.objects
FOR SELECT TO anon, authenticated
USING (
  bucket_id = 'universe-media'
  AND storage.allow_any_operation(ARRAY[
    'storage.object.sign',
    'storage.object.sign_many'
  ])
  AND public.can_sign_published_unlisted_photo(bucket_id, name)
);

-- Owners may delete only their own files belonging to their own drafts.
DROP POLICY IF EXISTS "owners_delete_own_draft_photos" ON storage.objects;
CREATE POLICY "owners_delete_own_draft_photos"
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
      AND u.status = 'draft'
  )
);

-- Return paths only for photos currently attached to published, unlisted universes.
CREATE OR REPLACE FUNCTION public.get_public_universe_media_paths(
  p_asset_ids uuid[]
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'asset_id', ma.id,
        'storage_path', ma.storage_path
      )
    ),
    '[]'::jsonb
  )
  FROM public.media_assets ma
  JOIN public.memories m
    ON m.photo_asset_id = ma.id
  JOIN public.universes u
    ON u.id = m.universe_id
   AND u.id = ma.universe_id
  WHERE ma.id = ANY(coalesce(p_asset_ids, ARRAY[]::uuid[]))
    AND ma.bucket_id = 'universe-media'
    AND ma.media_kind = 'photo'
    AND ma.mime_type = 'image/jpeg'
    AND u.status = 'published'
    AND u.access_mode = 'unlisted'
    AND (u.hosting_expires_at IS NULL OR u.hosting_expires_at > now());
$$;

REVOKE ALL ON FUNCTION public.get_public_universe_media_paths(uuid[])
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_public_universe_media_paths(uuid[])
TO anon, authenticated;

-- Delete only unreferenced photo metadata belonging to the owner's draft.
-- Returns Storage paths so the caller can delete the actual files through Storage API.
CREATE OR REPLACE FUNCTION public.cleanup_universe_photo_assets(
  p_universe_id uuid,
  p_keep_asset_ids uuid[] DEFAULT ARRAY[]::uuid[]
)
RETURNS text[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id uuid := auth.uid();
  v_path text;
  v_paths text[] := ARRAY[]::text[];
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Giriş yapmanız gerekiyor.' USING errcode = '28000';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.universes u
    WHERE u.id = p_universe_id
      AND u.owner_id = v_owner_id
      AND u.status = 'draft'
  ) THEN
    RAISE EXCEPTION 'Taslak bulunamadı veya erişim izniniz yok.' USING errcode = '42501';
  END IF;

  FOR v_path IN
    DELETE FROM public.media_assets ma
    WHERE ma.owner_id = v_owner_id
      AND ma.universe_id = p_universe_id
      AND ma.bucket_id = 'universe-media'
      AND ma.media_kind = 'photo'
      AND NOT (
        ma.id = ANY(coalesce(p_keep_asset_ids, ARRAY[]::uuid[]))
      )
      AND NOT EXISTS (
        SELECT 1
        FROM public.memories m
        WHERE m.photo_asset_id = ma.id
      )
    RETURNING ma.storage_path
  LOOP
    v_paths := array_append(v_paths, v_path);
  END LOOP;

  RETURN v_paths;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_universe_photo_assets(uuid, uuid[])
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.cleanup_universe_photo_assets(uuid, uuid[])
TO authenticated;
