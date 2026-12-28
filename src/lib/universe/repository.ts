import { demoUniverses } from './demo-data';
import type { UniverseConfig, UniverseMemory } from '@/types/universe';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { hashAccessToken } from '@/lib/universe/access';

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
  birthday_message: string;
  birthday_letter: string;
  birthday_fireworks_count?: number;
  cosmic_merge_message: string;
  sky_event_at: string | null;
  sky_location: string;
  sky_latitude: number | null;
  sky_longitude: number | null;
  capsule_title: string;
  capsule_message: string | null;
  capsule_unlock_at: string | null;
  memories_label: string;
  scroll_hint: string;
  theme: UniverseConfig['theme'];
  comet_duration: number;
  music_url: string | null;
  music_enabled: boolean;
  music_playlist?: string[] | null;
  voice_message_url?: string | null;
  voice_message_asset_id?: string | null;
  access_mode: 'unlisted' | 'password';
  status: 'published';
  hosting_expires_at: string | null;
  release_at?: string | null;
  opening_mode?: 'direct' | 'sealed' | 'riddle';
  opening_title?: string;
  opening_message?: string;
  welcome_message?: string;
  opening_question?: string;
  opening_hint?: string;
  recipient_replies_enabled?: boolean;
  recipient_reply_prompt?: string;
  link_expires_at?: string | null;
  memories: Array<{
    id: string;
    event_date: string;
    title: string;
    body: string;
    photo_asset_id: string | null;
    photo_alt: string | null;
    location_label?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    appear_at: number;
    sort_order: number;
  }>;
};

export async function isPasswordProtectedUniverse(slug: string): Promise<boolean> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return false;
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc('is_password_protected_universe', { p_public_slug: slug });
  return !error && data === true;
}

export async function hasPasswordAccess(slug: string, accessToken?: string): Promise<boolean> {
  if (!accessToken || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) return false;
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc('has_universe_password_access', {
    p_public_slug: slug, p_session_token_hash: hashAccessToken(accessToken),
  });
  return !error && data === true;
}

export async function hasOpeningAccess(slug: string, openingToken?: string): Promise<boolean> {
  if (!openingToken || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) return false;
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc('has_universe_opening_access', {
    p_public_slug: slug, p_session_token_hash: hashAccessToken(openingToken),
  });
  return !error && data === true;
}

export async function getUniverseTeaserBySlug(slug: string, accessToken?: string): Promise<{
  slug: string; title: string; locale: 'tr' | 'en'; releaseAt: string | null;
  openingMode: 'direct' | 'sealed' | 'riddle'; openingTitle: string; openingMessage: string;
  openingQuestion: string; openingHint: string; accessMode: 'unlisted' | 'password';
} | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) return null;
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc('get_universe_teaser_by_slug', { p_public_slug: slug, p_session_token_hash: accessToken ? hashAccessToken(accessToken) : null });
  if (error || !data || typeof data !== 'object') return null;
  const row = data as Record<string, unknown>;
  if (typeof row.slug !== 'string' || typeof row.title !== 'string') return null;
  return {
    slug: row.slug, title: row.title, locale: row.locale === 'en' ? 'en' : 'tr',
    releaseAt: typeof row.release_at === 'string' ? row.release_at : null,
    openingMode: row.opening_mode === 'sealed' || row.opening_mode === 'riddle' ? row.opening_mode : 'direct',
    openingTitle: typeof row.opening_title === 'string' ? row.opening_title : 'Sana küçük bir sürprizim var',
    openingMessage: typeof row.opening_message === 'string' ? row.opening_message : '',
    openingQuestion: typeof row.opening_question === 'string' ? row.opening_question : '',
    openingHint: typeof row.opening_hint === 'string' ? row.opening_hint : '',
    accessMode: row.access_mode === 'password' ? 'password' : 'unlisted',
  };
}

/**
 * Public read path. Unlisted universes are public by link. Password universes
 * are returned only when the caller supplies a valid, unexpired access token.
 */
export async function getUniverseBySlug(slug: string, accessToken?: string, openingToken?: string): Promise<UniverseConfig | null> {
  if (Object.prototype.hasOwnProperty.call(demoUniverses, slug)) return demoUniverses[slug];

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return null;
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc('get_universe_by_slug', {
    p_slug: slug,
    p_session_token_hash: accessToken ? hashAccessToken(accessToken) : null,
    p_opening_token_hash: openingToken ? hashAccessToken(openingToken) : null,
  });
  if (error || !data) return slug === 'demo-journal' ? null : demoFallback;

  const record = data as unknown as PublicUniversePayload;
  if (record.hosting_expires_at && new Date(record.hosting_expires_at).getTime() <= Date.now()) return null;
  if (record.link_expires_at && new Date(record.link_expires_at).getTime() <= Date.now()) return null;
  if (record.release_at && new Date(record.release_at).getTime() > Date.now()) return null;

  const sortedMemories = [...(record.memories ?? [])].sort((a, b) => a.sort_order - b.sort_order);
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
    birthdayMessage: record.birthday_message ?? '',
    birthdayLetter: record.birthday_letter ?? '',
    birthdayFireworksCount: Number(record.birthday_fireworks_count ?? 32),
    cosmicMergeMessage: record.cosmic_merge_message ?? '',
    skyEventAt: record.sky_event_at ?? undefined,
    skyLocation: record.sky_location ?? '',
    skyLatitude: record.sky_latitude ?? undefined,
    skyLongitude: record.sky_longitude ?? undefined,
    capsuleTitle: record.capsule_title ?? '',
    capsuleMessage: record.capsule_message ?? undefined,
    capsuleUnlockAt: record.capsule_unlock_at ?? undefined,
    memoriesLabel: record.memories_label,
    scrollHint: record.scroll_hint,
    soundOnLabel: record.locale === 'tr' ? 'Sesi aç' : 'Sound on',
    soundOffLabel: record.locale === 'tr' ? 'Sesi kapat' : 'Sound off',
    theme: record.theme,
    cometDuration: Number(record.comet_duration),
    musicUrl: record.music_url ?? undefined,
    musicEnabled: record.music_enabled,
    musicPlaylist: Array.isArray(record.music_playlist) ? record.music_playlist.filter((item): item is string => typeof item === 'string') : [],
    voiceMessageUrl: record.voice_message_asset_id ? `/api/universe-voice/${encodeURIComponent(record.slug)}` : (record.voice_message_url ?? undefined),
    voiceMessageAssetId: record.voice_message_asset_id ?? undefined,
    accessMode: record.access_mode,
    status: record.status,
    hostingExpiresAt: record.hosting_expires_at,
    releaseAt: record.release_at ?? null,
    openingMode: record.opening_mode ?? 'direct',
    openingTitle: record.opening_title ?? '',
    openingMessage: record.opening_message ?? '',
    welcomeMessage: record.welcome_message ?? '',
    openingQuestion: record.opening_question ?? '',
    openingHint: record.opening_hint ?? '',
    recipientRepliesEnabled: record.recipient_replies_enabled ?? false,
    recipientReplyPrompt: record.recipient_reply_prompt ?? '',
    linkExpiresAt: record.link_expires_at ?? null,
    memories: sortedMemories.map((memory): UniverseMemory => ({
      id: memory.id,
      date: memory.event_date,
      title: memory.title,
      body: memory.body,
      photo: memory.photo_asset_id
        ? (record.access_mode === 'password' || record.opening_mode !== 'direct')
          ? `/api/media/${memory.photo_asset_id}?access=${encodeURIComponent(record.slug)}`
          : `/api/media/${memory.photo_asset_id}`
        : undefined,
      photoAssetId: memory.photo_asset_id ?? undefined,
      photoAlt: memory.photo_alt ?? undefined,
      locationLabel: memory.location_label ?? undefined,
      latitude: memory.latitude ?? undefined,
      longitude: memory.longitude ?? undefined,
      appearAt: Number(memory.appear_at),
      sortOrder: memory.sort_order,
    })),
  };
}
