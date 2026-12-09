-- Preserve photo_asset_id when an existing memory is edited.
-- All memory writes remain inside the validated SECURITY DEFINER RPC.

CREATE OR REPLACE FUNCTION public.save_universe_draft(
  p_universe_id uuid,
  p_universe_data jsonb,
  p_memories jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id uuid := auth.uid();
  v_universe_id uuid;
  v_slug text;
  v_experience text;
  v_locale text;
  v_access_mode text;
  v_theme jsonb;
  v_music_url text;
  v_comet_duration numeric;
  v_draft_hosting_days integer;
  v_memory jsonb;
  v_memory_index integer := 0;
  v_appear_at numeric;
  v_sort_order integer;
  v_memory_id uuid;
  v_memory_ids uuid[] := ARRAY[]::uuid[];
  v_rows integer;
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Giriş yapmanız gerekiyor.' USING errcode = '28000';
  END IF;

  IF jsonb_typeof(p_universe_data) IS DISTINCT FROM 'object'
     OR jsonb_typeof(p_memories) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Evren veya anı bilgileri geçersiz.' USING errcode = '22023';
  END IF;

  IF jsonb_array_length(p_memories) > 50 THEN
    RAISE EXCEPTION 'Bir evrene en fazla 50 anı eklenebilir.' USING errcode = '22023';
  END IF;

  -- Validate all memory IDs before changing existing rows.
  FOR v_memory IN SELECT value FROM jsonb_array_elements(p_memories)
  LOOP
    IF jsonb_typeof(v_memory) IS DISTINCT FROM 'object'
       OR coalesce(v_memory->>'id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    THEN
      RAISE EXCEPTION 'Anı kimliği geçersiz.' USING errcode = '22023';
    END IF;

    v_memory_id := (v_memory->>'id')::uuid;

    IF v_memory_id = ANY(v_memory_ids) THEN
      RAISE EXCEPTION 'Anı kimlikleri tekrarlanamaz.' USING errcode = '22023';
    END IF;

    v_memory_ids := array_append(v_memory_ids, v_memory_id);
  END LOOP;

  v_slug := lower(trim(coalesce(p_universe_data->>'slug', '')));
  v_experience := coalesce(p_universe_data->>'experience', 'cosmic-timeline');
  v_locale := coalesce(p_universe_data->>'locale', 'tr');
  v_access_mode := coalesce(p_universe_data->>'access_mode', 'unlisted');
  v_theme := p_universe_data->'theme';
  v_music_url := nullif(trim(coalesce(p_universe_data->>'music_url', '')), '');
  v_comet_duration := coalesce(nullif(p_universe_data->>'comet_duration', '')::numeric, 18);
  v_draft_hosting_days := coalesce(nullif(p_universe_data->>'draft_hosting_days', '')::integer, 365);

  IF v_slug !~ '^[a-z0-9][a-z0-9-]{2,48}$' THEN
    RAISE EXCEPTION 'Bağlantı adı geçersiz.' USING errcode = '22023';
  END IF;

  IF length(trim(coalesce(p_universe_data->>'title', ''))) = 0
     OR length(trim(coalesce(p_universe_data->>'title', ''))) > 70 THEN
    RAISE EXCEPTION 'Sayfa başlığı geçersiz.' USING errcode = '22023';
  END IF;

  IF v_experience NOT IN ('cosmic-timeline', 'cinematic-story', 'memory-journal')
     OR v_locale NOT IN ('tr', 'en')
     OR v_access_mode <> 'unlisted' THEN
    RAISE EXCEPTION 'Tasarım, dil veya erişim seçimi geçersiz.' USING errcode = '22023';
  END IF;

  IF jsonb_typeof(v_theme) IS DISTINCT FROM 'object'
     OR pg_catalog.pg_column_size(v_theme) > 4096 THEN
    RAISE EXCEPTION 'Renk teması geçersiz.' USING errcode = '22023';
  END IF;

  IF v_comet_duration < 3 OR v_comet_duration > 180
     OR v_draft_hosting_days NOT IN (90, 180, 365, 730, 1095) THEN
    RAISE EXCEPTION 'Süre ayarları geçersiz.' USING errcode = '22023';
  END IF;

  IF v_music_url IS NOT NULL
     AND (length(v_music_url) > 2000 OR v_music_url !~ '^https://') THEN
    RAISE EXCEPTION 'Müzik bağlantısı geçersiz.' USING errcode = '22023';
  END IF;

  IF p_universe_id IS NULL THEN
    INSERT INTO public.universes (
      owner_id, slug, experience, locale, title,
      intro_eyebrow, intro_line_one, intro_line_two, enter_label,
      person_one_label, person_two_label, meeting_date, meeting_caption,
      memories_label, scroll_hint, theme, comet_duration,
      music_enabled, music_url, access_mode, draft_hosting_days
    ) VALUES (
      v_owner_id,
      v_slug,
      v_experience,
      v_locale,
      trim(p_universe_data->>'title'),
      left(coalesce(p_universe_data->>'intro_eyebrow', ''), 80),
      left(coalesce(p_universe_data->>'intro_line_one', ''), 55),
      left(coalesce(p_universe_data->>'intro_line_two', ''), 55),
      left(coalesce(p_universe_data->>'enter_label', 'Evrenimize gir'), 45),
      left(coalesce(p_universe_data->>'person_one_label', 'SEN'), 18),
      left(coalesce(p_universe_data->>'person_two_label', 'O'), 18),
      left(coalesce(p_universe_data->>'meeting_date', ''), 35),
      left(coalesce(p_universe_data->>'meeting_caption', ''), 85),
      left(coalesce(p_universe_data->>'memories_label', 'HİKÂYEMİZDEN ANLAR'), 80),
      left(coalesce(p_universe_data->>'scroll_hint', ''), 120),
      v_theme,
      v_comet_duration,
      coalesce((p_universe_data->>'music_enabled')::boolean, false),
      v_music_url,
      v_access_mode,
      v_draft_hosting_days
    )
    RETURNING id INTO v_universe_id;
  ELSE
    UPDATE public.universes SET
      slug = v_slug,
      experience = v_experience,
      locale = v_locale,
      title = trim(p_universe_data->>'title'),
      intro_eyebrow = left(coalesce(p_universe_data->>'intro_eyebrow', ''), 80),
      intro_line_one = left(coalesce(p_universe_data->>'intro_line_one', ''), 55),
      intro_line_two = left(coalesce(p_universe_data->>'intro_line_two', ''), 55),
      enter_label = left(coalesce(p_universe_data->>'enter_label', 'Evrenimize gir'), 45),
      person_one_label = left(coalesce(p_universe_data->>'person_one_label', 'SEN'), 18),
      person_two_label = left(coalesce(p_universe_data->>'person_two_label', 'O'), 18),
      meeting_date = left(coalesce(p_universe_data->>'meeting_date', ''), 35),
      meeting_caption = left(coalesce(p_universe_data->>'meeting_caption', ''), 85),
      memories_label = left(coalesce(p_universe_data->>'memories_label', 'HİKÂYEMİZDEN ANLAR'), 80),
      scroll_hint = left(coalesce(p_universe_data->>'scroll_hint', ''), 120),
      theme = v_theme,
      comet_duration = v_comet_duration,
      music_enabled = coalesce((p_universe_data->>'music_enabled')::boolean, false),
      music_url = v_music_url,
      access_mode = v_access_mode,
      draft_hosting_days = v_draft_hosting_days
    WHERE id = p_universe_id
      AND owner_id = v_owner_id
      AND status = 'draft'
    RETURNING id INTO v_universe_id;

    IF v_universe_id IS NULL THEN
      RAISE EXCEPTION 'Taslak bulunamadı veya düzenleme yetkiniz yok.' USING errcode = '42501';
    END IF;
  END IF;

  -- Remove only memories deleted by the owner.
  DELETE FROM public.memories
  WHERE universe_id = v_universe_id
    AND NOT (id = ANY(v_memory_ids));

  -- Update existing rows without overwriting photo_asset_id.
  FOR v_memory IN SELECT value FROM jsonb_array_elements(p_memories)
  LOOP
    v_memory_index := v_memory_index + 1;
    v_memory_id := (v_memory->>'id')::uuid;
    v_appear_at := coalesce(nullif(v_memory->>'appear_at', '')::numeric, 0);
    v_sort_order := coalesce(nullif(v_memory->>'sort_order', '')::integer, v_memory_index);

    IF v_appear_at < 0 OR v_appear_at > 3600
       OR v_sort_order < 1 OR v_sort_order > 50 THEN
      RAISE EXCEPTION 'Anı zaman veya sıralama değeri geçersiz.' USING errcode = '22023';
    END IF;

    INSERT INTO public.memories AS existing (
      id, universe_id, event_date, title, body, photo_alt, appear_at, sort_order
    ) VALUES (
      v_memory_id,
      v_universe_id,
      coalesce(left(v_memory->>'event_date', 40), ''),
      coalesce(left(v_memory->>'title', 70), 'Yeni anı'),
      coalesce(left(v_memory->>'body', 700), ''),
      nullif(left(coalesce(v_memory->>'photo_alt', ''), 140), ''),
      v_appear_at,
      v_sort_order
    )
    ON CONFLICT (id) DO UPDATE SET
      event_date = EXCLUDED.event_date,
      title = EXCLUDED.title,
      body = EXCLUDED.body,
      photo_alt = EXCLUDED.photo_alt,
      appear_at = EXCLUDED.appear_at,
      sort_order = EXCLUDED.sort_order
    WHERE existing.universe_id = EXCLUDED.universe_id;

    GET DIAGNOSTICS v_rows = ROW_COUNT;

    IF v_rows = 0 THEN
      RAISE EXCEPTION 'Anı başka bir evrene ait.' USING errcode = '42501';
    END IF;
  END LOOP;

  RETURN v_universe_id;

EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'Bu bağlantı adı başka bir evrende kullanılıyor.' USING errcode = '23505';
END;
$$;

REVOKE ALL ON FUNCTION public.save_universe_draft(uuid, jsonb, jsonb)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.save_universe_draft(uuid, jsonb, jsonb)
TO authenticated;


-- Allow the owner to attach or detach a registered photo for each memory.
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
  v_asset_text text;
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Giriş yapmanız gerekiyor.' USING errcode = '28000';
  END IF;

  IF jsonb_typeof(p_attachments) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_attachments) > 50 THEN
    RAISE EXCEPTION 'Fotoğraf listesi geçersiz.' USING errcode = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.universes u
    WHERE u.id = p_universe_id
      AND u.owner_id = v_owner_id
      AND u.status = 'draft'
  ) THEN
    RAISE EXCEPTION 'Taslak bulunamadı veya erişim izniniz yok.' USING errcode = '42501';
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_attachments)
  LOOP
    IF jsonb_typeof(v_item) IS DISTINCT FROM 'object'
       OR coalesce(v_item->>'memory_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN
      RAISE EXCEPTION 'Fotoğraf bağlantısı geçersiz.' USING errcode = '22023';
    END IF;

    v_memory_id := (v_item->>'memory_id')::uuid;
    v_asset_text := nullif(v_item->>'asset_id', '');

    IF NOT EXISTS (
      SELECT 1 FROM public.memories m
      WHERE m.id = v_memory_id
        AND m.universe_id = p_universe_id
    ) THEN
      RAISE EXCEPTION 'Anı bulunamadı.' USING errcode = '22023';
    END IF;

    IF v_asset_text IS NULL THEN
      UPDATE public.memories
      SET photo_asset_id = NULL
      WHERE id = v_memory_id AND universe_id = p_universe_id;
    ELSE
      IF v_asset_text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN
        RAISE EXCEPTION 'Fotoğraf kimliği geçersiz.' USING errcode = '22023';
      END IF;

      v_asset_id := v_asset_text::uuid;

      IF NOT EXISTS (
        SELECT 1 FROM public.media_assets ma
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
      WHERE id = v_memory_id AND universe_id = p_universe_id;
    END IF;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.attach_universe_photos(uuid, jsonb)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.attach_universe_photos(uuid, jsonb)
TO authenticated;
