import { demoUniverses } from './demo-data';
import type { UniverseConfig, UniverseMemory } from '@/types/universe';
import { createServerSupabaseClient } from '@/lib/supabase/server';

type PublicUniversePayload = {
  id: string;
  slug: string;
  experience?: UniverseConfig['experience'];
  locale: 'tr' | 'en';
  title: string;
  intro_eyebrow: string;
  intro_line_one: string;
  intro_line_two: string;
  enter_label: string;
  person_one_label: string;
  person_two_label: string;
  meeting_date: string;
  meeting_caption: string;
  memories_label: string;
  scroll_hint: string;
  theme: UniverseConfig['theme'];
  comet_duration: number;
  music_url: string | null;
  music_enabled: boolean;
  access_mode: 'unlisted';
  status: 'published';
  hosting_expires_at: string | null;
  memories: Array<{
    id: string;
    event_date: string;
    title: string;
    body: string;
    photo_asset_id: string | null;
    photo_alt: string | null;
    appear_at: number;
    sort_order: number;
  }>;
};

/**
 * Public read path. Demo slugs always work locally. Real public universes are fetched
 * through a narrow SQL RPC so anonymous visitors cannot list every unlisted customer
 * record by querying the base tables directly.
 */
export async function getUniverseBySlug(slug: string): Promise<UniverseConfig | null> {
  if (Object.prototype.hasOwnProperty.call(demoUniverses, slug)) return demoUniverses[slug];

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return null;
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc('get_unlisted_universe_by_slug', { p_slug: slug });
  if (error || !data) return null;

  const record = data as unknown as PublicUniversePayload;
  if (record.hosting_expires_at && new Date(record.hosting_expires_at).getTime() <= Date.now()) return null;

  const sortedMemories = [...(record.memories ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  const assetIds = sortedMemories.flatMap((memory) => memory.photo_asset_id ? [memory.photo_asset_id] : []);
  const { data: mediaData, error: mediaError } = assetIds.length
    ? await supabase.rpc('get_public_universe_media_paths', { p_asset_ids: assetIds })
    : { data: [], error: null };
  if (mediaError) return null;

  const mediaEntries = Array.isArray(mediaData)
    ? mediaData as Array<{ asset_id: string; storage_path: string }>
    : [];
  const signedResult = mediaEntries.length
    ? await supabase.storage.from('universe-media').createSignedUrls(mediaEntries.map((item) => item.storage_path), 3600)
    : { data: [], error: null };
  if (signedResult.error) return null;

  const signedByPath = new Map((signedResult.data ?? []).map((item) => [item.path, item.signedUrl]));
  const signedByAsset = new Map(mediaEntries.map((item) => [item.asset_id, signedByPath.get(item.storage_path)]));
  return {
    id: record.id,
    experience: record.experience ?? 'cosmic-timeline',
    slug: record.slug,
    locale: record.locale,
    title: record.title,
    introEyebrow: record.intro_eyebrow,
    introLineOne: record.intro_line_one,
    introLineTwo: record.intro_line_two,
    enterLabel: record.enter_label,
    personOneLabel: record.person_one_label,
    personTwoLabel: record.person_two_label,
    meetingDate: record.meeting_date,
    meetingCaption: record.meeting_caption,
    memoriesLabel: record.memories_label,
    scrollHint: record.scroll_hint,
    soundOnLabel: record.locale === 'tr' ? 'Sesi aç' : 'Sound on',
    soundOffLabel: record.locale === 'tr' ? 'Sesi kapat' : 'Sound off',
    theme: record.theme,
    cometDuration: Number(record.comet_duration),
    musicUrl: record.music_url ?? undefined,
    musicEnabled: record.music_enabled,
    accessMode: record.access_mode,
    status: record.status,
    hostingExpiresAt: record.hosting_expires_at,
    // Private Storage paths are intentionally not turned into public URLs here.
    // A later signed-media endpoint will resolve photos after checking page access.
    memories: sortedMemories.map((memory): UniverseMemory => ({
      id: memory.id,
      date: memory.event_date,
      title: memory.title,
      body: memory.body,
      photo: memory.photo_asset_id ? signedByAsset.get(memory.photo_asset_id) ?? undefined : undefined,
      photoAssetId: memory.photo_asset_id ?? undefined,
      photoAlt: memory.photo_alt ?? undefined,
      appearAt: Number(memory.appear_at),
      sortOrder: memory.sort_order,
    })),
  };
}
