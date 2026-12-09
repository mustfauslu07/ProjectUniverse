-- Project Universe: restrict direct customer writes.
-- All universe and memory writes must go through the validated RPC.

ALTER FUNCTION public.save_universe_draft(uuid, jsonb, jsonb)
SECURITY DEFINER;

ALTER FUNCTION public.save_universe_draft(uuid, jsonb, jsonb)
SET search_path = '';

-- Remove table-level write permissions.
REVOKE INSERT, UPDATE, DELETE ON TABLE public.universes FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.memories FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.media_assets FROM authenticated;

-- Remove column-level grants inherited from migrations 0001-0003.
REVOKE INSERT (
  owner_id, slug, experience, locale, title,
  intro_eyebrow, intro_line_one, intro_line_two, enter_label,
  person_one_label, person_two_label, meeting_date, meeting_caption,
  memories_label, scroll_hint, theme, comet_duration,
  music_enabled, access_mode, music_url, draft_hosting_days
) ON TABLE public.universes FROM authenticated;

REVOKE UPDATE (
  slug, experience, locale, title,
  intro_eyebrow, intro_line_one, intro_line_two, enter_label,
  person_one_label, person_two_label, meeting_date, meeting_caption,
  memories_label, scroll_hint, theme, comet_duration,
  music_enabled, access_mode, music_url, draft_hosting_days
) ON TABLE public.universes FROM authenticated;

-- Keep authenticated owner-only reads.
GRANT SELECT ON TABLE public.universes, public.memories, public.media_assets
TO authenticated;

-- Replace broad management policies with read-only policies.
DROP POLICY IF EXISTS "owners_manage_own_universes" ON public.universes;
DROP POLICY IF EXISTS "owners_read_own_universes" ON public.universes;

CREATE POLICY "owners_read_own_universes"
ON public.universes
FOR SELECT TO authenticated
USING (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "owners_manage_own_memories" ON public.memories;
DROP POLICY IF EXISTS "owners_read_own_memories" ON public.memories;

CREATE POLICY "owners_read_own_memories"
ON public.memories
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.universes u
    WHERE u.id = memories.universe_id
      AND u.owner_id = (SELECT auth.uid())
  )
);

DROP POLICY IF EXISTS "owners_manage_own_media_metadata" ON public.media_assets;
DROP POLICY IF EXISTS "owners_read_own_media_metadata" ON public.media_assets;

CREATE POLICY "owners_read_own_media_metadata"
ON public.media_assets
FOR SELECT TO authenticated
USING (
  owner_id = (SELECT auth.uid())
  AND split_part(storage_path, '/', 1) = (SELECT auth.uid())::text
);

-- Keep the draft RPC callable only by authenticated users.
REVOKE ALL ON FUNCTION public.save_universe_draft(uuid, jsonb, jsonb)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.save_universe_draft(uuid, jsonb, jsonb)
TO authenticated;
