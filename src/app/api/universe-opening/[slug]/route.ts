import { createHash, randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { accessCookieName, hashAccessToken, openingCookieName } from '@/lib/universe/access';

export const dynamic = 'force-dynamic';
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{2,80}$/;

function noStore() { return { 'Cache-Control': 'private, no-store, max-age=0' }; }
function sameOrigin(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') return false;
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try { return new URL(origin).origin === new URL(request.url).origin; } catch { return false; }
}

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  if (!SLUG_PATTERN.test(slug)) return NextResponse.json({ error: 'Bağlantı geçersiz.' }, { status: 400, headers: noStore() });
  if (!sameOrigin(request)) return NextResponse.json({ error: 'İstek kaynağı doğrulanamadı.' }, { status: 403, headers: noStore() });

  let body: unknown;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, 'utf8') > 2048) throw new Error('too-large');
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'Açılış bilgisi okunamadı.' }, { status: 400, headers: noStore() });
  }
  const answer = body && typeof body === 'object' && 'answer' in body ? (body as { answer?: unknown }).answer : '';
  if (typeof answer !== 'string' || answer.length > 72) return NextResponse.json({ error: 'Cevap geçersiz.' }, { status: 400, headers: noStore() });

  const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const salt = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_URL || 'project-universe';
  const ipHash = createHash('sha256').update(`${salt}:${ip}`, 'utf8').digest('hex');
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(accessCookieName(slug))?.value;
  const token = randomBytes(32).toString('base64url');
  const tokenHash = createHash('sha256').update(token, 'utf8').digest('hex');

  try {
    const admin = createAdminSupabaseClient();
    const { data, error } = await admin.rpc('verify_universe_opening', {
      p_public_slug: slug,
      p_answer: answer.trim() || null,
      p_session_token_hash: tokenHash,
      p_ip_hash: ipHash,
      p_access_token_hash: accessToken ? hashAccessToken(accessToken) : null,
    });
    if (error) {
      console.error('Project Universe opening verification:', error.message);
      return NextResponse.json({ error: 'Açılış şu anda doğrulanamıyor. Tekrar dene.' }, { status: 503, headers: noStore() });
    }
    if (data !== true) return NextResponse.json({ error: 'Cevap yanlış veya çok fazla deneme yapıldı.' }, { status: 401, headers: noStore() });

    const response = NextResponse.json({ ok: true }, { headers: noStore() });
    response.cookies.set(openingCookieName(slug), token, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 2 * 60 * 60,
    });
    return response;
  } catch (error) {
    console.error('Project Universe opening is not configured:', error);
    return NextResponse.json({ error: 'Açılış servisi yapılandırılmamış.' }, { status: 503, headers: noStore() });
  }
}
