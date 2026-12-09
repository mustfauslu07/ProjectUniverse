-- Add the selectable presentation engine to existing V3 installations.
-- Safe to run after 0001; existing projects keep the Cosmic Timeline experience.
alter table public.universes
  add column if not exists experience text not null default 'cosmic-timeline';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'universes_experience_check'
      and conrelid = 'public.universes'::regclass
  ) then
    alter table public.universes
      add constraint universes_experience_check
      check (experience in ('cosmic-timeline', 'cinematic-story', 'memory-journal'));
  end if;
end $$;

grant insert (experience) on public.universes to authenticated;
grant update (experience) on public.universes to authenticated;

create or replace function public.get_unlisted_universe_by_slug(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', u.id,
    'slug', u.slug,
    'experience', u.experience,
    'locale', u.locale,
    'title', u.title,
    'intro_eyebrow', u.intro_eyebrow,
    'intro_line_one', u.intro_line_one,
    'intro_line_two', u.intro_line_two,
    'enter_label', u.enter_label,
    'person_one_label', u.person_one_label,
    'person_two_label', u.person_two_label,
    'meeting_date', u.meeting_date,
    'meeting_caption', u.meeting_caption,
    'memories_label', u.memories_label,
    'scroll_hint', u.scroll_hint,
    'theme', u.theme,
    'comet_duration', u.comet_duration,
    'music_url', u.music_url,
    'music_enabled', u.music_enabled,
    'access_mode', u.access_mode,
    'status', u.status,
    'hosting_expires_at', u.hosting_expires_at,
    'memories', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id,
        'event_date', m.event_date,
        'title', m.title,
        'body', m.body,
        'photo_alt', m.photo_alt,
        'appear_at', m.appear_at,
        'sort_order', m.sort_order
      ) order by m.sort_order)
      from public.memories m
      where m.universe_id = u.id
    ), '[]'::jsonb)
  )
  from public.universes u
  where u.slug = p_slug
    and u.status = 'published'
    and u.access_mode = 'unlisted'
    and (u.hosting_expires_at is null or u.hosting_expires_at > now())
  limit 1;
$$;

revoke all on function public.get_unlisted_universe_by_slug(text) from public;
grant execute on function public.get_unlisted_universe_by_slug(text) to anon, authenticated;
