import { createHash, randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { accessCookieName, hashAccessToken, openingCookieName } from '@/lib/universe/access';

export const dynamic = 'force-dynamic';
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{2,80}$/;
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const ALLOWED_MEDIA = new Map<string, { kind: 'photo' | 'audio'; ext: string }>([
  ['image/jpeg', { kind: 'photo', ext: 'jpg' }], ['image/png', { kind: 'photo', ext: 'png' }], ['image/webp', { kind: 'photo', ext: 'webp' }],
  ['audio/mpeg', { kind: 'audio', ext: 'mp3' }], ['audio/mp4', { kind: 'audio', ext: 'm4a' }], ['audio/ogg', { kind: 'audio', ext: 'ogg' }],
  ['audio/webm', { kind: 'audio', ext: 'webm' }], ['audio/wav', { kind: 'audio', ext: 'wav' }],
]);
function noStore() { return { 'Cache-Control': 'private, no-store, max-age=0' }; }
function hasValidSignature(bytes: Uint8Array, mime: string) {
  if (mime === 'image/jpeg') return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === 'image/png') return bytes.length >= 8 && [0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a].every((value, i) => bytes[i] === value);
  if (mime === 'image/webp') return bytes.length >= 12 && String.fromCharCode(...bytes.slice(0,4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8,12)) === 'WEBP';
  if (mime === 'audio/mpeg') return bytes.length >= 3 && (String.fromCharCode(...bytes.slice(0,3)) === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0));
  if (mime === 'audio/mp4') return bytes.length >= 12 && String.fromCharCode(...bytes.slice(4,8)) === 'ftyp';
  if (mime === 'audio/ogg') return bytes.length >= 4 && String.fromCharCode(...bytes.slice(0,4)) === 'OggS';
  if (mime === 'audio/webm') return bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  if (mime === 'audio/wav') return bytes.length >= 12 && String.fromCharCode(...bytes.slice(0,4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8,12)) === 'WAVE';
  return false;
}
function isSameOrigin(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') return false;
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try { return new URL(origin).origin === new URL(request.url).origin; } catch { return false; }
}

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  if (!SLUG_PATTERN.test(slug)) return NextResponse.json({ error: 'Bağlantı geçersiz.' }, { status: 400, headers: noStore() });
  if (!isSameOrigin(request)) return NextResponse.json({ error: 'İstek kaynağı doğrulanamadı.' }, { status: 403, headers: noStore() });

  const declaredLength = Number(request.headers.get('content-length') || 0);
  if (declaredLength > MAX_FILE_BYTES + 64 * 1024) return NextResponse.json({ error: 'Gönderi boyutu 8 MB sınırını aşıyor.' }, { status: 413, headers: noStore() });
  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: 'Yanıt formu okunamadı.' }, { status: 400, headers: noStore() }); }
  const senderName = String(form.get('senderName') || '').trim().slice(0, 80);
  const message = String(form.get('message') || '').trim();
  const candidate = form.get('attachment');
  const file = candidate instanceof File && candidate.size > 0 ? candidate : null;
  if (message.length > 2000) return NextResponse.json({ error: 'Mesaj en fazla 2000 karakter olabilir.' }, { status: 400, headers: noStore() });
  if (!message && !file) return NextResponse.json({ error: 'Bir mesaj yaz veya dosya ekle.' }, { status: 400, headers: noStore() });
  if (file && (file.size > MAX_FILE_BYTES || !ALLOWED_MEDIA.has(file.type))) {
    return NextResponse.json({ error: 'Dosya türü desteklenmiyor veya 8 MB sınırını aşıyor.' }, { status: 400, headers: noStore() });
  }
  if (file) {
    const signature = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    if (!hasValidSignature(signature, file.type)) return NextResponse.json({ error: 'Dosyanın gerçek biçimi seçilen türle eşleşmiyor.' }, { status: 400, headers: noStore() });
  }

  const cookieStore = await cookies();
  const accessToken = cookieStore.get(accessCookieName(slug))?.value;
  const openingToken = cookieStore.get(openingCookieName(slug))?.value;
  const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const salt = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_URL || 'project-universe';
  const ipHash = createHash('sha256').update(`${salt}:${ip}`, 'utf8').digest('hex');

  let admin: ReturnType<typeof createAdminSupabaseClient>;
  try { admin = createAdminSupabaseClient(); } catch (error) {
    console.error('Project Universe reply storage is not configured:', error);
    return NextResponse.json({ error: 'Yanıt servisi henüz yapılandırılmamış.' }, { status: 503, headers: noStore() });
  }

  const { data: contextData, error: accessError } = await admin.rpc('authorize_universe_reply', {
    p_public_slug: slug,
    p_access_token_hash: accessToken ? hashAccessToken(accessToken) : null,
    p_opening_token_hash: openingToken ? hashAccessToken(openingToken) : null,
    p_ip_hash: ipHash,
  });
  if (accessError) {
    console.error('Project Universe reply authorization:', accessError.message);
    return NextResponse.json({ error: 'Yanıt izni doğrulanamadı.' }, { status: 503, headers: noStore() });
  }
  const ctx = contextData && typeof contextData === 'object' ? contextData as { universe_id?: string; owner_id?: string } : null;
  if (!ctx?.universe_id || !ctx.owner_id) return NextResponse.json({ error: 'Bu evrene yanıt gönderilemiyor. Erişim süresi dolmuş veya yanıtlar kapalı olabilir.' }, { status: 403, headers: noStore() });

  let uploadedPath: string | null = null;
  let mediaId: string | null = null;
  let mediaKind: 'photo' | 'audio' | null = null;
  try {
    if (file) {
      const kind = ALLOWED_MEDIA.get(file.type);
      if (!kind) return NextResponse.json({ error: 'Dosya türü desteklenmiyor.' }, { status: 400, headers: noStore() });
      const extension = kind.ext;
      uploadedPath = `${ctx.owner_id}/${ctx.universe_id}/replies/${randomUUID()}.${extension}`;
      const bytes = Buffer.from(await file.arrayBuffer());
      const { error: uploadError } = await admin.storage.from('universe-media').upload(uploadedPath, bytes, {
        contentType: file.type, cacheControl: '3600', upsert: false,
      });
      if (uploadError) throw uploadError;
      const { data: asset, error: assetError } = await admin.from('media_assets').insert({
        owner_id: ctx.owner_id, universe_id: ctx.universe_id, bucket_id: 'universe-media', storage_path: uploadedPath,
        media_kind: kind.kind, mime_type: file.type, byte_size: file.size, original_filename: file.name.slice(0, 180),
      }).select('id').single();
      if (assetError || !asset?.id) throw assetError || new Error('Media ID could not be created.');
      mediaId = asset.id;
      mediaKind = kind.kind;
    }

    const { error: insertError } = await admin.from('universe_replies').insert({
      universe_id: ctx.universe_id, owner_id: ctx.owner_id, sender_name: senderName, message,
      media_asset_id: mediaId, media_kind: mediaKind,
    });
    if (insertError) throw insertError;
    return NextResponse.json({ ok: true }, { headers: noStore() });
  } catch (error) {
    if (uploadedPath) await admin.storage.from('universe-media').remove([uploadedPath]).catch(() => undefined);
    if (mediaId) await admin.from('media_assets').delete().eq('id', mediaId);
    console.error('Project Universe recipient reply save:', error);
    return NextResponse.json({ error: 'Yanıt kaydedilemedi. Tekrar deneyin.' }, { status: 500, headers: noStore() });
  }
}
