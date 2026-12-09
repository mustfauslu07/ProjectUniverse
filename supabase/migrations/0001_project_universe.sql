-- Project Universe V3: multi-tenant foundation
-- Apply in the Supabase SQL Editor before enabling real customer data.

create extension if not exists pgcrypto;

create table if not exists public.universes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,48}$'),
  experience text not null default 'cosmic-timeline' check (experience in ('cosmic-timeline', 'cinematic-story', 'memory-journal')),
  locale text not null default 'tr' check (locale in ('tr', 'en')),
  title text not null,
  intro_eyebrow text not null default '',
  intro_line_one text not null default '',
  intro_line_two text not null default '',
  enter_label text not null default 'Enter our universe',
  person_one_label text not null default 'YOU',
  person_two_label text not null default 'THEM',
  meeting_date text not null default '',
  meeting_caption text not null default '',
  memories_label text not null default 'MOMENTS IN OUR STORY',
  scroll_hint text not null default 'Scroll to explore · Drag to look around',
  theme jsonb not null default '{"id":"white-gold","background":"#03040a","star":"#efe6d8","accent":"#e7c98c","secondary":"#f3eee5"}'::jsonb,
  comet_duration numeric(8,2) not null default 18 check (comet_duration between 3 and 180),
  music_enabled boolean not null default false,
  music_url text, -- only for approved public/licensed remote tracks; customer uploads remain private in Storage
  music_asset_id uuid,
  access_mode text not null default 'unlisted' check (access_mode in ('unlisted', 'password')),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  hosting_plan_code text not null default 'standard',
  hosting_expires_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  universe_id uuid not null references public.universes(id) on delete cascade,
  event_date text not null,
  title text not null,
  body text not null default '',
  photo_asset_id uuid,
  photo_path text,
  photo_alt text,
  appear_at numeric(8,2) not null default 0 check (appear_at between 0 and 3600),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  universe_id uuid references public.universes(id) on delete cascade,
  bucket_id text not null default 'universe-media',
  storage_path text not null unique,
  media_kind text not null check (media_kind in ('photo', 'audio', 'video')),
  mime_type text not null,
  byte_size bigint not null check (byte_size >= 0),
  original_filename text,
  created_at timestamptz not null default now()
);


-- Media references are created after media_assets so deletion can detach them safely.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'universes_music_asset_id_fkey') then
    alter table public.universes add constraint universes_music_asset_id_fkey
      foreign key (music_asset_id) references public.media_assets(id) on delete set null;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'memories_photo_asset_id_fkey') then
    alter table public.memories add constraint memories_photo_asset_id_fkey
      foreign key (photo_asset_id) references public.media_assets(id) on delete set null;
  end if;
end $$;

create table if not exists public.universe_access_secrets (
  universe_id uuid primary key references public.universes(id) on delete cascade,
  password_hash text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  universe_id uuid references public.universes(id) on delete set null,
  package_code text not null,
  order_status text not null default 'pending' check (order_status in ('pending', 'paid', 'in_progress', 'delivered', 'cancelled', 'refunded')),
  currency char(3) not null default 'TRY',
  amount_minor integer not null check (amount_minor >= 0),
  hosting_days integer not null check (hosting_days between 1 and 3650),
  payment_provider text,
  provider_reference text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create index if not exists universes_owner_id_idx on public.universes(owner_id);
create index if not exists universes_status_access_idx on public.universes(status, access_mode);
create index if not exists memories_universe_order_idx on public.memories(universe_id, sort_order);
create index if not exists media_assets_owner_idx on public.media_assets(owner_id);
create index if not exists orders_owner_created_idx on public.orders(owner_id, created_at desc);

-- Updated-at trigger
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists universes_set_updated_at on public.universes;
create trigger universes_set_updated_at before update on public.universes
for each row execute function public.set_updated_at();

drop trigger if exists memories_set_updated_at on public.memories;
create trigger memories_set_updated_at before update on public.memories
for each row execute function public.set_updated_at();

-- RLS is enabled on every table exposed through the Supabase Data API.
alter table public.universes enable row level security;
alter table public.memories enable row level security;
alter table public.media_assets enable row level security;
alter table public.universe_access_secrets enable row level security;
alter table public.orders enable row level security;

-- A signed-in owner can manage only their own universes.
drop policy if exists "owners_manage_own_universes" on public.universes;
create policy "owners_manage_own_universes" on public.universes
for all to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

-- Anonymous visitors do not receive table-level SELECT rights. The public page is fetched
-- through a narrow RPC below so clients cannot enumerate all unlisted records.

drop policy if exists "owners_manage_own_memories" on public.memories;
create policy "owners_manage_own_memories" on public.memories
for all to authenticated
using (exists (
  select 1 from public.universes u
  where u.id = memories.universe_id and u.owner_id = (select auth.uid())
))
with check (exists (
  select 1 from public.universes u
  where u.id = memories.universe_id and u.owner_id = (select auth.uid())
));

drop policy if exists "owners_manage_own_media_metadata" on public.media_assets;
create policy "owners_manage_own_media_metadata" on public.media_assets
for all to authenticated
using (owner_id = (select auth.uid()))
with check (
  owner_id = (select auth.uid())
  and split_part(storage_path, '/', 1) = (select auth.uid())::text
  and (
    universe_id is null
    or exists (
      select 1 from public.universes u
      where u.id = media_assets.universe_id and u.owner_id = (select auth.uid())
    )
  )
);

-- Password hashes are deliberately server-only. Do not expose this table through
-- the browser Data API; a future password-verification route will use a trusted
-- server-side client and return only a short-lived access grant.
drop policy if exists "owners_manage_own_universe_secrets" on public.universe_access_secrets;

drop policy if exists "owners_read_own_orders" on public.orders;
create policy "owners_read_own_orders" on public.orders
for select to authenticated
using (owner_id = (select auth.uid()));

-- Explicit grants. No anonymous table reads: public pages use the slug-scoped RPC.
-- Critical lifecycle fields (status, published_at, hosting expiry and plan) are
-- intentionally not writable by customer sessions. Only trusted server actions
-- / payment webhooks will publish and set the paid hosting term.
revoke all on public.universes, public.memories, public.media_assets,
  public.universe_access_secrets, public.orders from anon, public, authenticated;

grant select on public.universes to authenticated;
grant insert (
  owner_id, slug, experience, locale, title, intro_eyebrow, intro_line_one, intro_line_two,
  enter_label, person_one_label, person_two_label, meeting_date, meeting_caption,
  memories_label, scroll_hint, theme, comet_duration, music_enabled, access_mode
) on public.universes to authenticated;
grant update (
  slug, experience, locale, title, intro_eyebrow, intro_line_one, intro_line_two,
  enter_label, person_one_label, person_two_label, meeting_date, meeting_caption,
  memories_label, scroll_hint, theme, comet_duration, music_enabled, access_mode
) on public.universes to authenticated;
grant delete on public.universes to authenticated;

grant select, insert, update, delete on public.memories to authenticated;
grant select, insert, update, delete on public.media_assets to authenticated;
grant select on public.orders to authenticated;
revoke insert, update, delete on public.orders from authenticated;

-- A constrained public payload lookup for unlisted pages. This returns no password hash,
-- owner ID, order data, private storage path or account metadata.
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

-- Private file bucket. User files should be stored under: <auth.uid()>/<universe-id>/<filename>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('universe-media', 'universe-media', false, 15728640, array['image/jpeg','image/png','image/webp','audio/mpeg','audio/mp4','audio/wav','video/mp4'])
on conflict (id) do update set public = false, file_size_limit = 15728640;

drop policy if exists "owners_upload_their_universe_media" on storage.objects;
create policy "owners_upload_their_universe_media" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'universe-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "owners_read_their_universe_media" on storage.objects;
create policy "owners_read_their_universe_media" on storage.objects
for select to authenticated
using (
  bucket_id = 'universe-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "owners_update_their_universe_media" on storage.objects;
create policy "owners_update_their_universe_media" on storage.objects
for update to authenticated
using (
  bucket_id = 'universe-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'universe-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "owners_delete_their_universe_media" on storage.objects;
create policy "owners_delete_their_universe_media" on storage.objects
for delete to authenticated
using (
  bucket_id = 'universe-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

comment on table public.universes is 'One configurable story universe per customer project. Public access is governed by RLS.';
comment on table public.universe_access_secrets is 'Password hashes only; never expose this table to anonymous visitors.';
comment on table public.media_assets is 'Private media metadata. Public rendering must use a validated, time-limited signed URL.';
