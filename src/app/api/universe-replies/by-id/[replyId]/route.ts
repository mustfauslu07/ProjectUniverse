import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const headers = { 'Cache-Control': 'private, no-store, max-age=0' };

export async function DELETE(request: Request, context: { params: Promise<{ replyId: string }> }) {
  const { replyId } = await context.params;
  if (!UUID.test(replyId)) return NextResponse.json({ error: 'Yanıt kimliği geçersiz.' }, { status: 400, headers });
  if (request.headers.get('sec-fetch-site') === 'cross-site') return NextResponse.json({ error: 'İstek kaynağı doğrulanamadı.' }, { status: 403, headers });
  const origin = request.headers.get('origin');
  if (origin) {
    try { if (new URL(origin).origin !== new URL(request.url).origin) return NextResponse.json({ error: 'İstek kaynağı doğrulanamadı.' }, { status: 403, headers }); }
    catch { return NextResponse.json({ error: 'İstek kaynağı doğrulanamadı.' }, { status: 403, headers }); }
  }

  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Giriş yapmalısın.' }, { status: 401, headers });
  const { data: reply, error: readError } = await supabase.from('universe_replies')
    .select('id, media_asset_id, owner_id').eq('id', replyId).eq('owner_id', user.id).maybeSingle();
  if (readError || !reply) return NextResponse.json({ error: 'Yanıt bulunamadı veya erişim iznin yok.' }, { status: 404, headers });
  const { error: deleteError } = await supabase.from('universe_replies').delete().eq('id', replyId).eq('owner_id', user.id);
  if (deleteError) return NextResponse.json({ error: 'Yanıt silinemedi.' }, { status: 500, headers });

  if (reply.media_asset_id) {
    try {
      const admin = createAdminSupabaseClient();
      const { data: asset } = await admin.from('media_assets').select('bucket_id, storage_path')
        .eq('id', reply.media_asset_id).eq('owner_id', user.id).maybeSingle();
      if (asset?.bucket_id === 'universe-media' && asset.storage_path.includes('/replies/')) {
        await admin.from('media_assets').delete().eq('id', reply.media_asset_id).eq('owner_id', user.id);
        await admin.storage.from('universe-media').remove([asset.storage_path]);
      }
    } catch (error) {
      console.error('Project Universe reply media cleanup:', error);
    }
  }
  return NextResponse.json({ ok: true }, { headers });
}
