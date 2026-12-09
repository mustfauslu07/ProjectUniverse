-- Ensure the private media bucket exists even if an earlier UPDATE found no row.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('universe-media', 'universe-media', false, 10485760, ARRAY['image/jpeg']::text[])
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/jpeg']::text[];
