-- Project Universe: private photo storage foundation.

UPDATE storage.buckets
SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/jpeg']::text[]
WHERE id = 'universe-media';

-- Remove the previous broad storage permissions.
DROP POLICY IF EXISTS "owners_upload_their_universe_media" ON storage.objects;
DROP POLICY IF EXISTS "owners_read_their_universe_media" ON storage.objects;
DROP POLICY IF EXISTS "owners_update_their_universe_media" ON storage.objects;
DROP POLICY IF EXISTS "owners_delete_their_universe_media" ON storage.objects;

-- Uploads are permitted only into the owner's own draft universe.
-- Path format: <user-id>/<universe-id>/<random-uuid>.jpg
CREATE POLICY "owners_upload_photos_to_own_drafts"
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
      AND u.status = 'draft'
  )
);

-- Owners may create signed URLs for their own files.
-- They cannot list the bucket through this policy.
CREATE POLICY "owners_sign_their_universe_media"
ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'universe-media'
  AND storage.allow_only_operation('storage.object.sign')
  AND owner_id = (SELECT auth.uid())::text
);

-- True only when a photo belongs to an active, published, unlisted universe.
CREATE OR REPLACE FUNCTION public.can_sign_published_unlisted_photo(
  p_bucket_id text,
  p_storage_path text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.media_assets ma
    JOIN public.memories m
      ON m.photo_asset_id = ma.id
    JOIN public.universes u
      ON u.id = m.universe_id
     AND u.id = ma.universe_id
    WHERE ma.bucket_id = p_bucket_id
      AND ma.storage_path = p_storage_path
      AND ma.media_kind = 'photo'
      AND ma.mime_type = 'image/jpeg'
      AND u.status = 'published'
      AND u.access_mode = 'unlisted'
      AND (u.hosting_expires_at IS NULL OR u.hosting_expires_at > now())
  );
$$;

REVOKE ALL ON FUNCTION public.can_sign_published_unlisted_photo(text, text)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.can_sign_published_unlisted_photo(text, text)
TO anon, authenticated;

-- Visitors can sign only photos attached to published, unlisted universes.
-- The operation filter prevents using this SELECT policy to list objects.
CREATE POLICY "visitors_sign_published_unlisted_photos"
ON storage.objects
FOR SELECT TO anon, authenticated
USING (
  bucket_id = 'universe-media'
  AND storage.allow_only_operation('storage.object.sign')
  AND public.can_sign_published_unlisted_photo(bucket_id, name)
);

-- Register a file only after it has been uploaded by its authenticated owner.
CREATE OR REPLACE FUNCTION public.register_universe_photo(
  p_universe_id uuid,
  p_storage_path text,
  p_original_filename text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id uuid := auth.uid();
  v_file_size bigint;
  v_mime_type text;
  v_asset_id uuid;
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Giriş yapmanız gerekiyor.' USING errcode = '28000';
  END IF;

  IF p_storage_path IS NULL
    OR cardinality(storage.foldername(p_storage_path)) IS DISTINCT FROM 2
    OR (storage.foldername(p_storage_path))[1] IS DISTINCT FROM v_owner_id::text
    OR (storage.foldername(p_storage_path))[2] IS DISTINCT FROM p_universe_id::text
    OR storage.filename(p_storage_path) !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.jpg$'
  THEN
    RAISE EXCEPTION 'Dosya yolu geçersiz.' USING errcode = '22023';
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

  SELECT
    CASE
      WHEN o.metadata->>'size' ~ '^[0-9]+$'
      THEN (o.metadata->>'size')::bigint
      ELSE 0
    END,
    lower(coalesce(o.metadata->>'mimetype', ''))
  INTO v_file_size, v_mime_type
  FROM storage.objects o
  WHERE o.bucket_id = 'universe-media'
    AND o.name = p_storage_path
    AND o.owner_id = v_owner_id::text;

  IF NOT FOUND OR v_file_size < 1 OR v_file_size > 10485760
     OR v_mime_type <> 'image/jpeg'
  THEN
    RAISE EXCEPTION 'Fotoğraf bulunamadı veya dosya özellikleri geçersiz.' USING errcode = '22023';
  END IF;

  INSERT INTO public.media_assets (
    owner_id, universe_id, bucket_id, storage_path,
    media_kind, mime_type, byte_size, original_filename
  )
  VALUES (
    v_owner_id, p_universe_id, 'universe-media', p_storage_path,
    'photo', 'image/jpeg', v_file_size,
    left(coalesce(p_original_filename, 'photo.jpg'), 255)
  )
  RETURNING id INTO v_asset_id;

  RETURN v_asset_id;
END;
$$;

REVOKE ALL ON FUNCTION public.register_universe_photo(uuid, text, text)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.register_universe_photo(uuid, text, text)
TO authenticated;

-- Attach registered photos to memories in one validated operation.
CREATE OR REPLACE FUNCTION public.attach_universe_photos(
  p_universe_id uuid,
  p_attachments jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id uuid := auth.uid();
  v_item jsonb;
  v_memory_id uuid;
  v_asset_id uuid;
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Giriş yapmanız gerekiyor.' USING errcode = '28000';
  END IF;

  IF jsonb_typeof(p_attachments) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_attachments) > 50
  THEN
    RAISE EXCEPTION 'Fotoğraf listesi geçersiz.' USING errcode = '22023';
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

  FOR v_item IN
    SELECT value FROM jsonb_array_elements(p_attachments)
  LOOP
    IF jsonb_typeof(v_item) IS DISTINCT FROM 'object'
       OR coalesce(v_item->>'memory_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
       OR coalesce(v_item->>'asset_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    THEN
      RAISE EXCEPTION 'Fotoğraf bağlantısı geçersiz.' USING errcode = '22023';
    END IF;

    v_memory_id := (v_item->>'memory_id')::uuid;
    v_asset_id := (v_item->>'asset_id')::uuid;

    IF NOT EXISTS (
      SELECT 1
      FROM public.media_assets ma
      WHERE ma.id = v_asset_id
        AND ma.owner_id = v_owner_id
        AND ma.universe_id = p_universe_id
        AND ma.bucket_id = 'universe-media'
        AND ma.media_kind = 'photo'
        AND ma.mime_type = 'image/jpeg'
    ) THEN
      RAISE EXCEPTION 'Fotoğraf bu evrene ait değil.' USING errcode = '42501';
    END IF;

    UPDATE public.memories
    SET photo_asset_id = v_asset_id
    WHERE id = v_memory_id
      AND universe_id = p_universe_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Anı bulunamadı.' USING errcode = '22023';
    END IF;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.attach_universe_photos(uuid, jsonb)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.attach_universe_photos(uuid, jsonb)
TO authenticated;

-- Resolve a public photo path only when it is attached to an active public universe.
CREATE OR REPLACE FUNCTION public.get_public_universe_media_path(p_asset_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT ma.storage_path
  FROM public.media_assets ma
  JOIN public.memories m
    ON m.photo_asset_id = ma.id
  JOIN public.universes u
    ON u.id = m.universe_id
   AND u.id = ma.universe_id
  WHERE ma.id = p_asset_id
    AND ma.bucket_id = 'universe-media'
    AND ma.media_kind = 'photo'
    AND ma.mime_type = 'image/jpeg'
    AND u.status = 'published'
    AND u.access_mode = 'unlisted'
    AND (u.hosting_expires_at IS NULL OR u.hosting_expires_at > now())
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_public_universe_media_path(uuid)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_public_universe_media_path(uuid)
TO anon, authenticated;

-- Public experience payload exposes only opaque photo asset IDs, never Storage paths.
CREATE OR REPLACE FUNCTION public.get_unlisted_universe_by_slug(p_slug text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'id', u.id,
    'slug', u.slug,
    'experience', u.experience,
    'locale', u.locale,
    'title', u.title,
    'intro_eyebrow', u.intro_eyebrow,
    'intro_line_one', u.intro_line_one,
    'intro_line_two', u.intro_line_two,
    'enter_label', u.enter_label,
    'person_one_label', u.person_one_label,
    'person_two_label', u.person_two_label,
    'meeting_date', u.meeting_date,
    'meeting_caption', u.meeting_caption,
    'memories_label', u.memories_label,
    'scroll_hint', u.scroll_hint,
    'theme', u.theme,
    'comet_duration', u.comet_duration,
    'music_url', u.music_url,
    'music_enabled', u.music_enabled,
    'access_mode', u.access_mode,
    'status', u.status,
    'hosting_expires_at', u.hosting_expires_at,
    'memories', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', m.id,
        'event_date', m.event_date,
        'title', m.title,
        'body', m.body,
        'photo_asset_id', m.photo_asset_id,
        'photo_alt', m.photo_alt,
        'appear_at', m.appear_at,
        'sort_order', m.sort_order
      ) ORDER BY m.sort_order)
      FROM public.memories m
      WHERE m.universe_id = u.id
    ), '[]'::jsonb)
  )
  FROM public.universes u
  WHERE u.slug = p_slug
    AND u.status = 'published'
    AND u.access_mode = 'unlisted'
    AND (u.hosting_expires_at IS NULL OR u.hosting_expires_at > now())
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_unlisted_universe_by_slug(text)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_unlisted_universe_by_slug(text)
TO anon, authenticated;
