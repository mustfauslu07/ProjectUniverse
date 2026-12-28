-- Project Universe 0018: Memory Journal finale controls.
-- Apply once after 0017_gift_delivery_replies_and_revisions.sql.
BEGIN;

ALTER TABLE public.universes
  ADD COLUMN IF NOT EXISTS birthday_fireworks_count integer NOT NULL DEFAULT 32;

ALTER TABLE public.universes
  DROP CONSTRAINT IF EXISTS universes_birthday_fireworks_count_check;
ALTER TABLE public.universes
  ADD CONSTRAINT universes_birthday_fireworks_count_check
  CHECK (birthday_fireworks_count BETWEEN 8 AND 100);

-- Persist the count through the same owner-checked RPC as birthday copy.
CREATE OR REPLACE FUNCTION public.save_birthday_content(
  p_universe_id uuid,
  p_message text,
  p_letter text,
  p_fireworks_count integer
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
  IF p_fireworks_count IS NULL OR p_fireworks_count < 8 OR p_fireworks_count > 100 THEN
    RAISE EXCEPTION 'Havai fişek sayısı 8 ile 100 arasında olmalı.' USING errcode = '22023';
  END IF;

  UPDATE public.universes
  SET birthday_message = coalesce(p_message, ''),
      birthday_letter = coalesce(p_letter, ''),
      birthday_fireworks_count = p_fireworks_count
  WHERE id = p_universe_id
    AND owner_id = v_owner_id
    AND status IN ('draft', 'published');

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Evren bulunamadı veya düzenleme yetkiniz yok.' USING errcode = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.save_birthday_content(uuid, text, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_birthday_content(uuid, text, text, integer) TO authenticated;

-- Return the fireworks count through both existing public gift read functions.
DO $migration$
DECLARE
  v_signature text;
  v_definition text;
  v_anchor text := '''birthday_letter'', u.birthday_letter,';
  v_count_marker text := '''birthday_fireworks_count'', u.birthday_fireworks_count,';
  v_replacement text := v_anchor || E'\n    ''birthday_fireworks_count'', u.birthday_fireworks_count,';
  v_signatures text[] := ARRAY[
    'public.get_unlisted_universe_by_slug(text)',
    'public.get_universe_by_slug(text,text,text)'
  ];
BEGIN
  FOREACH v_signature IN ARRAY v_signatures LOOP
    v_definition := pg_catalog.pg_get_functiondef(v_signature::regprocedure);

    IF pg_catalog.strpos(v_definition, v_count_marker) > 0 THEN
      RAISE NOTICE '% already returns birthday fireworks count.', v_signature;
    ELSE
      IF (pg_catalog.length(v_definition) - pg_catalog.length(pg_catalog.replace(v_definition, v_anchor, ''))) / pg_catalog.length(v_anchor) <> 1 THEN
        RAISE EXCEPTION 'Could not find exactly one birthday_letter JSON field in %; no read function change was applied.', v_signature;
      END IF;
      v_definition := pg_catalog.replace(v_definition, v_anchor, v_replacement);
      EXECUTE v_definition;
    END IF;
  END LOOP;
END;
$migration$;

COMMIT;
