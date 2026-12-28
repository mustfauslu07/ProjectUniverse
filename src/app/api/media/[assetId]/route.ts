import { cookies } from 'next/headers';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { accessCookieName, openingCookieName, hashAccessToken } from '@/lib/universe/access';

export const dynamic = 'force-dynamic';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{2,80}$/;

function notFoundResponse() {
  return new Response('Not found', {
    status: 404,
    headers: {
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function unavailableResponse() {
  return new Response('Media delivery unavailable', {
    status: 503,
    headers: {
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function redirectToSignedUrl(signedUrl: string) {
  return new Response(null, {
    status: 307,
    headers: {
      Location: signedUrl,
      'Cache-Control': 'private, no-store, max-age=0',
      'Referrer-Policy': 'no-referrer',
    },
  });
}

export async function GET(
  request: Request,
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

  const accessSlug = new URL(request.url).searchParams.get('access');

  // Password-protected public media is signed with the server-only service role
  // after the database validates the HttpOnly access-session cookie.
  if (!storagePath && accessSlug) {
    if (!SLUG_PATTERN.test(accessSlug)) return notFoundResponse();

    const cookieStore = await cookies();
    const accessToken = cookieStore.get(accessCookieName(accessSlug))?.value;
    const openingToken = cookieStore.get(openingCookieName(accessSlug))?.value;
    if (accessToken) {

    const { data: privatePath, error } = await supabase.rpc('get_password_universe_media_path', {
      p_asset_id: assetId,
      p_public_slug: accessSlug,
      p_session_token_hash: hashAccessToken(accessToken),
      p_opening_token_hash: openingToken ? hashAccessToken(openingToken) : null,
    });

    if (error || typeof privatePath !== 'string' || !privatePath) return notFoundResponse();

    try {
      const admin = createAdminSupabaseClient();
      const { data: signed, error: signingError } = await admin
        .storage
        .from('universe-media')
        .createSignedUrl(privatePath, 300);

      if (signingError || !signed?.signedUrl) return notFoundResponse();
      return redirectToSignedUrl(signed.signedUrl);
    } catch (error) {
      console.error('Project Universe protected media delivery:', error);
      return unavailableResponse();
    }
    }
  }

  // Visitors can resolve a photo only while it remains attached to an active,
  // published, unlisted universe. The RPC returns no path for expired/private media.
  if (!storagePath) {
    const cookieStore = await cookies();
    const openingToken = accessSlug ? cookieStore.get(openingCookieName(accessSlug))?.value : undefined;
    const { data, error } = await supabase.rpc('get_public_universe_media_paths', {
      p_asset_ids: [assetId],
      p_opening_token_hash: openingToken ? hashAccessToken(openingToken) : null,
    });

    if (error) return notFoundResponse();

    const entries = Array.isArray(data)
      ? data as unknown as Array<{ asset_id: string; storage_path: string }>
      : [];
    const publicAsset = entries.find((entry) => entry.asset_id === assetId);
    if (!publicAsset?.storage_path) return notFoundResponse();

    storagePath = publicAsset.storage_path;
  }

  const { data: signed, error: signingError } = await supabase
    .storage
    .from('universe-media')
    .createSignedUrl(storagePath, 300);

  if (signingError || !signed?.signedUrl) return notFoundResponse();
  return redirectToSignedUrl(signed.signedUrl);
}
