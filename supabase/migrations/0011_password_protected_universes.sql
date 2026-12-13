-- 0011: password-protected published universes with short-lived access sessions.
-- Passwords are bcrypt-hashed in PostgreSQL. Raw passwords are never stored.
-- Password media is signed only by the server after the access cookie is verified.

CREATE TABLE IF NOT EXISTS public.universe_access_sessions (
  token_hash text PRIMARY KEY CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  universe_id uuid NOT NULL REFERENCES public.universes(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS universe_access_sessions_universe_expiry_idx
  ON public.universe_access_sessions(universe_id, expires_at);

CREATE TABLE IF NOT EXISTS public.universe_access_attempts (
  universe_id uuid NOT NULL REFERENCES public.universes(id) ON DELETE CASCADE,
  ip_hash text NOT NULL CHECK (ip_hash ~ '^[a-f0-9]{64}$'),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  window_started_at timestamptz NOT NULL DEFAULT now(),
  blocked_until timestamptz,
  PRIMARY KEY (universe_id, ip_hash)
);

ALTER TABLE public.universe_access_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.universe_access_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.universe_access_sessions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.universe_access_attempts FROM PUBLIC, anon, authenticated;

-- Password-management RPCs are owner-only.
CREATE OR REPLACE FUNCTION public.get_universe_password_status(p_universe_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id uuid := auth.uid();
BEGIN
  IF v_owner_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.universes u
    WHERE u.id = p_universe_id AND u.owner_id = v_owner_id
  ) THEN
    RAISE EXCEPTION 'Evren bulunamadı veya erişim izniniz yok.' USING errcode = '42501';
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.universe_access_secrets s
    WHERE s.universe_id = p_universe_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.clear_universe_password(p_universe_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id uuid := auth.uid();
  v_access_mode text;
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Giriş yapmanız gerekiyor.' USING errcode = '28000';
  END IF;

  SELECT u.access_mode INTO v_access_mode
  FROM public.universes u
  WHERE u.id = p_universe_id AND u.owner_id = v_owner_id
  FOR UPDATE;

  IF NOT FOUND OR v_access_mode <> 'unlisted' THEN
    RAISE EXCEPTION 'Şifre yalnızca bağlantı erişimi seçiliyken kaldırılabilir.' USING errcode = '42501';
  END IF;

  DELETE FROM public.universe_access_sessions WHERE universe_id = p_universe_id;
  DELETE FROM public.universe_access_secrets WHERE universe_id = p_universe_id;
END;
$$;

-- The pgcrypto extension may live in either public or extensions on Supabase.
-- Resolve its actual schema before creating functions which use bcrypt.
DO $migration$
DECLARE
  v_crypto_schema text;
BEGIN
  SELECT n.nspname
    INTO v_crypto_schema
  FROM pg_catalog.pg_extension e
  JOIN pg_catalog.pg_namespace n ON n.oid = e.extnamespace
  WHERE e.extname = 'pgcrypto';

  IF v_crypto_schema IS NULL THEN
    RAISE EXCEPTION 'pgcrypto extension is required for password protection.';
  END IF;

  EXECUTE format($ddl$
    CREATE OR REPLACE FUNCTION public.set_universe_password(
      p_universe_id uuid,
      p_password text
    )
    RETURNS void
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = ''
    AS $body$
    DECLARE
      v_owner_id uuid := auth.uid();
      v_access_mode text;
      v_password_hash text;
    BEGIN
      IF v_owner_id IS NULL THEN
        RAISE EXCEPTION 'Giriş yapmanız gerekiyor.' USING errcode = '28000';
      END IF;

      IF p_password IS NULL
         OR char_length(p_password) < 8
         OR octet_length(p_password) > 72
         OR length(btrim(p_password)) = 0 THEN
        RAISE EXCEPTION 'Şifre en az 8 karakter olmalı ve en fazla 72 bayt olmalıdır.' USING errcode = '22023';
      END IF;

      SELECT u.access_mode INTO v_access_mode
      FROM public.universes u
      WHERE u.id = p_universe_id
        AND u.owner_id = v_owner_id
        AND u.status IN ('draft', 'published')
      FOR UPDATE;

      IF NOT FOUND OR v_access_mode <> 'password' THEN
        RAISE EXCEPTION 'Şifre ayarlanacak evren bulunamadı.' USING errcode = '42501';
      END IF;

      v_password_hash := %I.crypt(p_password, %I.gen_salt('bf', 12));

      INSERT INTO public.universe_access_secrets(universe_id, password_hash, updated_at)
      VALUES (p_universe_id, v_password_hash, now())
      ON CONFLICT (universe_id) DO UPDATE
        SET password_hash = EXCLUDED.password_hash,
            updated_at = now();

      -- Changing the password invalidates all existing visitor sessions.
      DELETE FROM public.universe_access_sessions WHERE universe_id = p_universe_id;
    END;
    $body$;
  $ddl$, v_crypto_schema, v_crypto_schema);

  EXECUTE format($ddl$
    CREATE OR REPLACE FUNCTION public.verify_universe_password(
      p_public_slug text,
      p_password text,
      p_session_token_hash text,
      p_ip_hash text
    )
    RETURNS boolean
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = ''
    AS $body$
    DECLARE
      v_universe_id uuid;
      v_password_hash text;
      v_attempt_count integer;
      v_window_started_at timestamptz;
      v_blocked_until timestamptz;
    BEGIN
      IF p_password IS NULL
         OR char_length(p_password) < 8
         OR octet_length(p_password) > 72
         OR coalesce(p_session_token_hash, '') !~ '^[a-f0-9]{64}$'
         OR coalesce(p_ip_hash, '') !~ '^[a-f0-9]{64}$' THEN
        RETURN false;
      END IF;

      SELECT u.id INTO v_universe_id
      FROM public.universes u
      WHERE u.public_slug = p_public_slug
        AND u.status = 'published'
        AND u.access_mode = 'password'
        AND (u.hosting_expires_at IS NULL OR u.hosting_expires_at > now())
      LIMIT 1;

      IF v_universe_id IS NULL THEN
        RETURN false;
      END IF;

      INSERT INTO public.universe_access_attempts(universe_id, ip_hash)
      VALUES (v_universe_id, p_ip_hash)
      ON CONFLICT (universe_id, ip_hash) DO NOTHING;

      SELECT a.attempt_count, a.window_started_at, a.blocked_until
        INTO v_attempt_count, v_window_started_at, v_blocked_until
      FROM public.universe_access_attempts a
      WHERE a.universe_id = v_universe_id AND a.ip_hash = p_ip_hash
      FOR UPDATE;

      IF v_blocked_until IS NOT NULL AND v_blocked_until > now() THEN
        RETURN false;
      END IF;

      IF v_window_started_at < now() - interval '15 minutes' THEN
        UPDATE public.universe_access_attempts
        SET attempt_count = 0, window_started_at = now(), blocked_until = NULL
        WHERE universe_id = v_universe_id AND ip_hash = p_ip_hash;
        v_attempt_count := 0;
      END IF;

      SELECT s.password_hash INTO v_password_hash
      FROM public.universe_access_secrets s
      WHERE s.universe_id = v_universe_id;

      IF v_password_hash IS NULL OR %I.crypt(p_password, v_password_hash) <> v_password_hash THEN
        UPDATE public.universe_access_attempts
        SET attempt_count = v_attempt_count + 1,
            blocked_until = CASE
              WHEN v_attempt_count + 1 >= 10 THEN now() + interval '15 minutes'
              ELSE NULL
            END
        WHERE universe_id = v_universe_id AND ip_hash = p_ip_hash;
        RETURN false;
      END IF;

      DELETE FROM public.universe_access_attempts
      WHERE universe_id = v_universe_id AND ip_hash = p_ip_hash;

      DELETE FROM public.universe_access_sessions
      WHERE expires_at < now() - interval '1 day';
      DELETE FROM public.universe_access_attempts
      WHERE window_started_at < now() - interval '1 day';

      INSERT INTO public.universe_access_sessions(token_hash, universe_id, expires_at)
      VALUES (p_session_token_hash, v_universe_id, now() + interval '1 hour')
      ON CONFLICT (token_hash) DO UPDATE
        SET universe_id = EXCLUDED.universe_id,
            expires_at = EXCLUDED.expires_at;

      RETURN true;
    END;
    $body$;
  $ddl$, v_crypto_schema);
END;
$migration$;

-- Public gate check reveals only whether this exact published link requires a password.
CREATE OR REPLACE FUNCTION public.is_password_protected_universe(p_public_slug text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.universes u
    JOIN public.universe_access_secrets s ON s.universe_id = u.id
    WHERE u.public_slug = p_public_slug
      AND u.status = 'published'
      AND u.access_mode = 'password'
      AND (u.hosting_expires_at IS NULL OR u.hosting_expires_at > now())
  );
$$;

-- Return the universe only for unlisted links or a currently valid password session.
CREATE OR REPLACE FUNCTION public.get_universe_by_slug(
  p_slug text,
  p_session_token_hash text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'id', u.id,
    'slug', u.public_slug,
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
  WHERE u.public_slug = p_slug
    AND u.status = 'published'
    AND (u.hosting_expires_at IS NULL OR u.hosting_expires_at > now())
    AND (
      u.access_mode = 'unlisted'
      OR (
        u.access_mode = 'password'
        AND p_session_token_hash IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM public.universe_access_sessions s
          WHERE s.universe_id = u.id
            AND s.token_hash = p_session_token_hash
            AND s.expires_at > now()
        )
      )
    )
  LIMIT 1;
$$;

-- Resolve a protected photo only for a matching slug and a valid session.
CREATE OR REPLACE FUNCTION public.get_password_universe_media_path(
  p_asset_id uuid,
  p_public_slug text,
  p_session_token_hash text
)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT ma.storage_path
  FROM public.media_assets ma
  JOIN public.memories m ON m.photo_asset_id = ma.id
  JOIN public.universes u ON u.id = m.universe_id AND u.id = ma.universe_id
  JOIN public.universe_access_sessions s ON s.universe_id = u.id
  WHERE ma.id = p_asset_id
    AND ma.bucket_id = 'universe-media'
    AND ma.media_kind = 'photo'
    AND ma.mime_type = 'image/jpeg'
    AND u.public_slug = p_public_slug
    AND u.status = 'published'
    AND u.access_mode = 'password'
    AND (u.hosting_expires_at IS NULL OR u.hosting_expires_at > now())
    AND s.token_hash = p_session_token_hash
    AND s.expires_at > now()
  LIMIT 1;
$$;

-- Expand the validated save RPC to accept the password access mode; the secret is set
-- separately through an owner-only RPC and is never accepted in the generic payload.
DO $migration$
DECLARE
  v_definition text;
  v_updated text;
  v_old text := 'v_access_mode <> ''unlisted''';
BEGIN
  v_definition := pg_catalog.pg_get_functiondef('public.save_universe_draft(uuid,jsonb,jsonb)'::regprocedure);
  IF (length(v_definition) - length(replace(v_definition, v_old, ''))) / length(v_old) <> 1 THEN
    RAISE EXCEPTION 'save_universe_draft access-mode guard did not match exactly once.';
  END IF;
  v_updated := replace(v_definition, v_old, 'v_access_mode NOT IN (''unlisted'', ''password'')');
  EXECUTE v_updated;
END;
$migration$;

-- Revoke already-issued visitor sessions when an owner unpublishes the universe.
DO $migration$
DECLARE
  v_definition text;
  v_updated text;
  v_old text := $find$
  if not found then
    raise exception 'Yayındaki evren bulunamadı veya erişim izniniz yok.' using errcode = '42501';
  end if;
$find$;
BEGIN
  v_definition := pg_catalog.pg_get_functiondef('public.unpublish_universe(uuid)'::regprocedure);

  IF (length(v_definition) - length(replace(v_definition, v_old, ''))) / length(v_old) <> 1 THEN
    RAISE EXCEPTION 'unpublish_universe session guard did not match exactly once.';
  END IF;

  v_updated := replace(
    v_definition,
    v_old,
    v_old || E'\n  delete from public.universe_access_sessions where universe_id = p_universe_id;\n'
  );
  EXECUTE v_updated;
END;
$migration$;

-- Permit publishing only when a password hash has been configured.
DO $migration$
DECLARE
  v_definition text;
  v_updated text;
  v_old text := 'if v_row.access_mode <> ''unlisted'' then';
  v_title_guard text := 'if length(trim(v_row.title)) = 0 then';
BEGIN
  v_definition := pg_catalog.pg_get_functiondef('public.publish_universe(uuid)'::regprocedure);

  IF (length(v_definition) - length(replace(v_definition, v_old, ''))) / length(v_old) <> 1 THEN
    RAISE EXCEPTION 'publish_universe access-mode guard did not match exactly once.';
  END IF;

  v_updated := replace(
    v_definition,
    v_old,
    'if v_row.access_mode not in (''unlisted'', ''password'') then'
  );

  IF (length(v_updated) - length(replace(v_updated, v_title_guard, ''))) / length(v_title_guard) <> 1 THEN
    RAISE EXCEPTION 'publish_universe title guard did not match exactly once.';
  END IF;

  v_updated := replace(
    v_updated,
    v_title_guard,
    'if v_row.access_mode = ''password'' and not exists (
    select 1 from public.universe_access_secrets s where s.universe_id = p_universe_id
  ) then
    raise exception ''Önce evren şifresini belirleyin.'' using errcode = ''22023'';
  end if;
  ' || v_title_guard
  );

  EXECUTE v_updated;
END;
$migration$;

REVOKE ALL ON FUNCTION public.get_universe_password_status(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_universe_password_status(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.clear_universe_password(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.clear_universe_password(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.set_universe_password(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_universe_password(uuid,text) TO authenticated;

REVOKE ALL ON FUNCTION public.verify_universe_password(text,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_universe_password(text,text,text,text) TO service_role;

REVOKE ALL ON FUNCTION public.is_password_protected_universe(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_password_protected_universe(text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_universe_by_slug(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_universe_by_slug(text,text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_password_universe_media_path(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_password_universe_media_path(uuid,text,text) TO anon, authenticated;
