-- (1) من غير تطبيقات خارجية: شيل ربط تطبيق التتبّع (OwnTracks). التتبّع من لوحة السواق على خريطتنا بس.
-- (2) أفاتار لمقدم الخدمة (صورة عامة يشوفها الزبون) بدل الحرف الأول.
-- (3) معالم وأماكن دخولها مجاني.

drop function if exists public.sharm_driver_track_token(uuid, boolean);
drop function if exists public.sharm_track_ping(text, float8, float8);
alter table sharm.providers drop column if exists track_token, drop column if exists track_app_at;
alter table sharm.providers add column if not exists avatar_path text;

create or replace function public.sharm_driver_me() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'email', auth.jwt() ->> 'email',
    'drivers', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'phone', p.phone, 'status', p.status,
        'is_available', p.is_available, 'docs_due', docs_due(p.id), 'avatar_path', p.avatar_path) order by p.created_at)
      from providers p
      where p.kind = 'driver' and auth.jwt() ->> 'email' is not null
        and (is_admin() or lower(p.owner_email) = lower(auth.jwt() ->> 'email'))), '[]'::jsonb));
$$;

-- ───── الأفاتار ─────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "avatars insert by owner" on storage.objects;
create policy "avatars insert by owner" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and sharm.my_provider(((storage.foldername(name))[1])::uuid));
drop policy if exists "avatars update by owner" on storage.objects;
create policy "avatars update by owner" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and sharm.my_provider(((storage.foldername(name))[1])::uuid))
  with check (bucket_id = 'avatars' and sharm.my_provider(((storage.foldername(name))[1])::uuid));

create or replace function public.sharm_set_avatar(p_provider uuid, p_path text) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_account' using errcode = '42501'; end if;
  if p_path is null or split_part(p_path, '/', 1) <> p_provider::text then raise exception 'bad_path'; end if;
  update providers set avatar_path = p_path where id = p_provider;
end $$;
grant execute on function public.sharm_set_avatar(uuid, text) to anon, authenticated;

-- الزبون بيشوف أفاتار السواق مع اسمه وعربيته
create or replace function sharm.ride_view(p_id uuid) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'id', r.id, 'code', r.code, 'service', r.service_code, 'status', r.status, 'offered_fare', r.offered_fare,
    'final_fare', r.final_fare, 'currency', r.currency, 'reference_fare', r.reference_fare, 'pickup', r.pickup, 'dropoff', r.dropoff,
    'no_driver', (r.status = 'searching' and r.searching_since < now() - make_interval(mins => search_minutes())),
    'driver', (select jsonb_strip_nulls(jsonb_build_object('name', d.name, 'phone', d.phone, 'avatar', d.avatar_path,
                      'lat', case when r.status in ('accepted','started','returning') and d.located_at > now() - interval '5 minutes' then d.lat end,
                      'lng', case when r.status in ('accepted','started','returning') and d.located_at > now() - interval '5 minutes' then d.lng end,
                      'car', (select jsonb_strip_nulls(jsonb_build_object('make', v.make, 'model', v.model, 'color', v.color, 'plate', v.plate)) from vehicles v where v.provider_id = d.id limit 1)))
                 from providers d where d.id = r.driver_id),
    'offers', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'fare', f.fare, 'eta_min', f.eta_min,
                        'driver', (select d.name from providers d where d.id = f.driver_id)) order by f.fare), '[]'::jsonb)
                 from ride_offers f where f.ride_id = r.id and f.status = 'open'))
  from rides r where r.id = p_id;
$$;

-- ───── معالم دخولها مجاني ─────
-- مولات وممشى مفتوحين للجمهور من غير تذكرة. المصدر متسجل في free_source، وكله يتعدل من لوحة الأدمن.
update sharm.places set is_free = true, free_source = 'known_public_place'
 where is_active and is_free is null
   and lower(coalesce(name ->> 'en', name ->> 'default', '')) in ('il mercato', 'la strada', 'naama bay promenade', 'naama centre', 'royal nabq center');
-- أماكن دخولها بتذكرة (عشان ما تتعرضش كمجانية بالغلط)
update sharm.places set is_free = false, free_source = 'known_ticketed_place'
 where is_active and is_free is null
   and lower(coalesce(name ->> 'en', name ->> 'default', '')) in ('king tut museum');
