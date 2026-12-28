import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import type { Json } from '@/types/json';

export const dynamic = 'force-dynamic';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const noStore = { 'Cache-Control': 'private, no-store, max-age=0' };

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!UUID.test(id)) return NextResponse.json({ error: 'Evren kimliği geçersiz.' }, { status: 400, headers: noStore });
  const origin = request.headers.get('origin');
  if (request.headers.get('sec-fetch-site') === 'cross-site' || (origin && new URL(origin).origin !== new URL(request.url).origin)) {
    return NextResponse.json({ error: 'İstek kaynağı doğrulanamadı.' }, { status: 403, headers: noStore });
  }

  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Bu işlem için giriş yapmalısın.' }, { status: 401, headers: noStore });
  const { data: original, error: universeError } = await supabase.from('universes').select('*').eq('id', id).eq('owner_id', user.id).single();
  if (universeError || !original) return NextResponse.json({ error: 'Evren bulunamadı.' }, { status: 404, headers: noStore });
  const { data: memories, error: memoryError } = await supabase.from('memories').select('*').eq('universe_id', id).order('sort_order', { ascending: true });
  if (memoryError) return NextResponse.json({ error: 'Anılar okunamadı.' }, { status: 500, headers: noStore });

  const suffix = randomUUID().replaceAll('-', '').slice(0, 8);
  const baseSlug = String(original.slug || 'evren').replace(/[^a-z0-9-]/gi, '-').slice(0, 36).replace(/-+$/g, '') || 'evren';
  const newSlug = `${baseSlug}-kopya-${suffix}`.slice(0, 48);
  const title = `${String(original.title || 'Yeni evren').slice(0, 62)} · Kopya`;
  const memoryIds = new Map<string, string>();
  const newMemories = (memories ?? []).map((memory) => {
    const newId = randomUUID();
    memoryIds.set(memory.id, newId);
    return {
      id: newId, event_date: memory.event_date, title: memory.title, body: memory.body,
      photo_alt: memory.photo_alt, location_label: memory.location_label ?? '',
      latitude: memory.latitude ?? null, longitude: memory.longitude ?? null,
      appear_at: memory.appear_at, sort_order: memory.sort_order,
    };
  });
  const data = {
    slug: newSlug, experience: original.experience, locale: original.locale, title,
    intro_eyebrow: original.intro_eyebrow, intro_line_one: original.intro_line_one, intro_line_two: original.intro_line_two,
    enter_label: original.enter_label, person_one_label: original.person_one_label, person_two_label: original.person_two_label,
    meeting_date: original.meeting_date, meeting_caption: original.meeting_caption,
    birthday_message: original.birthday_message, birthday_letter: original.birthday_letter,
    memories_label: original.memories_label, scroll_hint: original.scroll_hint,
    theme: original.theme as unknown as Json, comet_duration: original.comet_duration,
    music_enabled: original.music_enabled, music_url: original.music_url,
    access_mode: 'unlisted', draft_hosting_days: original.draft_hosting_days || 365,
  } as unknown as Json;

  const { data: newId, error: saveError } = await supabase.rpc('save_universe_draft', {
    p_universe_id: null, p_universe_data: data, p_memories: newMemories as unknown as Json,
  });
  if (saveError || typeof newId !== 'string') {
    return NextResponse.json({ error: saveError?.message || 'Kopya oluşturulamadı.' }, { status: 500, headers: noStore });
  }

  let admin: ReturnType<typeof createAdminSupabaseClient> | null = null;
  const createdStoragePaths: string[] = [];
  try {
    const { error: birthdayError } = await supabase.rpc('save_birthday_content', {
      p_universe_id: newId,
      p_message: original.birthday_message ?? '',
      p_letter: original.birthday_letter ?? '',
      p_fireworks_count: original.birthday_fireworks_count ?? 32,
    });
    if (birthdayError) throw birthdayError;

    admin = createAdminSupabaseClient();
    const oldAssetIds = [...new Set([...(memories ?? []).map((memory) => memory.photo_asset_id).filter(Boolean), original.music_asset_id, original.voice_message_asset_id].filter(Boolean))] as string[];
    const assetMap = new Map<string, string>();
    if (oldAssetIds.length) {
      const { data: assets, error: assetsError } = await admin.from('media_assets').select('*').in('id', oldAssetIds).eq('owner_id', user.id).eq('universe_id', id);
      if (assetsError) throw assetsError;
      for (const asset of assets ?? []) {
        const { data: blob, error: downloadError } = await admin.storage.from(asset.bucket_id).download(asset.storage_path);
        if (downloadError || !blob) throw downloadError || new Error('Medya dosyası indirilemedi.');
        const extension = asset.original_filename?.split('.').pop()?.replace(/[^a-z0-9]/gi, '').slice(0, 8) || (asset.media_kind === 'photo' ? 'jpg' : 'mp3');
        const destination = `${user.id}/${newId}/${randomUUID()}.${extension}`;
        const { error: uploadError } = await admin.storage.from(asset.bucket_id).upload(destination, Buffer.from(await blob.arrayBuffer()), {
          contentType: asset.mime_type, cacheControl: '3600', upsert: false,
        });
        if (uploadError) throw uploadError;
        createdStoragePaths.push(destination);
        const { data: created, error: insertAssetError } = await admin.from('media_assets').insert({
          owner_id: user.id, universe_id: newId, bucket_id: asset.bucket_id, storage_path: destination,
          media_kind: asset.media_kind, mime_type: asset.mime_type, byte_size: asset.byte_size, original_filename: asset.original_filename,
        }).select('id').single();
        if (insertAssetError || !created?.id) throw insertAssetError || new Error('Kopya medya kaydı oluşturulamadı.');
        assetMap.set(asset.id, created.id);
      }
    }

    for (const memory of memories ?? []) {
      const oldAssetId = memory.photo_asset_id;
      const newAssetId = oldAssetId ? assetMap.get(oldAssetId) : null;
      if (newAssetId) {
        const newMemoryId = memoryIds.get(memory.id);
        if (!newMemoryId) throw new Error('Kopyalanan anı kimliği bulunamadı.');
        const { error } = await admin.from('memories').update({ photo_asset_id: newAssetId }).eq('id', newMemoryId).eq('universe_id', newId);
        if (error) throw error;
      }
    }
    const copiedVoiceAssetId = original.voice_message_asset_id ? assetMap.get(original.voice_message_asset_id) ?? null : null;
    if (copiedVoiceAssetId) {
      const { error } = await supabase.rpc('set_universe_voice_asset', { p_universe_id: newId, p_asset_id: copiedVoiceAssetId });
      if (error) throw error;
    }
    const copiedMusicAssetId = original.music_asset_id ? assetMap.get(original.music_asset_id) ?? null : null;
    if (copiedMusicAssetId) {
      const { error } = await admin.from('universes').update({ music_asset_id: copiedMusicAssetId }).eq('id', newId).eq('owner_id', user.id);
      if (error) throw error;
    }

    const { error: cosmicError } = await supabase.rpc('save_cosmic_features', {
      p_universe_id: newId,
      p_cosmic_merge_message: original.cosmic_merge_message ?? '',
      p_sky_event_at: original.sky_event_at ?? null,
      p_sky_location: original.sky_location ?? '',
      p_sky_latitude: original.sky_latitude ?? null,
      p_sky_longitude: original.sky_longitude ?? null,
      p_capsule_title: original.capsule_title ?? '',
      p_capsule_message: original.capsule_message ?? '',
      p_capsule_unlock_at: original.capsule_unlock_at ?? null,
    });
    if (cosmicError) throw cosmicError;

    const { error: settingsError } = await supabase.rpc('save_gift_delivery_settings', {
      p_universe_id: newId, p_release_at: null, p_opening_mode: 'direct',
      p_opening_title: 'Sana küçük bir sürprizim var', p_opening_message: '', p_welcome_message: original.welcome_message ?? '', p_opening_question: '', p_opening_hint: '',
      p_answer: null, p_recipient_replies_enabled: false, p_recipient_reply_prompt: 'Bu küçük evren sende nasıl bir his bıraktı?', p_link_expires_at: null,
    });
    if (settingsError) throw settingsError;
    const { error: mediaSettingsError } = await supabase.rpc('save_universe_media_settings', {
      p_universe_id: newId, p_music_playlist: (original.music_playlist ?? []) as unknown as Json,
      p_voice_message_url: original.voice_message_url ?? '',
    });
    if (mediaSettingsError) throw mediaSettingsError;

    return NextResponse.json({ ok: true, id: newId, title }, { headers: noStore });
  } catch (error) {
    if (admin && createdStoragePaths.length) {
      await admin.storage.from('universe-media').remove(createdStoragePaths);
    }
    if (admin) {
      await admin.from('universes').delete().eq('id', newId).eq('owner_id', user.id);
    } else {
      await supabase.from('universes').delete().eq('id', newId).eq('owner_id', user.id);
    }
    console.error('Project Universe duplicate error:', error);
    return NextResponse.json({ error: 'Kopya oluşturulurken bir dosya sorunu oluştu. İşlem geri alındı; tekrar deneyebilirsin.' }, { status: 500, headers: noStore });
  }
}
