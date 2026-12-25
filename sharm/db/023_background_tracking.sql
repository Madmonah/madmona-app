-- تتبّع السواق والشاشة مقفولة: تطبيق تتبّع مجاني على موبايل السواق (OwnTracks) بيبعت موقعه في الخلفية
-- على /api/loc برمز خاص بالسواق. الموقع بيتسجل والسواق «متاح» بس؛ وهو مش متاح بنسجل إن التطبيق متصل من غير مكانه.

alter table sharm.providers
  add column if not exists track_token text unique,
  add column if not exists track_app_at timestamptz;

-- رمز التتبّع الخاص بالسواق (بيتولد أول مرة، أو يتجدد لو السواق طلب)
create or replace function public.sharm_driver_track_token(p_driver uuid, p_reset boolean default false) returns text
language plpgsql security definer set search_path = sharm as $$
declare tk text;
begin
  if not my_driver(p_driver) then raise exception 'not_your_account' using errcode = '42501'; end if;
  select track_token into tk from providers where id = p_driver;
  if tk is null or p_reset then
    tk := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
    update providers set track_token = tk, track_app_at = case when p_reset then null else track_app_at end where id = p_driver;
  end if;
  return tk;
end $$;

-- السيرفر بس: نقطة موقع جاية من تطبيق التتبّع
create or replace function public.sharm_track_ping(p_token text, p_lat float8, p_lng float8) returns text
language plpgsql security definer set search_path = sharm as $$
declare d providers;
begin
  if coalesce(length(p_token), 0) < 32 then return 'unknown'; end if;
  select * into d from providers where track_token = p_token and kind = 'driver';
  if not found then return 'unknown'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then return 'bad_location'; end if;
  if d.is_available and d.status = 'active' then
    update providers set lat = p_lat, lng = p_lng, located_at = now(), track_app_at = now() where id = d.id;
    return 'saved';
  end if;
  update providers set track_app_at = now() where id = d.id;
  return 'off_duty';
end $$;
revoke execute on function public.sharm_track_ping(text, float8, float8) from public, anon, authenticated;
grant execute on function public.sharm_track_ping(text, float8, float8) to service_role;
grant execute on function public.sharm_driver_track_token(uuid, boolean) to anon, authenticated;

-- لوحة السواق بتعرف هل تطبيق التتبّع متصل (بعت في آخر 10 دقايق)
create or replace function public.sharm_driver_me() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'email', auth.jwt() ->> 'email',
    'drivers', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'phone', p.phone, 'status', p.status,
        'is_available', p.is_available, 'docs_due', docs_due(p.id),
        'app_seen', coalesce(p.track_app_at > now() - interval '10 minutes', false)) order by p.created_at)
      from providers p
      where p.kind = 'driver' and auth.jwt() ->> 'email' is not null
        and (is_admin() or lower(p.owner_email) = lower(auth.jwt() ->> 'email'))), '[]'::jsonb));
$$;
