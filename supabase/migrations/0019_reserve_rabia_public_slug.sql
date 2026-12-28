-- Keep Rabia's public URL stable while preserving generated slugs for every other universe.
-- The Next.js rewrite /seni-cok-seviyorum -> /u/demo-journal relies on this reserved slug.
create or replace function public.publish_universe(p_universe_id uuid)
returns text
language plpgsql
security definer
set search_path to ''
as $function$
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
  if v_row.access_mode not in ('unlisted', 'password') then
    raise exception 'Şifreli erişim henüz yayınlanamaz.' using errcode = '22023';
  end if;
  if v_row.access_mode = 'password' and not exists (
    select 1 from public.universe_access_secrets s where s.universe_id = p_universe_id
  ) then
    raise exception 'Önce evren şifresini belirleyin.' using errcode = '22023';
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

  -- Rabia's human-friendly alias is reserved; all other projects keep random public slugs.
  v_public_slug := coalesce(
    v_row.public_slug,
    case
      when v_row.slug = 'demo-journal' then 'demo-journal'
      else v_row.slug || '-' || left(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 10)
    end
  );

  update public.universes
  set status = 'published',
      public_slug = v_public_slug,
      hosting_expires_at = coalesce(
        v_row.hosting_expires_at,
        now() + make_interval(days => v_row.draft_hosting_days)
      ),
      published_at = coalesce(v_row.published_at, now())
  where id = p_universe_id;

  return v_public_slug;
end;
$function$;
