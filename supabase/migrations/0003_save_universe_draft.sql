-- Cloud draft persistence for the authenticated Universe Studio.
-- Customer sessions can save editable content, but cannot publish or extend hosting.

-- Draft hosting duration is only a preference; paid hosting fields remain server-controlled.
alter table public.universes
  add column if not exists draft_hosting_days integer not null default 365;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'universes_draft_hosting_days_check'
      and conrelid = 'public.universes'::regclass
  ) then
    alter table public.universes
      add constraint universes_draft_hosting_days_check
      check (draft_hosting_days in (90, 180, 365, 730, 1095));
  end if;
end $$;

-- music_url is an ordinary customer-provided HTTPS URL at this stage. Uploaded audio
-- and private signed media delivery are intentionally handled in a later migration.
grant insert (music_url, draft_hosting_days) on public.universes to authenticated;
grant update (music_url, draft_hosting_days) on public.universes to authenticated;

create or replace function public.save_universe_draft(
  p_universe_id uuid,
  p_universe_data jsonb,
  p_memories jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_universe_id uuid;
  v_slug text;
  v_experience text;
  v_locale text;
  v_access_mode text;
  v_theme jsonb;
  v_music_url text;
  v_comet_duration numeric;
  v_draft_hosting_days integer;
  v_memory jsonb;
  v_memory_index integer := 0;
  v_appear_at numeric;
  v_sort_order integer;
  v_memory_id uuid;
begin
  if v_owner_id is null then
    raise exception 'Giriş yapmanız gerekiyor.' using errcode = '28000';
  end if;

  if jsonb_typeof(p_universe_data) is distinct from 'object' then
    raise exception 'Evren bilgileri geçersiz.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_memories) is distinct from 'array' then
    raise exception 'Anı listesi geçersiz.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_memories) > 50 then
    raise exception 'Bir evrene en fazla 50 anı eklenebilir.' using errcode = '22023';
  end if;

  v_slug := lower(trim(coalesce(p_universe_data->>'slug', '')));
  v_experience := coalesce(p_universe_data->>'experience', 'cosmic-timeline');
  v_locale := coalesce(p_universe_data->>'locale', 'tr');
  v_access_mode := coalesce(p_universe_data->>'access_mode', 'unlisted');
  v_theme := p_universe_data->'theme';
  v_music_url := nullif(trim(coalesce(p_universe_data->>'music_url', '')), '');
  v_comet_duration := coalesce(nullif(p_universe_data->>'comet_duration', '')::numeric, 18);
  v_draft_hosting_days := coalesce(nullif(p_universe_data->>'draft_hosting_days', '')::integer, 365);

  if v_slug !~ '^[a-z0-9][a-z0-9-]{2,48}$' then
    raise exception 'Bağlantı adı 3-49 karakter olmalı; küçük harf, rakam ve tire kullanın.' using errcode = '22023';
  end if;
  if length(trim(coalesce(p_universe_data->>'title', ''))) = 0 then
    raise exception 'Sayfa başlığı boş olamaz.' using errcode = '22023';
  end if;
  if v_experience not in ('cosmic-timeline', 'cinematic-story', 'memory-journal') then
    raise exception 'Desteklenmeyen tasarım seçimi.' using errcode = '22023';
  end if;
  if v_locale not in ('tr', 'en') then
    raise exception 'Desteklenmeyen dil seçimi.' using errcode = '22023';
  end if;
  if v_access_mode <> 'unlisted' then
    raise exception 'Şifreli erişim henüz etkinleştirilmedi.' using errcode = '22023';
  end if;
  if jsonb_typeof(v_theme) is distinct from 'object' then
    raise exception 'Renk teması geçersiz.' using errcode = '22023';
  end if;
  if v_comet_duration < 3 or v_comet_duration > 180 then
    raise exception 'Kuyruklu yıldız süresi 3-180 saniye arasında olmalı.' using errcode = '22023';
  end if;
  if v_draft_hosting_days not in (90, 180, 365, 730, 1095) then
    raise exception 'Geçersiz taslak yayın süresi.' using errcode = '22023';
  end if;
  if v_music_url is not null and (length(v_music_url) > 2000 or v_music_url !~ '^https://') then
    raise exception 'Müzik bağlantısı HTTPS ile başlamalı ve 2000 karakteri aşmamalı.' using errcode = '22023';
  end if;

  if p_universe_id is null then
    insert into public.universes (
      owner_id, slug, experience, locale, title,
      intro_eyebrow, intro_line_one, intro_line_two, enter_label,
      person_one_label, person_two_label, meeting_date, meeting_caption,
      memories_label, scroll_hint, theme, comet_duration,
      music_enabled, music_url, access_mode, draft_hosting_days
    ) values (
      v_owner_id,
      v_slug,
      v_experience,
      v_locale,
      trim(p_universe_data->>'title'),
      coalesce(p_universe_data->>'intro_eyebrow', ''),
      coalesce(p_universe_data->>'intro_line_one', ''),
      coalesce(p_universe_data->>'intro_line_two', ''),
      coalesce(p_universe_data->>'enter_label', 'Evrenimize gir'),
      coalesce(p_universe_data->>'person_one_label', 'SEN'),
      coalesce(p_universe_data->>'person_two_label', 'O'),
      coalesce(p_universe_data->>'meeting_date', ''),
      coalesce(p_universe_data->>'meeting_caption', ''),
      coalesce(p_universe_data->>'memories_label', 'HİKÂYEMİZDEN ANLAR'),
      coalesce(p_universe_data->>'scroll_hint', ''),
      v_theme,
      v_comet_duration,
      coalesce((p_universe_data->>'music_enabled')::boolean, false),
      v_music_url,
      v_access_mode,
      v_draft_hosting_days
    ) returning id into v_universe_id;
  else
    update public.universes set
      slug = v_slug,
      experience = v_experience,
      locale = v_locale,
      title = trim(p_universe_data->>'title'),
      intro_eyebrow = coalesce(p_universe_data->>'intro_eyebrow', ''),
      intro_line_one = coalesce(p_universe_data->>'intro_line_one', ''),
      intro_line_two = coalesce(p_universe_data->>'intro_line_two', ''),
      enter_label = coalesce(p_universe_data->>'enter_label', 'Evrenimize gir'),
      person_one_label = coalesce(p_universe_data->>'person_one_label', 'SEN'),
      person_two_label = coalesce(p_universe_data->>'person_two_label', 'O'),
      meeting_date = coalesce(p_universe_data->>'meeting_date', ''),
      meeting_caption = coalesce(p_universe_data->>'meeting_caption', ''),
      memories_label = coalesce(p_universe_data->>'memories_label', 'HİKÂYEMİZDEN ANLAR'),
      scroll_hint = coalesce(p_universe_data->>'scroll_hint', ''),
      theme = v_theme,
      comet_duration = v_comet_duration,
      music_enabled = coalesce((p_universe_data->>'music_enabled')::boolean, false),
      music_url = v_music_url,
      access_mode = v_access_mode,
      draft_hosting_days = v_draft_hosting_days
    where id = p_universe_id
      and owner_id = v_owner_id
      and status = 'draft'
    returning id into v_universe_id;

    if v_universe_id is null then
      raise exception 'Taslak bulunamadı veya düzenleme yetkiniz yok.' using errcode = '42501';
    end if;

    delete from public.memories where universe_id = v_universe_id;
  end if;

  for v_memory in select value from jsonb_array_elements(p_memories)
  loop
    v_memory_index := v_memory_index + 1;
    if jsonb_typeof(v_memory) is distinct from 'object' then
      raise exception 'Anı bilgilerinden biri geçersiz.' using errcode = '22023';
    end if;

    v_appear_at := coalesce(nullif(v_memory->>'appear_at', '')::numeric, 0);
    v_sort_order := coalesce(nullif(v_memory->>'sort_order', '')::integer, v_memory_index);
    if coalesce(v_memory->>'id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
      v_memory_id := (v_memory->>'id')::uuid;
    else
      v_memory_id := pg_catalog.gen_random_uuid();
    end if;
    if v_appear_at < 0 or v_appear_at > 3600 then
      raise exception 'Anı görünme zamanı 0-3600 saniye arasında olmalı.' using errcode = '22023';
    end if;
    if v_sort_order < 1 or v_sort_order > 50 then
      raise exception 'Anı sıralaması geçersiz.' using errcode = '22023';
    end if;

    insert into public.memories (
      id, universe_id, event_date, title, body, photo_alt, appear_at, sort_order
    ) values (
      v_memory_id, v_universe_id,
      coalesce(left(v_memory->>'event_date', 40), ''),
      coalesce(left(v_memory->>'title', 70), 'Yeni anı'),
      coalesce(left(v_memory->>'body', 700), ''),
      nullif(left(coalesce(v_memory->>'photo_alt', ''), 140), ''),
      v_appear_at,
      v_sort_order
    );
  end loop;

  return v_universe_id;
exception
  when unique_violation then
    raise exception 'Bu bağlantı adı başka bir evrende kullanılıyor. Farklı bir bağlantı adı deneyin.' using errcode = '23505';
end;
$$;

revoke all on function public.save_universe_draft(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.save_universe_draft(uuid, jsonb, jsonb) to authenticated;
