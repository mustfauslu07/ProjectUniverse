import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { accessCookieName, hashAccessToken, openingCookieName } from '@/lib/universe/access';

export const dynamic = 'force-dynamic';
const SLUG = /^[a-z0-9][a-z0-9-]{2,80}$/;

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  if (!SLUG.test(slug)) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
  const cookieStore = await cookies();
  const access = cookieStore.get(accessCookieName(slug))?.value;
  const opening = cookieStore.get(openingCookieName(slug))?.value;
  const supabase = await createServerSupabaseClient();
  const { data: storagePath, error } = await supabase.rpc('get_universe_voice_media_path', {
    p_public_slug: slug,
    p_access_token_hash: access ? hashAccessToken(access) : null,
    p_opening_token_hash: opening ? hashAccessToken(opening) : null,
  });
  if (error || typeof storagePath !== 'string' || !storagePath) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
  try {
    const admin = createAdminSupabaseClient();
    const { data, error: signError } = await admin.storage.from('universe-media').createSignedUrl(storagePath, 300);
    if (signError || !data?.signedUrl) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
    return NextResponse.redirect(data.signedUrl, { status: 307, headers: { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' } });
  } catch {
    return new Response('Media service unavailable', { status: 503, headers: { 'Cache-Control': 'private, no-store' } });
  }
}
