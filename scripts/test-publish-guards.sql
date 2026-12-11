-- Run in Supabase SQL Editor (postgres role). Replace the placeholders first.
-- <TEST_ID>    : id of a test universe that is currently PUBLISHED (publish it with the script first).
-- <OWNER_UUID> : auth user id of the owner of that universe (test account A).
-- Everything is wrapped in a transaction that is rolled back at the end.

begin;

-- Test 1: public_slug cannot be changed or cleared once set (trigger guard).
do $$
declare
  v_id uuid := '<TEST_ID>';
begin
  begin
    update public.universes set public_slug = 'baska-link-0000000000' where id = v_id;
    raise exception 'BASARISIZ: public_slug değiştirilebildi';
  exception when sqlstate '42501' then
    raise notice 'PASS: public_slug değiştirme engellendi';
  end;

  begin
    update public.universes set public_slug = null where id = v_id;
    raise exception 'BASARISIZ: public_slug silinebildi';
  exception when sqlstate '42501' then
    raise notice 'PASS: public_slug silme engellendi';
  end;
end $$;

-- Test 2: publishing with a non-unlisted access mode is rejected.
-- Test 3: publishing an expired universe is rejected.
update public.universes set status = 'draft', access_mode = 'password' where id = '<TEST_ID>';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"<OWNER_UUID>","role":"authenticated"}', true);
do $$
begin
  perform public.publish_universe('<TEST_ID>');
  raise exception 'BASARISIZ: şifreli erişimli evren yayınlandı';
exception when sqlstate '22023' then
  raise notice 'PASS: şifreli erişim yayınlanamadı';
end $$;
reset role;

update public.universes set access_mode = 'unlisted', hosting_expires_at = now() - interval '1 day' where id = '<TEST_ID>';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"<OWNER_UUID>","role":"authenticated"}', true);
do $$
begin
  perform public.publish_universe('<TEST_ID>');
  raise exception 'BASARISIZ: süresi dolmuş evren yayınlandı';
exception when sqlstate '22023' then
  raise notice 'PASS: süresi dolmuş evren yeniden yayınlanamadı';
end $$;
reset role;

rollback;
