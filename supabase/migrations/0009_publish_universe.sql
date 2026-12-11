-- 0009: publish / unpublish for draft universes.
-- public_slug is generated on the first publish and is immutable afterwards.
-- hosting_expires_at is set on the first publish and never extended by re-publishing.
-- Publishing an expired universe is rejected; renewal will be a separate server-controlled flow.

alter table public.universes add column if not exists public_slug text;

-- Existing published rows keep their current link.
update public.universes
set public_slug = slug
where public_slug is null and status = 'published';

alter table public.universes drop constraint if exists universes_public_slug_format;
alter table public.universes add constraint universes_public_slug_format
  check (public_slug is null or public_slug ~ '^[a-z0-9][a-z0-9-]{2,80}$');

alter table public.universes drop constraint if exists universes_published_has_slug;
alter table public.universes add constraint universes_published_has_slug
  check (status <> 'published' or public_slug is not null);

create unique index if not exists universes_public_slug_key on public.universes(public_slug);

-- Immutability guard: public_slug may be set once (NULL -> value), never changed or cleared.
create or replace function public.guard_public_slug()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.public_slug is not null and new.public_slug is distinct from old.public_slug then
    raise exception 'Yayın bağlantısı değiştirilemez.' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_public_slug() from public, anon, authenticated;

drop trigger if exists universes_guard_public_slug on public.universes;
create trigger universes_guard_public_slug
before update of public_slug on public.universes
for each row execute function public.guard_public_slug();

-- Publish the caller's own draft.
create or replace function public.publish_universe(p_universe_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_row public.universes%rowtype;
  v_public_slug text;
begin
  if v_owner_id is null then
    raise exception 'Giriş yapmanız gerekiyor.' using errcode = '28000';
  end if;

  select * into v_row
  from public.universes
  where id = p_universe_id and owner_id = v_owner_id
  for update;
  if not found then
    raise exception 'Evren bulunamadı veya erişim izniniz yok.' using errcode = '42501';
  end if;

  if v_row.status <> 'draft' then
    raise exception 'Yalnızca taslak evren yayınlanabilir.' using errcode = '22023';
  end if;
  if v_row.access_mode <> 'unlisted' then
    raise exception 'Şifreli erişim henüz yayınlanamaz.' using errcode = '22023';
  end if;
  if length(trim(v_row.title)) = 0 then
    raise exception 'Yayınlamadan önce sayfa başlığını doldurun.' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.memories m where m.universe_id = p_universe_id
  ) then
    raise exception 'Yayınlamadan önce en az bir anı ekleyin.' using errcode = '22023';
  end if;
  if v_row.hosting_expires_at is not null and v_row.hosting_expires_at <= now() then
    raise exception 'Yayın süresi dolmuş. Yeniden yayınlamak için süre yenileme gerekir.' using errcode = '22023';
  end if;

  -- The link is generated once and never changes afterwards.
  v_public_slug := coalesce(
    v_row.public_slug,
    v_row.slug || '-' || left(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 10)
  );

  update public.universes
  set status = 'published',
      public_slug = v_public_slug,
      -- Expiry is set only on the first publish; re-publishing never extends it.
      hosting_expires_at = coalesce(
        v_row.hosting_expires_at,
        now() + make_interval(days => v_row.draft_hosting_days)
      ),
      published_at = coalesce(v_row.published_at, now())
  where id = p_universe_id;

  return v_public_slug;
end;
$$;

-- Take the caller's own published universe back to draft. Link and expiry are kept.
create or replace function public.unpublish_universe(p_universe_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
begin
  if v_owner_id is null then
    raise exception 'Giriş yapmanız gerekiyor.' using errcode = '28000';
  end if;

  update public.universes
  set status = 'draft'
  where id = p_universe_id
    and owner_id = v_owner_id
    and status = 'published';

  if not found then
    raise exception 'Yayındaki evren bulunamadı veya erişim izniniz yok.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.publish_universe(uuid) from public, anon;
grant execute on function public.publish_universe(uuid) to authenticated;

revoke all on function public.unpublish_universe(uuid) from public, anon;
grant execute on function public.unpublish_universe(uuid) to authenticated;

-- Public lookup by the published link. Only the lookup key and the returned "slug"
-- field change compared with 0007: both use public_slug. Every other field and
-- the photo references (photo_asset_id, never storage paths) are unchanged.
create or replace function public.get_unlisted_universe_by_slug(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', u.id,
    'slug', u.public_slug,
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
        'photo_asset_id', m.photo_asset_id,
        'photo_alt', m.photo_alt,
        'appear_at', m.appear_at,
        'sort_order', m.sort_order
      ) order by m.sort_order)
      from public.memories m
      where m.universe_id = u.id
    ), '[]'::jsonb)
  )
  from public.universes u
  where u.public_slug = p_slug
    and u.status = 'published'
    and u.access_mode = 'unlisted'
    and (u.hosting_expires_at is null or u.hosting_expires_at > now())
  limit 1;
$$;

revoke all on function public.get_unlisted_universe_by_slug(text) from public;
grant execute on function public.get_unlisted_universe_by_slug(text) to anon, authenticated;
