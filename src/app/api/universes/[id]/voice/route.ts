import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_BYTES = 15 * 1024 * 1024;
const TYPES = new Map<string, string>([['audio/mpeg','mp3'],['audio/mp4','m4a'],['audio/ogg','ogg'],['audio/webm','webm'],['audio/wav','wav']]);
const headers = { 'Cache-Control': 'private, no-store, max-age=0' };
function hasValidAudioSignature(bytes: Uint8Array, mime: string) {
  if (mime === 'audio/mpeg') return bytes.length >= 3 && (String.fromCharCode(...bytes.slice(0,3)) === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0));
  if (mime === 'audio/mp4') return bytes.length >= 12 && String.fromCharCode(...bytes.slice(4,8)) === 'ftyp';
  if (mime === 'audio/ogg') return bytes.length >= 4 && String.fromCharCode(...bytes.slice(0,4)) === 'OggS';
  if (mime === 'audio/webm') return bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  if (mime === 'audio/wav') return bytes.length >= 12 && String.fromCharCode(...bytes.slice(0,4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8,12)) === 'WAVE';
  return false;
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!UUID.test(id)) return NextResponse.json({ error: 'Evren kimliği geçersiz.' }, { status: 400, headers });
  const origin = request.headers.get('origin');
  if (request.headers.get('sec-fetch-site') === 'cross-site' || (origin && new URL(origin).origin !== new URL(request.url).origin)) {
    return NextResponse.json({ error: 'İstek kaynağı doğrulanamadı.' }, { status: 403, headers });
  }
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Giriş yapmalısın.' }, { status: 401, headers });

  const declaredLength = Number(request.headers.get('content-length') || 0);
  if (declaredLength > MAX_BYTES + 64 * 1024) return NextResponse.json({ error: 'Dosya 15 MB sınırını aşıyor.' }, { status: 413, headers });
  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: 'Ses dosyası okunamadı.' }, { status: 400, headers }); }
  const candidate = form.get('file');
  if (!(candidate instanceof File) || !candidate.size) return NextResponse.json({ error: 'Bir ses dosyası seç.' }, { status: 400, headers });
  const extension = TYPES.get(candidate.type);
  if (!extension || candidate.size > MAX_BYTES) return NextResponse.json({ error: 'MP3, M4A, OGG, WebM veya WAV dosyası seç; sınır 15 MB.' }, { status: 400, headers });
  const signature = new Uint8Array(await candidate.slice(0, 16).arrayBuffer());
  if (!hasValidAudioSignature(signature, candidate.type)) return NextResponse.json({ error: 'Dosyanın gerçek biçimi seçilen ses türüyle eşleşmiyor.' }, { status: 400, headers });

  const { data: universe, error: ownerError } = await supabase.from('universes').select('id, owner_id').eq('id', id).eq('owner_id', user.id).maybeSingle();
  if (ownerError || !universe) return NextResponse.json({ error: 'Evren bulunamadı veya erişim iznin yok.' }, { status: 404, headers });

  let admin: ReturnType<typeof createAdminSupabaseClient>;
  try { admin = createAdminSupabaseClient(); } catch { return NextResponse.json({ error: 'Özel medya servisi yapılandırılmamış.' }, { status: 503, headers }); }
  const storagePath = `${user.id}/${id}/voice/${randomUUID()}.${extension}`;
  const bytes = Buffer.from(await candidate.arrayBuffer());
  const { error: uploadError } = await admin.storage.from('universe-media').upload(storagePath, bytes, {
    contentType: candidate.type, cacheControl: '3600', upsert: false,
  });
  if (uploadError) return NextResponse.json({ error: 'Ses dosyası depoya yüklenemedi.' }, { status: 500, headers });

  const { data: asset, error: assetError } = await admin.from('media_assets').insert({
    owner_id: user.id, universe_id: id, bucket_id: 'universe-media', storage_path: storagePath,
    media_kind: 'audio', mime_type: candidate.type, byte_size: candidate.size,
    original_filename: candidate.name.slice(0, 180),
  }).select('id').single();
  if (assetError || !asset?.id) {
    await admin.storage.from('universe-media').remove([storagePath]);
    return NextResponse.json({ error: 'Ses dosyası kaydı oluşturulamadı.' }, { status: 500, headers });
  }

  const { error: attachError } = await supabase.rpc('set_universe_voice_asset', { p_universe_id: id, p_asset_id: asset.id });
  if (attachError) {
    await admin.storage.from('universe-media').remove([storagePath]);
    await admin.from('media_assets').delete().eq('id', asset.id).eq('owner_id', user.id);
    return NextResponse.json({ error: attachError.message }, { status: 500, headers });
  }
  return NextResponse.json({ ok: true, assetId: asset.id, name: candidate.name }, { headers });
}
