-- Project Universe V2.1
-- Scheduled delivery, sealed/riddle opening, recipient replies, link expiry,
-- archive/duplicate support and recoverable content revisions.
-- Apply once after 0016. Existing published links and content remain unchanged.
BEGIN;

ALTER TABLE public.universes
  ADD COLUMN IF NOT EXISTS release_at timestamptz,
  ADD COLUMN IF NOT EXISTS opening_mode text NOT NULL DEFAULT 'direct',
  ADD COLUMN IF NOT EXISTS opening_title text NOT NULL DEFAULT 'Sana küçük bir sürprizim var',
  ADD COLUMN IF NOT EXISTS opening_message text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS welcome_message text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS opening_question text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS opening_hint text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS recipient_replies_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS recipient_reply_prompt text NOT NULL DEFAULT 'Bu küçük evren sende nasıl bir his bıraktı?',
  ADD COLUMN IF NOT EXISTS link_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS public_link_rotated_at timestamptz;

ALTER TABLE public.universes DROP CONSTRAINT IF EXISTS universes_opening_mode_check;
ALTER TABLE public.universes ADD CONSTRAINT universes_opening_mode_check
  CHECK (opening_mode IN ('direct', 'sealed', 'riddle'));
ALTER TABLE public.universes DROP CONSTRAINT IF EXISTS universes_opening_text_limits;
ALTER TABLE public.universes ADD CONSTRAINT universes_opening_text_limits
  CHECK (
    char_length(opening_title) <= 120
    AND char_length(opening_message) <= 1200
    AND char_length(welcome_message) <= 600
    AND char_length(opening_question) <= 240
    AND char_length(opening_hint) <= 240
    AND char_length(recipient_reply_prompt) <= 240
  );
CREATE INDEX IF NOT EXISTS universes_release_at_idx
  ON public.universes(release_at) WHERE status = 'published';

CREATE TABLE IF NOT EXISTS public.universe_opening_secrets (
  universe_id uuid PRIMARY KEY REFERENCES public.universes(id) ON DELETE CASCADE,
  answer_hash text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.universe_opening_sessions (
  token_hash text PRIMARY KEY CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  universe_id uuid NOT NULL REFERENCES public.universes(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS universe_opening_sessions_expiry_idx
  ON public.universe_opening_sessions(universe_id, expires_at);
CREATE TABLE IF NOT EXISTS public.universe_opening_attempts (
  universe_id uuid NOT NULL REFERENCES public.universes(id) ON DELETE CASCADE,
  ip_hash text NOT NULL CHECK (ip_hash ~ '^[a-f0-9]{64}$'),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  window_started_at timestamptz NOT NULL DEFAULT now(),
  blocked_until timestamptz,
  PRIMARY KEY (universe_id, ip_hash)
);

CREATE TABLE IF NOT EXISTS public.universe_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  universe_id uuid NOT NULL REFERENCES public.universes(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sender_name text NOT NULL DEFAULT '',
  message text NOT NULL DEFAULT '',
  media_asset_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL,
  media_kind text CHECK (media_kind IS NULL OR media_kind IN ('photo', 'audio')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT universe_replies_has_content CHECK (length(btrim(message)) > 0 OR media_asset_id IS NOT NULL),
  CONSTRAINT universe_replies_message_length CHECK (char_length(message) <= 2000),
  CONSTRAINT universe_replies_sender_length CHECK (char_length(sender_name) <= 80)
);
CREATE INDEX IF NOT EXISTS universe_replies_owner_created_idx
  ON public.universe_replies(owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS universe_replies_universe_created_idx
  ON public.universe_replies(universe_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.universe_reply_rate_limits (
  universe_id uuid NOT NULL REFERENCES public.universes(id) ON DELETE CASCADE,
  ip_hash text NOT NULL CHECK (ip_hash ~ '^[a-f0-9]{64}$'),
  submission_count integer NOT NULL DEFAULT 0 CHECK (submission_count >= 0),
  window_started_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (universe_id, ip_hash)
);

CREATE TABLE IF NOT EXISTS public.universe_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  universe_id uuid NOT NULL REFERENCES public.universes(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS universe_revisions_universe_created_idx
  ON public.universe_revisions(universe_id, created_at DESC);

ALTER TABLE public.universe_opening_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.universe_opening_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.universe_opening_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.universe_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.universe_reply_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.universe_revisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.universe_opening_secrets FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.universe_opening_sessions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.universe_opening_attempts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.universe_reply_rate_limits FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.universe_revisions FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.universe_replies FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.universe_revisions TO authenticated;
GRANT SELECT, DELETE ON TABLE public.universe_replies TO authenticated;

DROP POLICY IF EXISTS "owners_read_own_universe_revisions" ON public.universe_revisions;
CREATE POLICY "owners_read_own_universe_revisions" ON public.universe_revisions
  FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "owners_read_and_delete_own_universe_replies" ON public.universe_replies;
CREATE POLICY "owners_read_and_delete_own_universe_replies" ON public.universe_replies
  FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
CREATE POLICY "owners_delete_own_universe_replies" ON public.universe_replies
  FOR DELETE TO authenticated USING (owner_id = (SELECT auth.uid()));

-- Snapshot the previous version before an owner edit. Media IDs in revisions are
-- retained by the cleanup RPC below so a restore can recover photos too.
CREATE OR REPLACE FUNCTION public.capture_universe_revision()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_snapshot jsonb;
BEGIN
  IF OLD.owner_id IS DISTINCT FROM NEW.owner_id THEN RETURN NEW; END IF;
  IF (to_jsonb(OLD) - ARRAY['updated_at']) IS NOT DISTINCT FROM (to_jsonb(NEW) - ARRAY['updated_at']) THEN
    RETURN NEW;
  END IF;

  SELECT jsonb_build_object(
    'universe', to_jsonb(OLD),
    'opening_secret', (SELECT secret.answer_hash FROM public.universe_opening_secrets secret WHERE secret.universe_id = OLD.id),
    'memories', coalesce(jsonb_agg(to_jsonb(m) ORDER BY m.sort_order), '[]'::jsonb)
  )
  INTO v_snapshot
  FROM public.memories m
  WHERE m.universe_id = OLD.id;

  INSERT INTO public.universe_revisions(universe_id, owner_id, snapshot)
  VALUES (OLD.id, OLD.owner_id, coalesce(v_snapshot, jsonb_build_object('universe', to_jsonb(OLD), 'opening_secret', NULL, 'memories', '[]'::jsonb)));

  DELETE FROM public.universe_revisions r
  WHERE r.universe_id = OLD.id
    AND r.id NOT IN (
      SELECT keep.id FROM public.universe_revisions keep
      WHERE keep.universe_id = OLD.id
      ORDER BY keep.created_at DESC, keep.id DESC
      LIMIT 20
    );
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.capture_universe_revision() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS universes_capture_revision ON public.universes;
CREATE TRIGGER universes_capture_revision
AFTER UPDATE ON public.universes
FOR EACH ROW EXECUTE FUNCTION public.capture_universe_revision();

-- Update the immutable-link guard so only the audited rotation RPC may replace a slug.
CREATE OR REPLACE FUNCTION public.guard_public_slug()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF OLD.public_slug IS NOT NULL
     AND NEW.public_slug IS DISTINCT FROM OLD.public_slug
     AND coalesce(current_setting('project_universe.rotate_public_link', true), '') <> 'on' THEN
    RAISE EXCEPTION 'Yayın bağlantısı değiştirilemez. Bağlantıyı yenileme işlemini kullanın.' USING errcode = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_public_slug() FROM PUBLIC, anon, authenticated;

-- Owner-only configuration. The answer is bcrypt-hashed in PostgreSQL and is never
-- returned by any public read function.
DO $crypto$
DECLARE v_crypto_schema text;
BEGIN
  SELECT n.nspname INTO v_crypto_schema
  FROM pg_catalog.pg_extension e
  JOIN pg_catalog.pg_namespace n ON n.oid = e.extnamespace
  WHERE e.extname = 'pgcrypto';
  IF v_crypto_schema IS NULL THEN RAISE EXCEPTION 'pgcrypto extension is required.'; END IF;

  EXECUTE format($ddl$
    CREATE OR REPLACE FUNCTION public.save_gift_delivery_settings(
      p_universe_id uuid,
      p_release_at timestamptz,
      p_opening_mode text,
      p_opening_title text,
      p_opening_message text,
      p_welcome_message text,
      p_opening_question text,
      p_opening_hint text,
      p_answer text,
      p_recipient_replies_enabled boolean,
      p_recipient_reply_prompt text,
      p_link_expires_at timestamptz
    ) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $body$
    DECLARE v_owner uuid := auth.uid(); v_has_answer boolean; v_hash text;
    BEGIN
      IF v_owner IS NULL THEN RAISE EXCEPTION 'Giriş yapmanız gerekiyor.' USING errcode = '28000'; END IF;
      IF p_opening_mode NOT IN ('direct','sealed','riddle') THEN RAISE EXCEPTION 'Açılış biçimi geçersiz.' USING errcode = '22023'; END IF;
      IF char_length(coalesce(p_opening_title,'')) > 120 OR char_length(coalesce(p_opening_message,'')) > 1200 OR char_length(coalesce(p_welcome_message,'')) > 600
         OR char_length(coalesce(p_opening_question,'')) > 240 OR char_length(coalesce(p_opening_hint,'')) > 240
         OR char_length(coalesce(p_recipient_reply_prompt,'')) > 240 THEN
        RAISE EXCEPTION 'Açılış metinlerinden biri izin verilen uzunluğu aşıyor.' USING errcode = '22023';
      END IF;
      IF p_release_at IS NOT NULL AND p_release_at < now() - interval '1 minute' THEN
        RAISE EXCEPTION 'Açılma tarihi geçmiş olamaz.' USING errcode = '22023';
      END IF;
      IF p_release_at IS NOT NULL AND p_release_at > now() + interval '5 years' THEN
        RAISE EXCEPTION 'Açılma tarihi en fazla 5 yıl ileride olabilir.' USING errcode = '22023';
      END IF;
      IF p_link_expires_at IS NOT NULL AND p_link_expires_at <= now() THEN
        RAISE EXCEPTION 'Bağlantı bitiş tarihi gelecekte olmalı.' USING errcode = '22023';
      END IF;
      IF p_link_expires_at IS NOT NULL AND p_release_at IS NOT NULL AND p_link_expires_at <= p_release_at THEN
        RAISE EXCEPTION 'Bağlantı, hediye açılmadan önce sona eremez.' USING errcode = '22023';
      END IF;
      IF p_opening_mode = 'riddle' THEN
        IF p_answer IS NOT NULL AND length(btrim(p_answer)) > 0 THEN
          IF char_length(p_answer) < 2 OR octet_length(p_answer) > 72 THEN
            RAISE EXCEPTION 'Bulmaca cevabı 2–72 bayt arasında olmalı.' USING errcode = '22023';
          END IF;
          v_hash := %I.crypt(lower(btrim(p_answer)), %I.gen_salt('bf', 12));
        ELSE
          SELECT EXISTS (SELECT 1 FROM public.universe_opening_secrets s WHERE s.universe_id = p_universe_id) INTO v_has_answer;
          IF NOT v_has_answer THEN RAISE EXCEPTION 'Bulmaca için bir cevap belirlemelisin.' USING errcode = '22023'; END IF;
        END IF;
      END IF;

      -- Update the owner row first so the revision trigger captures the previous
      -- answer hash before a new hash is inserted or an old one is removed.
      UPDATE public.universes SET
        release_at = p_release_at,
        opening_mode = p_opening_mode,
        opening_title = coalesce(p_opening_title, ''),
        opening_message = coalesce(p_opening_message, ''),
        welcome_message = coalesce(p_welcome_message, ''),
        opening_question = coalesce(p_opening_question, ''),
        opening_hint = coalesce(p_opening_hint, ''),
        recipient_replies_enabled = coalesce(p_recipient_replies_enabled, false),
        recipient_reply_prompt = coalesce(p_recipient_reply_prompt, ''),
        link_expires_at = p_link_expires_at
      WHERE id = p_universe_id AND owner_id = v_owner AND status IN ('draft','published');
      IF NOT FOUND THEN RAISE EXCEPTION 'Evren bulunamadı veya düzenleme yetkin yok.' USING errcode = '42501'; END IF;
      IF p_opening_mode = 'riddle' AND v_hash IS NOT NULL THEN
        INSERT INTO public.universe_opening_secrets(universe_id, answer_hash, updated_at)
        VALUES (p_universe_id, v_hash, now())
        ON CONFLICT (universe_id) DO UPDATE SET answer_hash = EXCLUDED.answer_hash, updated_at = now();
      ELSIF p_opening_mode <> 'riddle' THEN
        DELETE FROM public.universe_opening_secrets WHERE universe_id = p_universe_id;
      END IF;
      IF p_opening_mode <> 'direct' THEN DELETE FROM public.universe_opening_sessions WHERE universe_id = p_universe_id; END IF;
    END;
    $body$;
  $ddl$, v_crypto_schema, v_crypto_schema);
END;
$crypto$;

REVOKE ALL ON FUNCTION public.save_gift_delivery_settings(uuid,timestamptz,text,text,text,text,text,text,text,boolean,text,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_gift_delivery_settings(uuid,timestamptz,text,text,text,text,text,text,text,boolean,text,timestamptz) TO authenticated;

CREATE OR REPLACE FUNCTION public.has_universe_password_access(p_public_slug text, p_session_token_hash text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.universes u
    JOIN public.universe_access_sessions s ON s.universe_id = u.id
    WHERE u.public_slug = p_public_slug AND u.status = 'published'
      AND u.access_mode = 'password' AND s.token_hash = p_session_token_hash
      AND s.expires_at > now()
      AND (u.hosting_expires_at IS NULL OR u.hosting_expires_at > now())
      AND (u.link_expires_at IS NULL OR u.link_expires_at > now())
      AND (u.release_at IS NULL OR u.release_at <= now())
  );
$$;
REVOKE ALL ON FUNCTION public.has_universe_password_access(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_universe_password_access(text,text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.has_universe_opening_access(p_public_slug text, p_session_token_hash text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.universes u
    JOIN public.universe_opening_sessions s ON s.universe_id = u.id
    WHERE u.public_slug = p_public_slug AND u.status = 'published'
      AND u.opening_mode IN ('sealed','riddle') AND s.token_hash = p_session_token_hash
      AND s.expires_at > now() AND (u.release_at IS NULL OR u.release_at <= now())
      AND (u.hosting_expires_at IS NULL OR u.hosting_expires_at > now())
      AND (u.link_expires_at IS NULL OR u.link_expires_at > now())
  );
$$;
REVOKE ALL ON FUNCTION public.has_universe_opening_access(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_universe_opening_access(text,text) TO anon, authenticated;

DROP FUNCTION IF EXISTS public.get_universe_teaser_by_slug(text);
CREATE FUNCTION public.get_universe_teaser_by_slug(
  p_public_slug text,
  p_session_token_hash text DEFAULT NULL
)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'slug', u.public_slug,
    'title', u.title,
    'locale', u.locale,
    'release_at', u.release_at,
    'opening_mode', u.opening_mode,
    'opening_title', u.opening_title,
    'opening_message', u.opening_message,
    'opening_question', u.opening_question,
    'opening_hint', u.opening_hint,
    'access_mode', u.access_mode
  )
  FROM public.universes u
  WHERE u.public_slug = p_public_slug AND u.status = 'published'
    AND (u.hosting_expires_at IS NULL OR u.hosting_expires_at > now())
    AND (u.link_expires_at IS NULL OR u.link_expires_at > now())
    AND (
      u.access_mode = 'unlisted'
      OR (u.access_mode = 'password' AND p_session_token_hash IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.universe_access_sessions s
        WHERE s.universe_id = u.id AND s.token_hash = p_session_token_hash AND s.expires_at > now()
      ))
    )
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.get_universe_teaser_by_slug(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_universe_teaser_by_slug(text,text) TO anon, authenticated;


-- A sealed envelope or riddle issues a short-lived HttpOnly session. Five wrong
-- answers per 15-minute window trigger a temporary lockout.
DO $crypto_verify$
DECLARE v_crypto_schema text;
BEGIN
  SELECT n.nspname INTO v_crypto_schema
  FROM pg_catalog.pg_extension e JOIN pg_catalog.pg_namespace n ON n.oid = e.extnamespace
  WHERE e.extname = 'pgcrypto';
  IF v_crypto_schema IS NULL THEN RAISE EXCEPTION 'pgcrypto extension is required.'; END IF;
  EXECUTE format($ddl$
    CREATE OR REPLACE FUNCTION public.verify_universe_opening(
      p_public_slug text, p_answer text, p_session_token_hash text, p_ip_hash text, p_access_token_hash text
    ) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $body$
    DECLARE v_row public.universes%%rowtype; v_hash text; v_count integer; v_blocked timestamptz;
    BEGIN
      SELECT * INTO v_row FROM public.universes u
      WHERE u.public_slug = p_public_slug AND u.status = 'published'
        AND (u.release_at IS NULL OR u.release_at <= now())
        AND (u.hosting_expires_at IS NULL OR u.hosting_expires_at > now())
        AND (u.link_expires_at IS NULL OR u.link_expires_at > now())
        AND (u.access_mode <> 'password' OR EXISTS (
          SELECT 1 FROM public.universe_access_sessions access_session
          WHERE access_session.universe_id = u.id
            AND access_session.token_hash = p_access_token_hash
            AND access_session.expires_at > now()
        ))
      FOR SHARE;
      IF NOT FOUND OR v_row.opening_mode = 'direct' THEN RETURN false; END IF;
      IF p_session_token_hash !~ '^[a-f0-9]{64}$' OR p_ip_hash !~ '^[a-f0-9]{64}$' THEN RETURN false; END IF;
      IF v_row.opening_mode = 'riddle' THEN
        SELECT a.attempt_count, a.blocked_until INTO v_count, v_blocked
        FROM public.universe_opening_attempts a
        WHERE a.universe_id = v_row.id AND a.ip_hash = p_ip_hash;
        IF v_blocked IS NOT NULL AND v_blocked > now() THEN RETURN false; END IF;
        SELECT s.answer_hash INTO v_hash FROM public.universe_opening_secrets s WHERE s.universe_id = v_row.id;
        IF v_hash IS NULL OR p_answer IS NULL OR char_length(p_answer) < 2 OR octet_length(p_answer) > 72
           OR %I.crypt(lower(btrim(p_answer)), v_hash) <> v_hash THEN
          INSERT INTO public.universe_opening_attempts(universe_id, ip_hash, attempt_count, window_started_at, blocked_until)
          VALUES (v_row.id, p_ip_hash, 1, now(), NULL)
          ON CONFLICT (universe_id, ip_hash) DO UPDATE SET
            attempt_count = CASE WHEN public.universe_opening_attempts.window_started_at < now() - interval '15 minutes' THEN 1 ELSE public.universe_opening_attempts.attempt_count + 1 END,
            window_started_at = CASE WHEN public.universe_opening_attempts.window_started_at < now() - interval '15 minutes' THEN now() ELSE public.universe_opening_attempts.window_started_at END,
            blocked_until = CASE WHEN (CASE WHEN public.universe_opening_attempts.window_started_at < now() - interval '15 minutes' THEN 1 ELSE public.universe_opening_attempts.attempt_count + 1 END) >= 5 THEN now() + interval '15 minutes' ELSE NULL END;
          RETURN false;
        END IF;
      END IF;
      DELETE FROM public.universe_opening_attempts WHERE universe_id = v_row.id AND ip_hash = p_ip_hash;
      DELETE FROM public.universe_opening_sessions WHERE expires_at < now() - interval '1 day';
      INSERT INTO public.universe_opening_sessions(token_hash, universe_id, expires_at)
      VALUES (p_session_token_hash, v_row.id, now() + interval '2 hours')
      ON CONFLICT (token_hash) DO UPDATE SET universe_id = EXCLUDED.universe_id, expires_at = EXCLUDED.expires_at;
      RETURN true;
    END;
    $body$;
  $ddl$, v_crypto_schema);
END;
$crypto_verify$;
REVOKE ALL ON FUNCTION public.verify_universe_opening(text,text,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_universe_opening(text,text,text,text,text) TO service_role;

-- Public read function gains an opening-session token. The old two-argument form
-- is removed so there is no legacy path that bypasses the new opening gate.
DO $read$
DECLARE v_def text; v_anchor text;
BEGIN
  v_def := pg_catalog.pg_get_functiondef('public.get_universe_by_slug(text,text)'::regprocedure);
  v_def := regexp_replace(v_def, 'p_session_token_hash text DEFAULT NULL(::text)?', 'p_session_token_hash text DEFAULT NULL, p_opening_token_hash text DEFAULT NULL', 'g');
  IF v_def = pg_catalog.pg_get_functiondef('public.get_universe_by_slug(text,text)'::regprocedure) THEN
    RAISE EXCEPTION 'Could not extend get_universe_by_slug signature.';
  END IF;
  v_anchor := '''hosting_expires_at'', u.hosting_expires_at,';
  IF position(v_anchor in v_def) = 0 THEN RAISE EXCEPTION 'Public JSON anchor was not found.'; END IF;
  v_def := replace(v_def, v_anchor, v_anchor || E'\n    ''release_at'', u.release_at,\n    ''opening_mode'', u.opening_mode,\n    ''opening_title'', u.opening_title,\n    ''opening_message'', u.opening_message,\n    ''opening_question'', u.opening_question,\n    ''opening_hint'', u.opening_hint,\n    ''recipient_replies_enabled'', u.recipient_replies_enabled,\n    ''recipient_reply_prompt'', u.recipient_reply_prompt,\n    ''link_expires_at'', u.link_expires_at,');
  v_anchor := '  LIMIT 1;';
  IF position(v_anchor in v_def) = 0 THEN RAISE EXCEPTION 'Public JSON query limit anchor was not found.'; END IF;
  v_def := replace(v_def, v_anchor,
    E'    AND (u.release_at IS NULL OR u.release_at <= now())\n    AND (u.link_expires_at IS NULL OR u.link_expires_at > now())\n    AND (u.opening_mode = ''direct'' OR (p_opening_token_hash IS NOT NULL AND EXISTS (SELECT 1 FROM public.universe_opening_sessions os WHERE os.universe_id = u.id AND os.token_hash = p_opening_token_hash AND os.expires_at > now())))\n' || v_anchor);
  EXECUTE 'DROP FUNCTION public.get_universe_by_slug(text,text)';
  EXECUTE v_def;
END;
$read$;
REVOKE ALL ON FUNCTION public.get_universe_by_slug(text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_universe_by_slug(text,text,text) TO anon, authenticated;

-- The legacy one-argument RPC has no consumer and would bypass opening sessions.
REVOKE ALL ON FUNCTION public.get_unlisted_universe_by_slug(text) FROM PUBLIC, anon, authenticated;

-- Protect all media lookup paths against scheduled/expired gifts and opening bypass.
DO $media$
DECLARE v_def text; v_anchor text;
BEGIN
  v_def := pg_catalog.pg_get_functiondef('public.get_public_universe_media_paths(uuid[])'::regprocedure);
  v_def := replace(v_def, 'p_asset_ids uuid[]', 'p_asset_ids uuid[], p_opening_token_hash text DEFAULT NULL');
  IF position('p_opening_token_hash' in v_def) = 0 THEN RAISE EXCEPTION 'Could not extend public media RPC.'; END IF;
  v_anchor := '    AND (u.hosting_expires_at IS NULL OR u.hosting_expires_at > now());';
  IF position(v_anchor in v_def) = 0 THEN RAISE EXCEPTION 'Public media expiry guard was not found.'; END IF;
  v_def := replace(v_def, v_anchor,
    '    AND (u.hosting_expires_at IS NULL OR u.hosting_expires_at > now())' || E'\n    AND (u.link_expires_at IS NULL OR u.link_expires_at > now())\n    AND (u.release_at IS NULL OR u.release_at <= now())\n    AND (u.opening_mode = ''direct'' OR (p_opening_token_hash IS NOT NULL AND EXISTS (SELECT 1 FROM public.universe_opening_sessions os WHERE os.universe_id = u.id AND os.token_hash = p_opening_token_hash AND os.expires_at > now())));');
  EXECUTE 'DROP FUNCTION public.get_public_universe_media_paths(uuid[])';
  EXECUTE v_def;
END;
$media$;
REVOKE ALL ON FUNCTION public.get_public_universe_media_paths(uuid[],text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_universe_media_paths(uuid[],text) TO anon, authenticated;

DO $protected_media$
DECLARE v_def text; v_anchor text;
BEGIN
  v_def := pg_catalog.pg_get_functiondef('public.get_password_universe_media_path(uuid,text,text)'::regprocedure);
  v_def := replace(v_def, 'p_session_token_hash text', 'p_session_token_hash text, p_opening_token_hash text DEFAULT NULL');
  v_anchor := '    AND s.expires_at > now()';
  IF position(v_anchor in v_def) = 0 THEN RAISE EXCEPTION 'Protected media session guard was not found.'; END IF;
  v_def := replace(v_def, v_anchor,
    v_anchor || E'\n    AND (u.link_expires_at IS NULL OR u.link_expires_at > now())\n    AND (u.release_at IS NULL OR u.release_at <= now())\n    AND (u.opening_mode = ''direct'' OR (p_opening_token_hash IS NOT NULL AND EXISTS (SELECT 1 FROM public.universe_opening_sessions os WHERE os.universe_id = u.id AND os.token_hash = p_opening_token_hash AND os.expires_at > now())))');
  EXECUTE 'DROP FUNCTION public.get_password_universe_media_path(uuid,text,text)';
  EXECUTE v_def;
END;
$protected_media$;
REVOKE ALL ON FUNCTION public.get_password_universe_media_path(uuid,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_password_universe_media_path(uuid,text,text,text) TO anon, authenticated;

-- The media cleanup RPC keeps assets referenced by the last 20 revisions.
CREATE OR REPLACE FUNCTION public.cleanup_universe_photo_assets(
  p_universe_id uuid,
  p_keep_asset_ids uuid[] DEFAULT ARRAY[]::uuid[]
)
RETURNS text[] LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_owner_id uuid := auth.uid(); v_path text; v_paths text[] := ARRAY[]::text[];
BEGIN
  IF v_owner_id IS NULL THEN RAISE EXCEPTION 'Giriş yapmanız gerekiyor.' USING errcode = '28000'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.universes u WHERE u.id = p_universe_id AND u.owner_id = v_owner_id AND u.status IN ('draft','published')) THEN
    RAISE EXCEPTION 'Evren bulunamadı veya erişim izniniz yok.' USING errcode = '42501';
  END IF;
  FOR v_path IN
    DELETE FROM public.media_assets ma
    WHERE ma.owner_id = v_owner_id AND ma.universe_id = p_universe_id
      AND ma.bucket_id = 'universe-media' AND ma.media_kind = 'photo'
      AND NOT (ma.id = ANY(coalesce(p_keep_asset_ids, ARRAY[]::uuid[])))
      AND NOT EXISTS (SELECT 1 FROM public.memories m WHERE m.photo_asset_id = ma.id)
      AND NOT EXISTS (
        SELECT 1 FROM public.universe_revisions r,
          LATERAL jsonb_array_elements(coalesce(r.snapshot->'memories','[]'::jsonb)) mem
        WHERE r.universe_id = p_universe_id AND nullif(mem->>'photo_asset_id','')::uuid = ma.id
      )
    RETURNING ma.storage_path
  LOOP v_paths := array_append(v_paths, v_path); END LOOP;
  RETURN v_paths;
END;
$$;
REVOKE ALL ON FUNCTION public.cleanup_universe_photo_assets(uuid,uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cleanup_universe_photo_assets(uuid,uuid[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.schedule_universe(p_universe_id uuid, p_release_at timestamptz)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_owner uuid := auth.uid(); v_row public.universes%rowtype; v_slug text;
BEGIN
  IF v_owner IS NULL THEN RAISE EXCEPTION 'Giriş yapmanız gerekiyor.' USING errcode = '28000'; END IF;
  IF p_release_at IS NULL OR p_release_at < now() + interval '5 minutes' OR p_release_at > now() + interval '5 years' THEN
    RAISE EXCEPTION 'Zamanlama en az 5 dakika, en fazla 5 yıl sonrası olmalı.' USING errcode = '22023';
  END IF;
  SELECT * INTO v_row FROM public.universes WHERE id = p_universe_id AND owner_id = v_owner FOR UPDATE;
  IF NOT FOUND OR v_row.status NOT IN ('draft','published') THEN RAISE EXCEPTION 'Evren zamanlanamadı.' USING errcode = '42501'; END IF;
  IF length(trim(v_row.title)) = 0 OR NOT EXISTS (SELECT 1 FROM public.memories m WHERE m.universe_id = p_universe_id) THEN
    RAISE EXCEPTION 'Zamanlamadan önce başlık ve en az bir anı eklemelisin.' USING errcode = '22023';
  END IF;
  IF v_row.access_mode = 'password' AND NOT EXISTS (SELECT 1 FROM public.universe_access_secrets s WHERE s.universe_id = p_universe_id) THEN
    RAISE EXCEPTION 'Şifreli evren için önce erişim şifresi belirle.' USING errcode = '22023';
  END IF;
  IF v_row.hosting_expires_at IS NOT NULL AND v_row.hosting_expires_at <= p_release_at THEN
    RAISE EXCEPTION 'Yayın süresi açılış tarihinden önce bitiyor.' USING errcode = '22023';
  END IF;
  IF v_row.link_expires_at IS NOT NULL AND v_row.link_expires_at <= p_release_at THEN
    RAISE EXCEPTION 'Bağlantı, hediye açılmadan önce sona eriyor.' USING errcode = '22023';
  END IF;
  v_slug := coalesce(v_row.public_slug, v_row.slug || '-' || left(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 10));
  UPDATE public.universes SET status = 'published', public_slug = v_slug,
    release_at = p_release_at,
    hosting_expires_at = coalesce(v_row.hosting_expires_at, p_release_at + make_interval(days => v_row.draft_hosting_days)),
    published_at = coalesce(v_row.published_at, now())
  WHERE id = p_universe_id;
  RETURN v_slug;
END;
$$;
REVOKE ALL ON FUNCTION public.schedule_universe(uuid,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.schedule_universe(uuid,timestamptz) TO authenticated;

CREATE OR REPLACE FUNCTION public.unpublish_universe(p_universe_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_owner uuid := auth.uid();
BEGIN
  IF v_owner IS NULL THEN RAISE EXCEPTION 'Giriş yapmanız gerekiyor.' USING errcode = '28000'; END IF;
  UPDATE public.universes SET status = 'draft', release_at = NULL
  WHERE id = p_universe_id AND owner_id = v_owner AND status = 'published';
  IF NOT FOUND THEN RAISE EXCEPTION 'Yayındaki evren bulunamadı veya erişim izniniz yok.' USING errcode = '42501'; END IF;
  DELETE FROM public.universe_access_sessions WHERE universe_id = p_universe_id;
  DELETE FROM public.universe_opening_sessions WHERE universe_id = p_universe_id;
END;
$$;
REVOKE ALL ON FUNCTION public.unpublish_universe(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.unpublish_universe(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.archive_universe(p_universe_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_owner uuid := auth.uid();
BEGIN
  IF v_owner IS NULL THEN RAISE EXCEPTION 'Giriş yapmanız gerekiyor.' USING errcode = '28000'; END IF;
  UPDATE public.universes SET status = 'archived', release_at = NULL
  WHERE id = p_universe_id AND owner_id = v_owner AND status IN ('draft','published');
  IF NOT FOUND THEN RAISE EXCEPTION 'Arşivlenecek evren bulunamadı.' USING errcode = '42501'; END IF;
  DELETE FROM public.universe_access_sessions WHERE universe_id = p_universe_id;
  DELETE FROM public.universe_opening_sessions WHERE universe_id = p_universe_id;
END;
$$;
CREATE OR REPLACE FUNCTION public.restore_archived_universe(p_universe_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_owner uuid := auth.uid();
BEGIN
  IF v_owner IS NULL THEN RAISE EXCEPTION 'Giriş yapmanız gerekiyor.' USING errcode = '28000'; END IF;
  UPDATE public.universes SET status = 'draft', release_at = NULL
  WHERE id = p_universe_id AND owner_id = v_owner AND status = 'archived';
  IF NOT FOUND THEN RAISE EXCEPTION 'Arşiv kaydı bulunamadı.' USING errcode = '42501'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.archive_universe(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.restore_archived_universe(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.archive_universe(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.restore_archived_universe(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.set_universe_link_expiry(p_universe_id uuid, p_expires_at timestamptz)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_owner uuid := auth.uid();
BEGIN
  IF v_owner IS NULL THEN RAISE EXCEPTION 'Giriş yapmanız gerekiyor.' USING errcode = '28000'; END IF;
  IF p_expires_at IS NOT NULL AND p_expires_at <= now() THEN RAISE EXCEPTION 'Bitiş tarihi gelecekte olmalı.' USING errcode = '22023'; END IF;
  IF p_expires_at IS NOT NULL AND EXISTS (SELECT 1 FROM public.universes u WHERE u.id = p_universe_id AND u.owner_id = v_owner AND u.release_at IS NOT NULL AND p_expires_at <= u.release_at) THEN
    RAISE EXCEPTION 'Bağlantı, hediye açılmadan önce sona eremez.' USING errcode = '22023';
  END IF;
  UPDATE public.universes SET link_expires_at = p_expires_at
  WHERE id = p_universe_id AND owner_id = v_owner AND status IN ('draft','published');
  IF NOT FOUND THEN RAISE EXCEPTION 'Evren bulunamadı.' USING errcode = '42501'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.set_universe_link_expiry(uuid,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_universe_link_expiry(uuid,timestamptz) TO authenticated;

CREATE OR REPLACE FUNCTION public.rotate_universe_public_link(p_universe_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_owner uuid := auth.uid(); v_slug text;
BEGIN
  IF v_owner IS NULL THEN RAISE EXCEPTION 'Giriş yapmanız gerekiyor.' USING errcode = '28000'; END IF;
  SELECT slug || '-' || left(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 10)
  INTO v_slug FROM public.universes WHERE id = p_universe_id AND owner_id = v_owner AND status = 'published' FOR UPDATE;
  IF v_slug IS NULL THEN RAISE EXCEPTION 'Yayındaki evren bulunamadı.' USING errcode = '42501'; END IF;
  PERFORM pg_catalog.set_config('project_universe.rotate_public_link', 'on', true);
  UPDATE public.universes SET public_slug = v_slug, public_link_rotated_at = now()
  WHERE id = p_universe_id AND owner_id = v_owner;
  DELETE FROM public.universe_access_sessions WHERE universe_id = p_universe_id;
  DELETE FROM public.universe_opening_sessions WHERE universe_id = p_universe_id;
  RETURN v_slug;
END;
$$;
REVOKE ALL ON FUNCTION public.rotate_universe_public_link(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rotate_universe_public_link(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.restore_universe_revision(p_revision_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_owner uuid := auth.uid(); v_revision public.universe_revisions%rowtype; v_old public.universes%rowtype; v_memory jsonb; v_secret_hash text;
BEGIN
  IF v_owner IS NULL THEN RAISE EXCEPTION 'Giriş yapmanız gerekiyor.' USING errcode = '28000'; END IF;
  SELECT * INTO v_revision FROM public.universe_revisions WHERE id = p_revision_id AND owner_id = v_owner;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sürüm bulunamadı.' USING errcode = '42501'; END IF;
  SELECT (jsonb_populate_record(NULL::public.universes, v_revision.snapshot->'universe')).* INTO v_old;
  v_secret_hash := nullif(v_revision.snapshot->>'opening_secret', '');
  IF NOT EXISTS (SELECT 1 FROM public.universes u WHERE u.id = v_revision.universe_id AND u.owner_id = v_owner AND u.status IN ('draft','published')) THEN
    RAISE EXCEPTION 'Evren düzenlenemiyor.' USING errcode = '42501';
  END IF;
  UPDATE public.universes SET
    title = v_old.title, experience = v_old.experience, locale = v_old.locale,
    intro_eyebrow = v_old.intro_eyebrow, intro_line_one = v_old.intro_line_one, intro_line_two = v_old.intro_line_two,
    enter_label = v_old.enter_label, person_one_label = v_old.person_one_label, person_two_label = v_old.person_two_label,
    meeting_date = v_old.meeting_date, meeting_caption = v_old.meeting_caption,
    birthday_message = v_old.birthday_message, birthday_letter = v_old.birthday_letter,
    cosmic_merge_message = v_old.cosmic_merge_message, sky_event_at = v_old.sky_event_at,
    sky_location = v_old.sky_location, sky_latitude = v_old.sky_latitude, sky_longitude = v_old.sky_longitude,
    capsule_title = v_old.capsule_title, capsule_message = v_old.capsule_message, capsule_unlock_at = v_old.capsule_unlock_at,
    memories_label = v_old.memories_label, scroll_hint = v_old.scroll_hint, theme = v_old.theme,
    comet_duration = v_old.comet_duration, music_enabled = v_old.music_enabled, music_url = v_old.music_url,
    music_asset_id = v_old.music_asset_id, music_playlist = v_old.music_playlist,
    voice_message_url = v_old.voice_message_url, voice_message_asset_id = v_old.voice_message_asset_id, access_mode = v_old.access_mode,
    release_at = v_old.release_at, opening_mode = v_old.opening_mode, opening_title = v_old.opening_title,
    opening_message = v_old.opening_message, welcome_message = v_old.welcome_message, opening_question = v_old.opening_question, opening_hint = v_old.opening_hint,
    recipient_replies_enabled = v_old.recipient_replies_enabled, recipient_reply_prompt = v_old.recipient_reply_prompt,
    link_expires_at = v_old.link_expires_at
  WHERE id = v_revision.universe_id;
  DELETE FROM public.memories WHERE universe_id = v_revision.universe_id;
  FOR v_memory IN SELECT value FROM jsonb_array_elements(coalesce(v_revision.snapshot->'memories','[]'::jsonb)) LOOP
    INSERT INTO public.memories(id, universe_id, event_date, title, body, photo_asset_id, photo_path, photo_alt, location_label, latitude, longitude, appear_at, sort_order)
    VALUES (
      (v_memory->>'id')::uuid, v_revision.universe_id,
      coalesce(v_memory->>'event_date',''), coalesce(v_memory->>'title',''), coalesce(v_memory->>'body',''),
      nullif(v_memory->>'photo_asset_id','')::uuid, nullif(v_memory->>'photo_path',''), nullif(v_memory->>'photo_alt',''),
      left(coalesce(v_memory->>'location_label',''),120), nullif(v_memory->>'latitude','')::double precision, nullif(v_memory->>'longitude','')::double precision,
      coalesce(nullif(v_memory->>'appear_at','')::numeric,0), coalesce(nullif(v_memory->>'sort_order','')::integer,0)
    );
  END LOOP;
  IF v_old.opening_mode = 'riddle' AND v_secret_hash IS NOT NULL THEN
    INSERT INTO public.universe_opening_secrets(universe_id, answer_hash, updated_at)
    VALUES (v_revision.universe_id, v_secret_hash, now())
    ON CONFLICT (universe_id) DO UPDATE SET answer_hash = EXCLUDED.answer_hash, updated_at = now();
  ELSE
    DELETE FROM public.universe_opening_secrets WHERE universe_id = v_revision.universe_id;
  END IF;
  DELETE FROM public.universe_access_sessions WHERE universe_id = v_revision.universe_id;
  DELETE FROM public.universe_opening_sessions WHERE universe_id = v_revision.universe_id;
END;
$$;
REVOKE ALL ON FUNCTION public.restore_universe_revision(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restore_universe_revision(uuid) TO authenticated;

-- Recipient reply authorization is callable only by the server service role. It
-- verifies schedule, expiry, password/opening sessions and enforces a per-IP limit.
CREATE OR REPLACE FUNCTION public.authorize_universe_reply(
  p_public_slug text, p_access_token_hash text, p_opening_token_hash text, p_ip_hash text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_row public.universes%rowtype; v_count integer;
BEGIN
  SELECT * INTO v_row FROM public.universes u WHERE u.public_slug = p_public_slug AND u.status = 'published'
    AND u.recipient_replies_enabled = true AND (u.release_at IS NULL OR u.release_at <= now())
    AND (u.hosting_expires_at IS NULL OR u.hosting_expires_at > now())
    AND (u.link_expires_at IS NULL OR u.link_expires_at > now());
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF v_row.access_mode = 'password' AND NOT EXISTS (
    SELECT 1 FROM public.universe_access_sessions s WHERE s.universe_id = v_row.id AND s.token_hash = p_access_token_hash AND s.expires_at > now()
  ) THEN RETURN NULL; END IF;
  IF v_row.opening_mode <> 'direct' AND NOT EXISTS (
    SELECT 1 FROM public.universe_opening_sessions s WHERE s.universe_id = v_row.id AND s.token_hash = p_opening_token_hash AND s.expires_at > now()
  ) THEN RETURN NULL; END IF;
  IF p_ip_hash !~ '^[a-f0-9]{64}$' THEN RETURN NULL; END IF;
  INSERT INTO public.universe_reply_rate_limits(universe_id, ip_hash, submission_count, window_started_at)
  VALUES (v_row.id, p_ip_hash, 1, now())
  ON CONFLICT (universe_id, ip_hash) DO UPDATE SET
    submission_count = CASE WHEN public.universe_reply_rate_limits.window_started_at < now() - interval '1 hour' THEN 1 ELSE public.universe_reply_rate_limits.submission_count + 1 END,
    window_started_at = CASE WHEN public.universe_reply_rate_limits.window_started_at < now() - interval '1 hour' THEN now() ELSE public.universe_reply_rate_limits.window_started_at END
  RETURNING submission_count INTO v_count;
  IF v_count > 5 THEN RETURN NULL; END IF;
  RETURN jsonb_build_object('universe_id', v_row.id, 'owner_id', v_row.owner_id);
END;
$$;
REVOKE ALL ON FUNCTION public.authorize_universe_reply(text,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.authorize_universe_reply(text,text,text,text) TO service_role;

-- Memory places and creator audio/playlist settings.
ALTER TABLE public.memories
  ADD COLUMN IF NOT EXISTS location_label text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS latitude double precision,
  ADD COLUMN IF NOT EXISTS longitude double precision;
ALTER TABLE public.memories DROP CONSTRAINT IF EXISTS memories_coordinates_pair_check;
ALTER TABLE public.memories ADD CONSTRAINT memories_coordinates_pair_check
  CHECK (((latitude IS NULL) AND (longitude IS NULL)) OR
         ((latitude IS NOT NULL) AND (longitude IS NOT NULL) AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180));
ALTER TABLE public.memories DROP CONSTRAINT IF EXISTS memories_location_label_length;
ALTER TABLE public.memories ADD CONSTRAINT memories_location_label_length CHECK (char_length(location_label) <= 120);
ALTER TABLE public.universes
  ADD COLUMN IF NOT EXISTS music_playlist jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS voice_message_url text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS voice_message_asset_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL;
ALTER TABLE public.universes DROP CONSTRAINT IF EXISTS universes_music_playlist_check;
ALTER TABLE public.universes ADD CONSTRAINT universes_music_playlist_check
  CHECK (jsonb_typeof(music_playlist) = 'array' AND jsonb_array_length(music_playlist) <= 5);

CREATE OR REPLACE FUNCTION public.save_universe_media_settings(
  p_universe_id uuid,
  p_music_playlist jsonb,
  p_voice_message_url text
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_owner uuid := auth.uid(); v_item jsonb;
BEGIN
  IF v_owner IS NULL THEN RAISE EXCEPTION 'Giriş yapmanız gerekiyor.' USING errcode = '28000'; END IF;
  IF jsonb_typeof(p_music_playlist) IS DISTINCT FROM 'array' OR jsonb_array_length(p_music_playlist) > 5 THEN
    RAISE EXCEPTION 'En fazla 5 müzik bağlantısı eklenebilir.' USING errcode = '22023';
  END IF;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_music_playlist) LOOP
    IF jsonb_typeof(v_item) IS DISTINCT FROM 'string' OR char_length(v_item #>> '{}') > 3000 OR (v_item #>> '{}') !~ '^https://[^[:space:]]+$' THEN
      RAISE EXCEPTION 'Müzik bağlantıları HTTPS adresi olmalı.' USING errcode = '22023';
    END IF;
  END LOOP;
  IF char_length(coalesce(p_voice_message_url,'')) > 1000 OR
     (length(trim(coalesce(p_voice_message_url,''))) > 0 AND p_voice_message_url !~ '^https://[^[:space:]]+$') THEN
    RAISE EXCEPTION 'Sesli mektup bağlantısı geçerli bir HTTPS adresi olmalı.' USING errcode = '22023';
  END IF;
  UPDATE public.universes SET music_playlist = p_music_playlist, voice_message_url = coalesce(p_voice_message_url,''),
    voice_message_asset_id = CASE WHEN length(trim(coalesce(p_voice_message_url,''))) > 0 THEN NULL ELSE voice_message_asset_id END
  WHERE id = p_universe_id AND owner_id = v_owner AND status IN ('draft','published');
  IF NOT FOUND THEN RAISE EXCEPTION 'Evren bulunamadı veya düzenleme yetkin yok.' USING errcode = '42501'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.save_universe_media_settings(uuid,jsonb,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_universe_media_settings(uuid,jsonb,text) TO authenticated;


CREATE OR REPLACE FUNCTION public.set_universe_voice_asset(p_universe_id uuid, p_asset_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_owner uuid := auth.uid();
BEGIN
  IF v_owner IS NULL THEN RAISE EXCEPTION 'Giriş yapmanız gerekiyor.' USING errcode = '28000'; END IF;
  IF p_asset_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.media_assets ma
    WHERE ma.id = p_asset_id AND ma.owner_id = v_owner AND ma.universe_id = p_universe_id
      AND ma.bucket_id = 'universe-media' AND ma.media_kind = 'audio'
      AND ma.mime_type IN ('audio/mpeg','audio/mp4','audio/ogg','audio/webm','audio/wav')
      AND ma.byte_size <= 15728640
  ) THEN RAISE EXCEPTION 'Ses dosyası doğrulanamadı.' USING errcode = '22023'; END IF;
  UPDATE public.universes SET voice_message_asset_id = p_asset_id, voice_message_url = ''
  WHERE id = p_universe_id AND owner_id = v_owner AND status IN ('draft','published');
  IF NOT FOUND THEN RAISE EXCEPTION 'Evren bulunamadı veya düzenleme yetkin yok.' USING errcode = '42501'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.set_universe_voice_asset(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_universe_voice_asset(uuid,uuid) TO authenticated;

-- Voice letters use a separate lookup because they are not memory-photo rows.
CREATE OR REPLACE FUNCTION public.get_universe_voice_media_path(
  p_public_slug text, p_access_token_hash text, p_opening_token_hash text
) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT ma.storage_path
  FROM public.universes u
  JOIN public.media_assets ma ON ma.id = u.voice_message_asset_id AND ma.universe_id = u.id
  WHERE u.public_slug = p_public_slug AND u.status = 'published'
    AND ma.bucket_id = 'universe-media' AND ma.media_kind = 'audio'
    AND ma.mime_type IN ('audio/mpeg','audio/mp4','audio/ogg','audio/webm','audio/wav')
    AND (u.hosting_expires_at IS NULL OR u.hosting_expires_at > now())
    AND (u.link_expires_at IS NULL OR u.link_expires_at > now())
    AND (u.release_at IS NULL OR u.release_at <= now())
    AND (u.access_mode <> 'password' OR EXISTS (
      SELECT 1 FROM public.universe_access_sessions s WHERE s.universe_id = u.id
        AND s.token_hash = p_access_token_hash AND s.expires_at > now()
    ))
    AND (u.opening_mode = 'direct' OR EXISTS (
      SELECT 1 FROM public.universe_opening_sessions os WHERE os.universe_id = u.id
        AND os.token_hash = p_opening_token_hash AND os.expires_at > now()
    ))
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.get_universe_voice_media_path(text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_universe_voice_media_path(text,text,text) TO anon, authenticated;

-- Extend the validated save RPC so drag/drop order and each memory location are
-- persisted atomically with the existing photo references.
DO $save_memories$
DECLARE v_def text; v_old text; v_new text; v_old_values text; v_new_values text; v_old_update text; v_new_update text;
BEGIN
  v_def := pg_catalog.pg_get_functiondef('public.save_universe_draft(uuid,jsonb,jsonb)'::regprocedure);
  v_old := 'id, universe_id, event_date, title, body, photo_alt, appear_at, sort_order';
  v_new := 'id, universe_id, event_date, title, body, photo_alt, location_label, latitude, longitude, appear_at, sort_order';
  IF position(v_new in v_def) = 0 THEN
    IF position(v_old in v_def) = 0 THEN RAISE EXCEPTION 'Memory insert columns could not be located in save_universe_draft.'; END IF;
    v_def := replace(v_def, v_old, v_new);
  END IF;
  v_old_values := $find$
      nullif(left(coalesce(v_memory->>'photo_alt', ''), 140), ''),
      v_appear_at,$find$;
  v_new_values := $replace$
      nullif(left(coalesce(v_memory->>'photo_alt', ''), 140), ''),
      left(coalesce(v_memory->>'location_label',''),120),
      nullif(v_memory->>'latitude','')::double precision,
      nullif(v_memory->>'longitude','')::double precision,
      v_appear_at,$replace$;
  IF position(v_new_values in v_def) = 0 THEN
    IF position(v_old_values in v_def) = 0 THEN RAISE EXCEPTION 'Memory insert values could not be located in save_universe_draft.'; END IF;
    v_def := replace(v_def, v_old_values, v_new_values);
  END IF;
  v_old_update := $find$      photo_alt = EXCLUDED.photo_alt,
      appear_at = EXCLUDED.appear_at,$find$;
  v_new_update := $replace$      photo_alt = EXCLUDED.photo_alt,
      location_label = EXCLUDED.location_label,
      latitude = EXCLUDED.latitude,
      longitude = EXCLUDED.longitude,
      appear_at = EXCLUDED.appear_at,$replace$;
  IF position(v_new_update in v_def) = 0 THEN
    IF position(v_old_update in v_def) = 0 THEN RAISE EXCEPTION 'Memory update fields could not be located in save_universe_draft.'; END IF;
    v_def := replace(v_def, v_old_update, v_new_update);
  END IF;
  EXECUTE v_def;
END;
$save_memories$;

-- Extend the public read function. Neither the opening answer nor private storage paths are exposed.
DO $read_media$
DECLARE v_def text; v_anchor text;
BEGIN
  v_def := pg_catalog.pg_get_functiondef('public.get_universe_by_slug(text,text,text)'::regprocedure);
  v_anchor := $anchor$'music_url', u.music_url,$anchor$;
  IF position('music_playlist' in v_def) = 0 THEN
    IF position(v_anchor in v_def) = 0 THEN RAISE EXCEPTION 'Music JSON anchor was not found.'; END IF;
    v_def := replace(v_def, v_anchor, v_anchor || E'\n    ''music_playlist'', u.music_playlist,\n    ''voice_message_url'', u.voice_message_url,\n    ''voice_message_asset_id'', u.voice_message_asset_id,');
  END IF;
  IF position('voice_message_asset_id' in v_def) = 0 THEN
    v_anchor := $anchor$'voice_message_url', u.voice_message_url,$anchor$;
    IF position(v_anchor in v_def) = 0 THEN RAISE EXCEPTION 'Voice asset JSON anchor was not found.'; END IF;
    v_def := replace(v_def, v_anchor, v_anchor || E'\n    ''voice_message_asset_id'', u.voice_message_asset_id,');
  END IF;
  v_anchor := $anchor$'photo_alt', m.photo_alt,$anchor$;
  IF position('location_label' in v_def) = 0 THEN
    IF position(v_anchor in v_def) = 0 THEN RAISE EXCEPTION 'Memory location JSON anchor was not found.'; END IF;
    v_def := replace(v_def, v_anchor, v_anchor || E'\n        ''location_label'', m.location_label,\n        ''latitude'', m.latitude,\n        ''longitude'', m.longitude,');
  END IF;
  EXECUTE v_def;
END;
$read_media$;

COMMIT;
