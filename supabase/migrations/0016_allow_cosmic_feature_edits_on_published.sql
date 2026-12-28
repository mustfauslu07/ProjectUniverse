-- 0016: keep Cosmic Timeline settings editable after a universe is published.
-- 0010 already allows save_universe_draft and photo operations on published rows;
-- 0015 introduced save_cosmic_features later but retained its draft-only guard.
-- This migration widens only that owner-checked guard. Archived rows remain locked.
BEGIN;

DO $migration$
DECLARE
  v_signature text := 'public.save_cosmic_features(uuid,text,timestamptz,text,double precision,double precision,text,text,timestamptz)';
  v_definition text;
  v_old text := 'status = ''draft''';
  v_new text := 'status IN (''draft'', ''published'')';
  v_count integer;
BEGIN
  IF pg_catalog.to_regprocedure(v_signature) IS NULL THEN
    RAISE EXCEPTION 'public.save_cosmic_features was not found. Apply migration 0015 first.';
  END IF;

  v_definition := pg_catalog.pg_get_functiondef(v_signature::regprocedure);

  IF pg_catalog.strpos(v_definition, v_new) > 0 THEN
    RAISE NOTICE 'save_cosmic_features already allows published-universe edits.';
  ELSE
    v_count := (pg_catalog.length(v_definition) - pg_catalog.length(pg_catalog.replace(v_definition, v_old, ''))) / pg_catalog.length(v_old);
    IF v_count <> 1 THEN
      RAISE EXCEPTION 'Expected exactly one draft-only status guard in save_cosmic_features; found %.', v_count;
    END IF;

    v_definition := pg_catalog.replace(v_definition, v_old, v_new);
    EXECUTE v_definition;

    IF pg_catalog.strpos(
      pg_catalog.pg_get_functiondef(v_signature::regprocedure),
      v_new
    ) = 0 THEN
      RAISE EXCEPTION 'save_cosmic_features status guard update could not be verified.';
    END IF;
  END IF;
END;
$migration$;

REVOKE ALL ON FUNCTION public.save_cosmic_features(uuid, text, timestamptz, text, double precision, double precision, text, text, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_cosmic_features(uuid, text, timestamptz, text, double precision, double precision, text, text, timestamptz) TO authenticated;

COMMIT;
