-- Project Universe 0014: editable birthday copy and complete persistence support.
-- Run after 0013_birthday_page_experience.sql.
BEGIN;

ALTER TABLE public.universes
  ADD COLUMN IF NOT EXISTS birthday_message text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS birthday_letter text NOT NULL DEFAULT '';

-- The V2 experience migration widened the table constraint, but the validated
-- save RPC still had its original three-experience allow-list. Preserve its
-- existing security and validation logic while adding the fourth value.
DO $migration$
DECLARE
  v_definition text;
  v_old_list text := '''cosmic-timeline'', ''cinematic-story'', ''memory-journal''';
  v_new_list text := '''cosmic-timeline'', ''cinematic-story'', ''memory-journal'', ''birthday-page''';
BEGIN
  v_definition := pg_catalog.pg_get_functiondef(
    'public.save_universe_draft(uuid,jsonb,jsonb)'::regprocedure
  );

  IF pg_catalog.strpos(v_definition, v_new_list) > 0 THEN
    RAISE NOTICE 'save_universe_draft already allows birthday-page.';
  ELSE
    IF (pg_catalog.length(v_definition) - pg_catalog.length(pg_catalog.replace(v_definition, v_old_list, ''))) / pg_catalog.length(v_old_list) <> 1 THEN
      RAISE EXCEPTION 'Could not find exactly one expected experience allow-list in save_universe_draft; no function change was applied.';
    END IF;
    v_definition := pg_catalog.replace(v_definition, v_old_list, v_new_list);
    EXECUTE v_definition;
  END IF;
END;
$migration$;

-- Owners can persist birthday copy without receiving direct table-write access.
CREATE OR REPLACE FUNCTION public.save_birthday_content(
  p_universe_id uuid,
  p_message text,
  p_letter text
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
  IF pg_catalog.length(coalesce(p_message, '')) > 420 THEN
    RAISE EXCEPTION 'Doğum günü mesajı en fazla 420 karakter olabilir.' USING errcode = '22023';
  END IF;
  IF pg_catalog.length(coalesce(p_letter, '')) > 1800 THEN
    RAISE EXCEPTION 'Doğum günü mektubu en fazla 1800 karakter olabilir.' USING errcode = '22023';
  END IF;

  UPDATE public.universes
  SET birthday_message = coalesce(p_message, ''),
      birthday_letter = coalesce(p_letter, '')
  WHERE id = p_universe_id
    AND owner_id = v_owner_id
    AND status IN ('draft', 'published');

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Evren bulunamadı veya düzenleme yetkiniz yok.' USING errcode = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.save_birthday_content(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_birthday_content(uuid, text, text) TO authenticated;

-- Include the custom copy in both public read paths (unlisted and password links).
DO $migration$
DECLARE
  v_signature text;
  v_definition text;
  v_anchor text := '''meeting_caption'', u.meeting_caption,';
  v_message_marker text := '''birthday_message'', u.birthday_message,';
  v_replacement text := v_anchor || E'\n    ''birthday_message'', u.birthday_message,\n    ''birthday_letter'', u.birthday_letter,';
  v_signatures text[] := ARRAY[
    'public.get_unlisted_universe_by_slug(text)',
    'public.get_universe_by_slug(text,text)'
  ];
BEGIN
  FOREACH v_signature IN ARRAY v_signatures LOOP
    v_definition := pg_catalog.pg_get_functiondef(v_signature::regprocedure);

    IF pg_catalog.strpos(v_definition, v_message_marker) > 0 THEN
      RAISE NOTICE '% already returns birthday copy.', v_signature;
    ELSE
      IF (pg_catalog.length(v_definition) - pg_catalog.length(pg_catalog.replace(v_definition, v_anchor, ''))) / pg_catalog.length(v_anchor) <> 1 THEN
        RAISE EXCEPTION 'Could not find exactly one meeting_caption JSON field in %; no read function change was applied.', v_signature;
      END IF;
      v_definition := pg_catalog.replace(v_definition, v_anchor, v_replacement);
      EXECUTE v_definition;
    END IF;
  END LOOP;
END;
$migration$;

COMMIT;