import { createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { accessCookieName, hashAccessToken, openingCookieName } from '@/lib/universe/access';

export const dynamic = 'force-dynamic';
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{2,80}$/;
const NO_STORE = { 'Cache-Control': 'private, no-store, max-age=0' };
const VISIT_SESSION_SECONDS = 30 * 60;

function visitCookieName(slug: string) {
  return `pu_visit_${slug.replace(/[^a-z0-9-]/g, '').slice(0, 80)}`;
}

function isSameOrigin(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') return false;
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try { return new URL(origin).origin === new URL(request.url).origin; }
  catch { return false; }
}

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  if (!SLUG_PATTERN.test(slug)) {
    return NextResponse.json({ error: 'Bağlantı geçersiz.' }, { status: 400, headers: NO_STORE });
  }
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'İstek kaynağı doğrulanamadı.' }, { status: 403, headers: NO_STORE });
  }

  const cookieStore = await cookies();
  const cookieName = visitCookieName(slug);
  const currentToken = cookieStore.get(cookieName)?.value;
  const visitorToken = currentToken && /^[A-Za-z0-9_-]{32,64}$/.test(currentToken)
    ? currentToken
    : randomBytes(32).toString('base64url');
  const visitorSessionHash = createHash('sha256').update(visitorToken, 'utf8').digest('hex');
  const accessToken = cookieStore.get(accessCookieName(slug))?.value;
  const openingToken = cookieStore.get(openingCookieName(slug))?.value;

  try {
    const admin = createAdminSupabaseClient();
    const { error } = await admin.rpc('record_universe_visit', {
      p_public_slug: slug,
      p_access_token_hash: accessToken ? hashAccessToken(accessToken) : null,
      p_opening_token_hash: openingToken ? hashAccessToken(openingToken) : null,
      p_visitor_session_hash: visitorSessionHash,
    });
    if (error) {
      console.error('Project Universe visit tracking failed:', error.message);
      return NextResponse.json({ error: 'Ziyaret kaydedilemedi.' }, { status: 503, headers: NO_STORE });
    }

    const response = NextResponse.json({ ok: true }, { headers: NO_STORE });
    response.cookies.set(cookieName, visitorToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: VISIT_SESSION_SECONDS,
    });
    return response;
  } catch (error) {
    console.error('Project Universe visit tracking is not configured:', error);
    return NextResponse.json({ error: 'Ziyaret servisi yapılandırılmamış.' }, { status: 503, headers: NO_STORE });
  }
}
