-- Project Universe 0015: Cosmic Timeline interactive reunion, historical sky and time capsule.
-- Run once after 0014_birthday_content_and_save.sql.
BEGIN;

ALTER TABLE public.universes
  ADD COLUMN IF NOT EXISTS cosmic_merge_message text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS sky_event_at timestamptz,
  ADD COLUMN IF NOT EXISTS sky_location text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS sky_latitude double precision,
  ADD COLUMN IF NOT EXISTS sky_longitude double precision,
  ADD COLUMN IF NOT EXISTS capsule_title text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS capsule_message text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS capsule_unlock_at timestamptz;

DO $constraints$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'universes_sky_latitude_check' AND conrelid = 'public.universes'::regclass) THEN
    ALTER TABLE public.universes ADD CONSTRAINT universes_sky_latitude_check CHECK (sky_latitude IS NULL OR sky_latitude BETWEEN -90 AND 90);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'universes_sky_longitude_check' AND conrelid = 'public.universes'::regclass) THEN
    ALTER TABLE public.universes ADD CONSTRAINT universes_sky_longitude_check CHECK (sky_longitude IS NULL OR sky_longitude BETWEEN -180 AND 180);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'universes_sky_coordinates_pair_check' AND conrelid = 'public.universes'::regclass) THEN
    ALTER TABLE public.universes ADD CONSTRAINT universes_sky_coordinates_pair_check CHECK ((sky_latitude IS NULL AND sky_longitude IS NULL) OR (sky_latitude IS NOT NULL AND sky_longitude IS NOT NULL));
  END IF;
END;
$constraints$;

-- Customer content can only be written by its owner while the universe is still a draft.
CREATE OR REPLACE FUNCTION public.save_cosmic_features(
  p_universe_id uuid,
  p_cosmic_merge_message text,
  p_sky_event_at timestamptz,
  p_sky_location text,
  p_sky_latitude double precision,
  p_sky_longitude double precision,
  p_capsule_title text,
  p_capsule_message text,
  p_capsule_unlock_at timestamptz
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id uuid := auth.uid();
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Giriş yapmanız gerekiyor.' USING errcode = '28000';
  END IF;
  IF pg_catalog.length(coalesce(p_cosmic_merge_message, '')) > 500 THEN
    RAISE EXCEPTION 'Birleşme mesajı en fazla 500 karakter olabilir.' USING errcode = '22023';
  END IF;
  IF pg_catalog.length(coalesce(p_sky_location, '')) > 120 THEN
    RAISE EXCEPTION 'Şehir adı en fazla 120 karakter olabilir.' USING errcode = '22023';
  END IF;
  IF (p_sky_latitude IS NULL) <> (p_sky_longitude IS NULL) THEN
    RAISE EXCEPTION 'Gökyüzü hesabı için enlem ve boylam birlikte girilmeli.' USING errcode = '22023';
  END IF;
  IF p_sky_latitude IS NOT NULL AND (p_sky_latitude < -90 OR p_sky_latitude > 90 OR p_sky_longitude < -180 OR p_sky_longitude > 180) THEN
    RAISE EXCEPTION 'Gökyüzü koordinatları geçersiz.' USING errcode = '22023';
  END IF;
  IF pg_catalog.length(coalesce(p_capsule_title, '')) > 120 THEN
    RAISE EXCEPTION 'Zaman kapsülü başlığı en fazla 120 karakter olabilir.' USING errcode = '22023';
  END IF;
  IF pg_catalog.length(coalesce(p_capsule_message, '')) > 4000 THEN
    RAISE EXCEPTION 'Zaman kapsülü mesajı en fazla 4000 karakter olabilir.' USING errcode = '22023';
  END IF;
  IF p_capsule_unlock_at IS NOT NULL AND pg_catalog.length(pg_catalog.btrim(coalesce(p_capsule_message, ''))) = 0 THEN
    RAISE EXCEPTION 'Açılma tarihi belirlenen kapsüle bir mesaj yazmalısınız.' USING errcode = '22023';
  END IF;

  UPDATE public.universes
  SET cosmic_merge_message = coalesce(p_cosmic_merge_message, ''),
      sky_event_at = p_sky_event_at,
      sky_location = coalesce(p_sky_location, ''),
      sky_latitude = p_sky_latitude,
      sky_longitude = p_sky_longitude,
      capsule_title = coalesce(p_capsule_title, ''),
      capsule_message = coalesce(p_capsule_message, ''),
      capsule_unlock_at = p_capsule_unlock_at
  WHERE id = p_universe_id
    AND owner_id = v_owner_id
    AND status = 'draft';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Taslak bulunamadı veya düzenleme yetkiniz yok.' USING errcode = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.save_cosmic_features(uuid, text, timestamptz, text, double precision, double precision, text, text, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_cosmic_features(uuid, text, timestamptz, text, double precision, double precision, text, text, timestamptz) TO authenticated;

-- Extend the narrow public JSON read functions. A locked capsule's private body is
-- deliberately returned as NULL until its release time; it cannot be read early
-- from the anonymous RPC response.
DO $read_functions$
DECLARE
  v_signature text;
  v_definition text;
  v_anchor text := '''birthday_letter'', u.birthday_letter,';
  v_marker text := '''cosmic_merge_message'', u.cosmic_merge_message,';
  v_replacement text := v_anchor || E'\n    ''cosmic_merge_message'', u.cosmic_merge_message,\n    ''sky_event_at'', u.sky_event_at,\n    ''sky_location'', u.sky_location,\n    ''sky_latitude'', u.sky_latitude,\n    ''sky_longitude'', u.sky_longitude,\n    ''capsule_title'', u.capsule_title,\n    ''capsule_message'', CASE WHEN u.capsule_unlock_at IS NULL OR u.capsule_unlock_at <= now() THEN u.capsule_message ELSE NULL END,\n    ''capsule_unlock_at'', u.capsule_unlock_at,';
  v_signatures text[] := ARRAY[
    'public.get_unlisted_universe_by_slug(text)',
    'public.get_universe_by_slug(text,text)'
  ];
  v_found integer := 0;
BEGIN
  FOREACH v_signature IN ARRAY v_signatures LOOP
    IF pg_catalog.to_regprocedure(v_signature) IS NULL THEN
      CONTINUE;
    END IF;
    v_found := v_found + 1;
    v_definition := pg_catalog.pg_get_functiondef(v_signature::regprocedure);
    IF pg_catalog.strpos(v_definition, v_marker) > 0 THEN
      RAISE NOTICE '% already returns Cosmic Timeline feature fields.', v_signature;
    ELSE
      IF (pg_catalog.length(v_definition) - pg_catalog.length(pg_catalog.replace(v_definition, v_anchor, ''))) / pg_catalog.length(v_anchor) <> 1 THEN
        RAISE EXCEPTION 'Could not find exactly one birthday_letter JSON field in %; no read function change was applied.', v_signature;
      END IF;
      v_definition := pg_catalog.replace(v_definition, v_anchor, v_replacement);
      EXECUTE v_definition;
    END IF;
  END LOOP;
  IF v_found = 0 THEN
    RAISE EXCEPTION 'No supported public universe read function was found.';
  END IF;
END;
$read_functions$;

COMMIT;