import { createHash, randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { accessCookieName } from '@/lib/universe/access';
import { createRabiaPreviewSessionToken, rabiaPreviewCookieName, verifyRabiaPreviewPassword } from '@/lib/universe/rabia-preview-access';

export const dynamic = 'force-dynamic';

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{2,80}$/;

function noStoreHeaders() {
  return { 'Cache-Control': 'private, no-store, max-age=0' };
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  if (!SLUG_PATTERN.test(slug)) {
    return NextResponse.json({ error: 'Bağlantı veya şifre geçersiz.' }, { status: 400, headers: noStoreHeaders() });
  }

  // Browser-based password checks are same-origin only. Supabase still enforces
  // the database-side per-IP attempt window and temporary lockout.
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite === 'cross-site') {
    return NextResponse.json({ error: 'İstek kaynağı doğrulanamadı.' }, { status: 403, headers: noStoreHeaders() });
  }
  const origin = request.headers.get('origin');
  if (origin) {
    try {
      if (new URL(origin).origin !== new URL(request.url).origin) {
        return NextResponse.json({ error: 'İstek kaynağı doğrulanamadı.' }, { status: 403, headers: noStoreHeaders() });
      }
    } catch {
      return NextResponse.json({ error: 'İstek kaynağı doğrulanamadı.' }, { status: 403, headers: noStoreHeaders() });
    }
  }

  let body: unknown;
  try {
    const rawBody = await request.text();
    if (rawBody.length > 1024) {
      return NextResponse.json({ error: 'İstek boyutu geçersiz.' }, { status: 400, headers: noStoreHeaders() });
    }
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Şifre bilgisi okunamadı.' }, { status: 400, headers: noStoreHeaders() });
  }

  const password = body && typeof body === 'object' && 'password' in body
    ? (body as { password?: unknown }).password
    : null;

  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    return NextResponse.json({ error: 'Şifre 8–72 bayt arasında olmalıdır.' }, { status: 400, headers: noStoreHeaders() });
  }

  // Rabia's visual preview uses a branch-scoped, server-only credential.
  // Production continues to verify against the Supabase password/session tables.
  if (slug === 'demo-journal' && process.env.VERCEL_ENV === 'preview') {
    if (!verifyRabiaPreviewPassword(password)) {
      return NextResponse.json({ error: 'Şifre yanlış.' }, { status: 401, headers: noStoreHeaders() });
    }

    try {
      const response = NextResponse.json({ ok: true }, { headers: noStoreHeaders() });
      response.cookies.set(rabiaPreviewCookieName, createRabiaPreviewSessionToken(), {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60,
      });
      return response;
    } catch (error) {
      console.error('Rabia preview password verification is not configured:', error);
      return NextResponse.json({ error: 'Önizleme erişimi şu anda yapılandırılmamış.' }, { status: 503, headers: noStoreHeaders() });
    }
  }

  const forwardedFor = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const clientIp = request.headers.get('cf-connecting-ip')
    || request.headers.get('x-real-ip')
    || forwardedFor
    || 'unknown';
  const ipHash = createHash('sha256').update(clientIp, 'utf8').digest('hex');

  const accessToken = randomBytes(32).toString('base64url');
  const sessionTokenHash = createHash('sha256').update(accessToken, 'utf8').digest('hex');

  let supabase: ReturnType<typeof createAdminSupabaseClient>;
  try {
    supabase = createAdminSupabaseClient();
  } catch (error) {
    console.error('Project Universe password verification is not configured:', error);
    return NextResponse.json({ error: 'Şifre doğrulama şu anda yapılandırılmamış.' }, { status: 503, headers: noStoreHeaders() });
  }

  const { data, error } = await supabase.rpc('verify_universe_password', {
    p_public_slug: slug,
    p_password: password,
    p_session_token_hash: sessionTokenHash,
    p_ip_hash: ipHash,
  });

  if (error) {
    console.error('Project Universe password verification failed:', error.message);
    return NextResponse.json({ error: 'Şu anda doğrulama yapılamıyor. Lütfen tekrar deneyin.' }, { status: 503, headers: noStoreHeaders() });
  }

  if (data !== true) {
    return NextResponse.json({ error: 'Şifre yanlış veya geçici olarak kilitlendi.' }, { status: 401, headers: noStoreHeaders() });
  }

  const response = NextResponse.json({ ok: true }, { headers: noStoreHeaders() });
  response.cookies.set(accessCookieName(slug), accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60,
  });
  return response;
}
