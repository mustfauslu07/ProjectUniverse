-- Configure the published Rabia gift to open at midnight in Europe/Istanbul.
-- Kept as a separate data migration so a missing row fails loudly rather than silently.
DO $migration$
DECLARE
  v_updated_id uuid;
BEGIN
  UPDATE public.universes
  SET release_at = timestamptz '2026-12-30 00:00:00 Europe/Istanbul'
  WHERE public_slug = 'demo-journal'
    AND status = 'published'
  RETURNING id INTO v_updated_id;

  IF v_updated_id IS NULL THEN
    RAISE EXCEPTION 'Published Rabia universe was not found; release time was not changed.';
  END IF;
END;
$migration$;
