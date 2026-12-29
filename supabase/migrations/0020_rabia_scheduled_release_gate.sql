-- Scheduled release for Rabia:
-- a valid early password session may reveal the countdown, but not the gift payload.
CREATE OR REPLACE FUNCTION public.has_universe_password_access(
  p_public_slug text,
  p_session_token_hash text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.universes u
    JOIN public.universe_access_sessions s ON s.universe_id = u.id
    WHERE u.public_slug = p_public_slug
      AND u.status = 'published'
      AND u.access_mode = 'password'
      AND s.token_hash = p_session_token_hash
      AND s.expires_at > now()
      AND (u.hosting_expires_at IS NULL OR u.hosting_expires_at > now())
      AND (u.link_expires_at IS NULL OR u.link_expires_at > now())
  );
$function$;

REVOKE ALL ON FUNCTION public.has_universe_password_access(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_universe_password_access(text, text) TO anon, authenticated;

-- Keep Rabia's visitor session alive through the scheduled midnight release;
-- all other password-protected universes retain the one-hour default.
CREATE OR REPLACE FUNCTION public.verify_universe_password(
  p_public_slug text,
  p_password text,
  p_session_token_hash text,
  p_ip_hash text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_universe_id uuid;
  v_password_hash text;
  v_attempt_count integer;
  v_window_started_at timestamptz;
  v_blocked_until timestamptz;
  v_session_ttl interval;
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
  WHERE a.universe_id = v_universe_id
    AND a.ip_hash = p_ip_hash
  FOR UPDATE;

  IF v_blocked_until IS NOT NULL AND v_blocked_until > now() THEN
    RETURN false;
  END IF;

  IF v_window_started_at < now() - interval '15 minutes' THEN
    UPDATE public.universe_access_attempts
    SET attempt_count = 0,
        window_started_at = now(),
        blocked_until = NULL
    WHERE universe_id = v_universe_id
      AND ip_hash = p_ip_hash;
    v_attempt_count := 0;
  END IF;

  SELECT s.password_hash INTO v_password_hash
  FROM public.universe_access_secrets s
  WHERE s.universe_id = v_universe_id;

  IF v_password_hash IS NULL
     OR extensions.crypt(p_password, v_password_hash) <> v_password_hash THEN
    UPDATE public.universe_access_attempts
    SET attempt_count = v_attempt_count + 1,
        blocked_until = CASE
          WHEN v_attempt_count + 1 >= 10 THEN now() + interval '15 minutes'
          ELSE NULL
        END
    WHERE universe_id = v_universe_id
      AND ip_hash = p_ip_hash;
    RETURN false;
  END IF;

  DELETE FROM public.universe_access_attempts
  WHERE universe_id = v_universe_id
    AND ip_hash = p_ip_hash;

  DELETE FROM public.universe_access_sessions
  WHERE expires_at < now() - interval '1 day';

  DELETE FROM public.universe_access_attempts
  WHERE window_started_at < now() - interval '1 day';

  v_session_ttl := CASE
    WHEN p_public_slug = 'demo-journal' THEN interval '24 hours'
    ELSE interval '1 hour'
  END;

  INSERT INTO public.universe_access_sessions(token_hash, universe_id, expires_at)
  VALUES (p_session_token_hash, v_universe_id, now() + v_session_ttl)
  ON CONFLICT (token_hash) DO UPDATE
    SET universe_id = EXCLUDED.universe_id,
        expires_at = EXCLUDED.expires_at;

  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.verify_universe_password(text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_universe_password(text, text, text, text) TO service_role;

-- The published Rabia row is scheduled in the production database separately
-- at 2026-12-30 00:00 Europe/Istanbul. Payload and media RPCs enforce release_at.
