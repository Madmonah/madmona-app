begin;
-- (1) التريند: عدّاد زيارات يومي لكل مكان + دالة ترجّع الأكتر زيارة في آخر 7 أيام.
-- (2) الأدمن: قايمة إيميلات في settings + دوال الأدمن بتتأكد من إيميل اللي داخل بجوجل.

create table sharm.place_views (
  place_id uuid not null references sharm.places(id) on delete cascade,
  day date not null default current_date,
  views int not null default 0,
  primary key (place_id, day)
);
alter table sharm.place_views enable row level security;

create or replace function public.sharm_track_view(p_place uuid) returns void
language sql security definer set search_path = sharm as $$
  insert into place_views (place_id, day, views)
  select p_place, current_date, 1 where exists (select 1 from places where id = p_place)
  on conflict (place_id, day) do update set views = place_views.views + 1;
$$;

-- لحد ما يبقى فيه زيارات حقيقية، الترتيب بيكمّل بالأماكن اللي ليها صور ووصف متراجع والمعالم.
create or replace function public.sharm_trending(p_limit int default 12) returns jsonb
language sql stable security definer set search_path = sharm as $$
  with v as (select place_id, sum(views) as n from place_views where day > current_date - 7 group by 1)
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select jsonb_strip_nulls(jsonb_build_object(
      'id', p.id, 'c', p.category_code, 'n', p.name, 'lat', p.lat, 'lng', p.lng,
      'img', coalesce(p.media -> 'photos' -> 0 ->> 'url', p.media -> 'website_preview' ->> 'image'),
      'v', coalesce(v.n, 0))) as x
    from places p left join v on v.place_id = p.id
    where p.is_active
    order by coalesce(v.n, 0) desc, (coalesce(p.media, '{}'::jsonb) ? 'photos') desc, p.description_reviewed desc,
             (p.category_code in ('sight','beach')) desc, (coalesce(p.media, '{}'::jsonb) ? 'website_preview') desc, p.id
    limit least(greatest(p_limit, 1), 30)
  ) s;
$$;

insert into sharm.settings (key, value) values ('admin_emails', '["madmona@madmonacairo.com"]')
on conflict (key) do nothing;

create or replace function sharm.is_admin() returns boolean
language sql stable security definer set search_path = sharm as $$
  select coalesce((select value ? lower(coalesce(auth.jwt() ->> 'email', '')) from settings where key = 'admin_emails'), false);
$$;

create or replace function public.sharm_admin_overview() returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return jsonb_build_object(
    'email', auth.jwt() ->> 'email',
    'places', (select count(*) from places),
    'providers', (select coalesce(jsonb_object_agg(kind, n), '{}'::jsonb) from (select kind, count(*) as n from providers group by 1) s),
    'products', (select coalesce(jsonb_object_agg(service_code, n), '{}'::jsonb) from (select c.service_code, count(*) as n from master_products m join categories c on c.id = m.category_id group by 1) s),
    'pending', jsonb_build_object(
      'translations', (select count(*) from translation_queue where status = 'pending'),
      'descriptions', (select count(*) from places where description is not null and description <> '{}'::jsonb and not description_reviewed),
      'reviews', (select count(*) from place_reviews where status = 'pending'),
      'media', (select count(*) from place_media where status = 'pending'),
      'orders', (select count(*) from orders where status = 'new'))
  );
end $$;

create or replace function public.sharm_admin_providers() returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'kind', p.kind, 'name', p.name, 'phone', p.phone, 'status', p.status,
      'place', (select pl.name from places pl where pl.provider_id = p.id limit 1),
      'products', (select count(*) from provider_products pp where pp.provider_id = p.id)
    ) order by p.created_at desc), '[]'::jsonb) from providers p);
end $$;

create or replace function public.sharm_admin_add_provider(p_kind text, p_name_ar text, p_name_en text, p_phone text, p_place uuid default null) returns uuid
language plpgsql security definer set search_path = sharm as $$
declare pid uuid; pl places; nm jsonb;
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if p_kind not in ('supermarket','pharmacy','restaurant','cafe','driver','trip_operator') then raise exception 'bad_kind'; end if;
  nm := jsonb_strip_nulls(jsonb_build_object('ar', nullif(btrim(coalesce(p_name_ar, '')), ''), 'en', nullif(btrim(coalesce(p_name_en, '')), '')));
  if nm = '{}'::jsonb then raise exception 'name_required'; end if;
  if p_place is not null then select * into pl from places where id = p_place; end if;
  insert into providers (city_id, kind, name, phone, lat, lng, status)
  values ((select id from cities where slug = 'sharm-el-sheikh'), p_kind, nm, nullif(btrim(coalesce(p_phone, '')), ''), pl.lat, pl.lng, 'pending')
  returning id into pid;
  if p_place is not null then update places set provider_id = pid where id = p_place; end if;
  return pid;
end $$;

create or replace function public.sharm_admin_set_provider_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if p_status not in ('pending','active','paused','blocked') then raise exception 'bad_status'; end if;
  update providers set status = p_status where id = p_id;
end $$;

create or replace function public.sharm_admin_catalog() returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'service', c.service_code, 'category', c.name,
      'products', (select count(*) from master_products m where m.category_id = c.id)
    ) order by c.service_code, c.sort), '[]'::jsonb) from categories c);
end $$;

create trigger translate_providers after insert or update of name on sharm.providers
  for each row execute function sharm.enqueue_translations('id', 'name');

grant execute on function public.sharm_track_view(uuid), public.sharm_trending(int) to anon, authenticated;
grant execute on function public.sharm_admin_overview(), public.sharm_admin_providers(), public.sharm_admin_catalog(),
  public.sharm_admin_add_provider(text, text, text, text, uuid), public.sharm_admin_set_provider_status(uuid, text) to anon, authenticated;

commit;
