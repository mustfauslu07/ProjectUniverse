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
  memories_label: string;
  scroll_hint: string;
  theme: UniverseConfig['theme'];
  comet_duration: number;
  music_url: string | null;
  music_enabled: boolean;
  access_mode: 'unlisted' | 'password';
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

export async function isPasswordProtectedUniverse(slug: string): Promise<boolean> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return false;
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc('is_password_protected_universe', { p_public_slug: slug });
  return !error && data === true;
}

/**
 * Public read path. Unlisted universes are public by link. Password universes
 * are returned only when the caller supplies a valid, unexpired access token.
 */
export async function getUniverseBySlug(slug: string, accessToken?: string): Promise<UniverseConfig | null> {
  if (Object.prototype.hasOwnProperty.call(demoUniverses, slug)) return demoUniverses[slug];

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return null;
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc('get_universe_by_slug', {
    p_slug: slug,
    p_session_token_hash: accessToken ? hashAccessToken(accessToken) : null,
  });
  if (error || !data) return null;

  const record = data as unknown as PublicUniversePayload;
  if (record.hosting_expires_at && new Date(record.hosting_expires_at).getTime() <= Date.now()) return null;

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
    memories: sortedMemories.map((memory): UniverseMemory => ({
      id: memory.id,
      date: memory.event_date,
      title: memory.title,
      body: memory.body,
      photo: memory.photo_asset_id
        ? record.access_mode === 'password'
          ? `/api/media/${memory.photo_asset_id}?access=${encodeURIComponent(record.slug)}`
          : `/api/media/${memory.photo_asset_id}`
        : undefined,
      photoAssetId: memory.photo_asset_id ?? undefined,
      photoAlt: memory.photo_alt ?? undefined,
      appearAt: Number(memory.appear_at),
      sortOrder: memory.sort_order,
    })),
  };
}
