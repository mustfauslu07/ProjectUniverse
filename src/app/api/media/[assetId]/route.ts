import { createServerSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function notFoundResponse() {
  return new Response('Not found', {
    status: 404,
    headers: {
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ assetId: string }> },
) {
  const { assetId } = await context.params;
  if (!UUID_PATTERN.test(assetId)) return notFoundResponse();

  const supabase = await createServerSupabaseClient();
  const { data: authData } = await supabase.auth.getUser();

  let storagePath: string | null = null;

  // Signed-in owners can resolve their own draft and published media.
  if (authData.user) {
    const { data: ownedAsset } = await supabase
      .from('media_assets')
      .select('storage_path')
      .eq('id', assetId)
      .eq('owner_id', authData.user.id)
      .maybeSingle();

    if (ownedAsset?.storage_path) storagePath = ownedAsset.storage_path;
  }

  // Visitors can resolve a photo only while it remains attached to an active,
  // published, unlisted universe. The RPC returns no path for expired or private media.
  if (!storagePath) {
    const { data, error } = await supabase.rpc('get_public_universe_media_paths', {
      p_asset_ids: [assetId],
    });

    if (error) return notFoundResponse();

    const entries = Array.isArray(data)
      ? data as unknown as Array<{ asset_id: string; storage_path: string }>
      : [];
    const publicAsset = entries.find((entry) => entry.asset_id === assetId);
    if (!publicAsset?.storage_path) return notFoundResponse();

    storagePath = publicAsset.storage_path;
  }

  // A new short-lived URL is created for each image request, never embedded in
  // the page payload. This prevents long-open pages from retaining expired URLs.
  const { data: signed, error: signingError } = await supabase
    .storage
    .from('universe-media')
    .createSignedUrl(storagePath, 300);

  if (signingError || !signed?.signedUrl) return notFoundResponse();

  return new Response(null, {
    status: 307,
    headers: {
      Location: signed.signedUrl,
      'Cache-Control': 'private, no-store, max-age=0',
      'Referrer-Policy': 'no-referrer',
    },
  });
}