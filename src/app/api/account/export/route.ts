import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const noStore = { 'Cache-Control': 'private, no-store, max-age=0', 'X-Content-Type-Options': 'nosniff' };

export async function GET() {
  let supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
  try { supabase = await createServerSupabaseClient(); }
  catch { return NextResponse.json({ error: 'Hesap bağlantısı yapılandırılmamış.' }, { status: 503, headers: noStore }); }

  const requestHeaders = await headers();
  if (requestHeaders.get('sec-fetch-site') === 'cross-site') return NextResponse.json({ error: 'İstek kaynağı doğrulanamadı.' }, { status: 403, headers: noStore });

  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return NextResponse.json({ error: 'Bu dosyayı indirmek için giriş yapmalısın.' }, { status: 401, headers: noStore });

  const { data: universes, error: universeError } = await supabase
    .from('universes')
    .select('id, slug, public_slug, experience, locale, title, intro_eyebrow, intro_line_one, intro_line_two, enter_label, person_one_label, person_two_label, meeting_date, meeting_caption, birthday_message, birthday_letter, birthday_fireworks_count, cosmic_merge_message, sky_event_at, sky_location, sky_latitude, sky_longitude, capsule_title, capsule_message, capsule_unlock_at, memories_label, scroll_hint, theme, comet_duration, music_enabled, music_url, music_asset_id, music_playlist, voice_message_url, voice_message_asset_id, access_mode, status, hosting_plan_code, draft_hosting_days, hosting_expires_at, published_at, release_at, opening_mode, opening_title, opening_message, welcome_message, opening_question, opening_hint, recipient_replies_enabled, recipient_reply_prompt, link_expires_at, public_link_rotated_at, created_at, updated_at')
    .eq('owner_id', auth.user.id)
    .order('created_at', { ascending: true });
  if (universeError) return NextResponse.json({ error: 'Evren verileri dışa aktarılamadı. Önce Supabase migration 0018 uygulanmalı.' }, { status: 500, headers: noStore });

  const universeIds = (universes ?? []).map((item) => item.id);
  let memories: unknown[] = [];
  let mediaAssets: unknown[] = [];
  let orders: unknown[] = [];

  if (universeIds.length) {
    const { data, error } = await supabase.from('memories')
      .select('id, universe_id, event_date, title, body, photo_asset_id, photo_alt, location_label, latitude, longitude, appear_at, sort_order, created_at, updated_at')
      .in('universe_id', universeIds).order('sort_order', { ascending: true });
    if (error) return NextResponse.json({ error: 'Anı verileri dışa aktarılamadı.' }, { status: 500, headers: noStore });
    memories = data ?? [];
  }

  const { data: assets, error: assetError } = await supabase.from('media_assets')
    .select('id, universe_id, media_kind, mime_type, byte_size, original_filename, created_at')
    .eq('owner_id', auth.user.id).order('created_at', { ascending: true });
  if (assetError) return NextResponse.json({ error: 'Medya kayıtları dışa aktarılamadı.' }, { status: 500, headers: noStore });
  mediaAssets = assets ?? [];

  let replies: unknown[] = [];
  if (universeIds.length) {
    const { data: replyRows, error: replyError } = await supabase.from('universe_replies')
      .select('id, universe_id, sender_name, message, media_asset_id, media_kind, created_at')
      .eq('owner_id', auth.user.id).order('created_at', { ascending: true });
    if (replyError) return NextResponse.json({ error: 'Alıcı yanıtları dışa aktarılamadı.' }, { status: 500, headers: noStore });
    replies = replyRows ?? [];
  }

  const { data: orderRows, error: orderError } = await supabase.from('orders')
    .select('id, universe_id, package_code, order_status, currency, amount_minor, hosting_days, created_at, paid_at')
    .eq('owner_id', auth.user.id).order('created_at', { ascending: true });
  if (orderError) return NextResponse.json({ error: 'Sipariş verileri dışa aktarılamadı.' }, { status: 500, headers: noStore });
  orders = orderRows ?? [];

  const { data: profile } = await supabase.from('customer_profiles')
    .select('full_name, phone, created_at, updated_at').eq('user_id', auth.user.id).maybeSingle();

  const payload = {
    schema: 'project-universe-account-export-v2',
    exportedAt: new Date().toISOString(),
    account: { id: auth.user.id, email: auth.user.email ?? null, createdAt: auth.user.created_at, profile: profile ?? null },
    universes: universes ?? [],
    memories,
    mediaAssets,
    recipientReplies: replies,
    orders,
    note: 'Bu dosya metin, ayar ve medya kayıt metaverisini içerir. Özel depodaki orijinal fotoğraf/ses dosyaları JSON içine gömülmez. Şifre hashleri ve oturum bilgileri dışa aktarılmaz.',
  };

  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      ...noStore,
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="project-universe-export-${date}.json"`,
    },
  });
}
