-- (1) تسجيل من غير تعقيد ولا موافقات: خانات أساسية قليلة، الحساب يشتغل فورًا،
--     والمستندات تتطلب بعد عدد طلبات محدد في الإعدادات (docs_after_orders).
-- (2) الخريطة: دخول مجاني، خدمات كل منتجع (ومنها المجاني للنزيل)، وسعر «يبدأ من» لأي نشاط.

insert into sharm.settings (key, value) values ('signup_auto_activate', 'true'), ('docs_after_orders', '10')
on conflict (key) do nothing;

-- ───── التسجيل ─────
alter table sharm.signup_fields add column if not exists stage text not null default 'signup' check (stage in ('signup','later'));
update sharm.signup_fields set stage = 'later', is_required = false
 where not ((provider_kind = 'driver' and code in ('name_ar','phone','vehicle_class','plate'))
         or (provider_kind <> 'driver' and code in ('name_ar','phone','location')));

create or replace function sharm.completed_jobs(p uuid) returns int
language sql stable security definer set search_path = sharm as $$
  select ((select count(*) from orders where provider_id = p and status = 'delivered')
        + (select count(*) from rides where driver_id = p and status = 'done'))::int;
$$;

create or replace function sharm.docs_missing(p uuid) returns int
language sql stable security definer set search_path = sharm as $$
  select count(*)::int from document_requirements r join providers pr on pr.kind = r.provider_kind
   where pr.id = p and r.is_required and r.blocks_activation
     and not exists (select 1 from provider_documents pd where pd.provider_id = p and pd.requirement_id = r.id and pd.status in ('submitted','approved'));
$$;

-- المستندات «مستحقة» لما مقدم الخدمة يكمّل العدد المحدد ولسه ناقصه مستندات أساسية
create or replace function sharm.docs_due(p uuid) returns boolean
language sql stable security definer set search_path = sharm as $$
  select completed_jobs(p) >= coalesce((select (value #>> '{}')::int from settings where key = 'docs_after_orders'), 10)
     and docs_missing(p) > 0;
$$;

-- ما ينفعش يقبل شغل جديد والمستندات مستحقة
create or replace function sharm.block_when_docs_due() returns trigger
language plpgsql security definer set search_path = sharm as $$
begin
  if tg_table_name = 'orders' then
    if new.status = 'accepted' and old.status = 'new' and docs_due(new.provider_id) then raise exception 'docs_required'; end if;
  elsif new.driver_id is not null and old.driver_id is null and docs_due(new.driver_id) then
    raise exception 'docs_required';
  end if;
  return new;
end $$;
drop trigger if exists orders_docs_due on sharm.orders;
create trigger orders_docs_due before update of status on sharm.orders for each row execute function sharm.block_when_docs_due();
drop trigger if exists rides_docs_due on sharm.rides;
create trigger rides_docs_due before update of driver_id on sharm.rides for each row execute function sharm.block_when_docs_due();

create or replace function public.sharm_signup(p_kind text, p_data jsonb) returns uuid
language plpgsql security definer set search_path = sharm as $$
declare em text := lower(auth.jwt() ->> 'email'); pid uuid; missing text; nm jsonb; ph text; d jsonb := coalesce(p_data, '{}'::jsonb);
        la float8 := nullif(d ->> 'lat', '')::float8; lo float8 := nullif(d ->> 'lng', '')::float8;
        auto boolean := coalesce((select (value #>> '{}')::boolean from settings where key = 'signup_auto_activate'), false);
begin
  if em is null then raise exception 'login_required'; end if;
  if not exists (select 1 from provider_kinds where code = p_kind and is_active) then raise exception 'bad_kind'; end if;
  select string_agg(f.code, ',') into missing from signup_fields f
   where f.provider_kind = p_kind and f.is_required
     and case when f.type = 'location' then la is null or lo is null else btrim(coalesce(d ->> f.code, '')) = '' end;
  if missing is not null then raise exception 'missing_fields:%', missing; end if;
  nm := jsonb_strip_nulls(jsonb_build_object('ar', nullif(btrim(d ->> 'name_ar'), ''), 'en', nullif(btrim(d ->> 'name_en'), '')));
  if nm = '{}'::jsonb then raise exception 'name_required'; end if;
  ph := norm_phone(d ->> 'phone');

  select id into pid from providers where kind = p_kind and lower(owner_email) = em order by created_at limit 1;
  if pid is null then
    insert into providers (city_id, kind, name, phone, lat, lng, address, status, owner_email, profile, delivery_mode)
    values ((select id from cities where slug = 'sharm-el-sheikh'), p_kind, nm, ph, la, lo,
            case when d ? 'address' then jsonb_build_object('text', d ->> 'address') end,
            case when auto then 'active' else 'pending' end, em, d,
            case when d ->> 'delivery' = 'madmona' then 'madmona' else 'store' end)
    returning id into pid;
  else
    update providers set name = nm, phone = ph, lat = coalesce(la, lat), lng = coalesce(lo, lng),
           address = case when d ? 'address' then jsonb_build_object('text', d ->> 'address') else address end,
           profile = profile || d,
           delivery_mode = case when d ->> 'delivery' in ('store','madmona') then d ->> 'delivery' else delivery_mode end
     where id = pid;
  end if;
  if p_kind = 'driver' then
    delete from vehicles where provider_id = pid;
    insert into vehicles (provider_id, class, make, model, color, plate, seats)
    select pid, coalesce(nullif(x ->> 'vehicle_class', ''), 'car'), x ->> 'make',
           nullif(btrim(coalesce(x ->> 'model', '') || ' ' || coalesce(x ->> 'year', '')), ''), x ->> 'color', x ->> 'plate', nullif(x ->> 'seats', '')::int
    from (select profile as x from providers where id = pid) s;
  end if;
  return pid;
end $$;

create or replace function public.sharm_signup_meta() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'code', k.code, 'name', k.name, 'blurb', k.blurb, 'icon', k.icon, 'dashboard', k.dashboard,
    'fields', (select coalesce(jsonb_agg(jsonb_build_object('code', f.code, 'label', f.label, 'hint', f.hint, 'type', f.type,
                 'options', f.options, 'required', f.is_required, 'stage', f.stage) order by (f.stage = 'later'), f.sort), '[]'::jsonb) from signup_fields f where f.provider_kind = k.code),
    'documents', (select coalesce(jsonb_agg(jsonb_build_object('code', d.code, 'name', d.name, 'hint', d.hint,
                 'required', d.is_required, 'blocking', d.blocks_activation) order by d.sort), '[]'::jsonb) from document_requirements d where d.provider_kind = k.code)
  ) order by k.sort), '[]'::jsonb)
  from provider_kinds k where k.is_active;
$$;

create or replace function public.sharm_my_applications() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'kind', p.kind, 'name', p.name, 'status', p.status, 'profile', p.profile,
    'dashboard', (select dashboard from provider_kinds where code = p.kind),
    'completed', completed_jobs(p.id), 'docs_due', docs_due(p.id),
    'docs_after', coalesce((select (value #>> '{}')::int from settings where key = 'docs_after_orders'), 10),
    'documents', (select coalesce(jsonb_agg(jsonb_build_object('code', r.code, 'name', r.name, 'hint', r.hint,
        'required', r.is_required, 'blocking', r.blocks_activation,
        'status', coalesce((select pd.status from provider_documents pd where pd.provider_id = p.id and pd.requirement_id = r.id), 'missing')
      ) order by r.sort), '[]'::jsonb) from document_requirements r where r.provider_kind = p.kind)
  ) order by p.created_at), '[]'::jsonb)
  from providers p
  where auth.jwt() ->> 'email' is not null and lower(p.owner_email) = lower(auth.jwt() ->> 'email');
$$;

create or replace function public.sharm_store_me() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'email', auth.jwt() ->> 'email',
    'stores', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'kind', p.kind, 'name', p.name, 'status', p.status, 'is_available', p.is_available,
        'delivery_mode', p.delivery_mode, 'delivery_fee', p.delivery_fee, 'docs_due', docs_due(p.id),
        'products', (select count(*) from provider_products pp where pp.provider_id = p.id),
        'new_orders', (select count(*) from orders o where o.provider_id = p.id and o.status = 'new')
      ) order by p.created_at)
      from providers p
      where p.kind in ('supermarket','pharmacy') and auth.jwt() ->> 'email' is not null
        and (is_admin() or lower(p.owner_email) = lower(auth.jwt() ->> 'email'))), '[]'::jsonb));
$$;

create or replace function public.sharm_driver_me() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'email', auth.jwt() ->> 'email',
    'drivers', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'phone', p.phone, 'status', p.status,
        'is_available', p.is_available, 'docs_due', docs_due(p.id)) order by p.created_at)
      from providers p
      where p.kind = 'driver' and auth.jwt() ->> 'email' is not null
        and (is_admin() or lower(p.owner_email) = lower(auth.jwt() ->> 'email'))), '[]'::jsonb));
$$;

-- المحل اللي مستنداته مستحقة ما يظهرش للزبون لحد ما يرفعها
create or replace function public.sharm_stores(p_kind text) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.name, 'is_available', p.is_available, 'lat', p.lat, 'lng', p.lng,
      'delivery_mode', p.delivery_mode, 'delivery_fee', p.delivery_fee,
      'products', (select count(*) from provider_products pp where pp.provider_id = p.id and pp.is_available)
    ) order by p.is_available desc, p.created_at), '[]'::jsonb)
  from providers p
  where p.kind = p_kind and p.status = 'active' and not docs_due(p.id)
    and exists (select 1 from provider_products pp where pp.provider_id = p.id and pp.is_available);
$$;

-- ───── الخريطة: مجاني، خدمات المنتجع، والأسعار ─────
alter table sharm.places
  add column if not exists is_free boolean,
  add column if not exists free_source text,
  add column if not exists price_from numeric(12,2),
  add column if not exists price_currency text not null default 'EGP',
  add column if not exists price_note jsonb;

create table if not exists sharm.amenities (
  code text primary key, name jsonb not null, icon text, sort int not null default 0
);
create table if not exists sharm.place_amenities (
  place_id uuid not null references sharm.places(id) on delete cascade,
  amenity_code text not null references sharm.amenities(code) on delete cascade,
  is_free boolean,                 -- true = ببلاش للنزيل، false = بفلوس، null = موجود ومش معروف
  source text,
  primary key (place_id, amenity_code)
);
alter table sharm.amenities enable row level security;
alter table sharm.place_amenities enable row level security;
create trigger translate_amenities after insert or update of name on sharm.amenities
  for each row execute function sharm.enqueue_translations('code', 'name');

insert into sharm.amenities (code, name, sort) values
 ('wifi',            '{"ar":"واي فاي","en":"Wi-Fi"}', 1),
 ('pool',            '{"ar":"حمام سباحة","en":"Swimming pool"}', 2),
 ('private_beach',   '{"ar":"شاطئ خاص","en":"Private beach"}', 3),
 ('sunbeds',         '{"ar":"شماسي وكراسي بحر","en":"Sunbeds and umbrellas"}', 4),
 ('beach_towels',    '{"ar":"فوط البحر","en":"Beach towels"}', 5),
 ('aqua_park',       '{"ar":"أكوا بارك","en":"Aqua park"}', 6),
 ('kids_club',       '{"ar":"نادي أطفال","en":"Kids club"}', 7),
 ('animation',       '{"ar":"أنيميشن وعروض","en":"Animation and shows"}', 8),
 ('gym',             '{"ar":"جيم","en":"Gym"}', 9),
 ('spa',             '{"ar":"سبا","en":"Spa"}', 10),
 ('beach_shuttle',   '{"ar":"أتوبيس للشاطئ","en":"Beach shuttle"}', 11),
 ('airport_shuttle', '{"ar":"توصيل المطار","en":"Airport transfer"}', 12),
 ('parking',         '{"ar":"جراج","en":"Parking"}', 13),
 ('restaurant',      '{"ar":"مطعم","en":"Restaurant"}', 14),
 ('bar',             '{"ar":"بار","en":"Bar"}', 15)
on conflict (code) do nothing;

create or replace function public.sharm_places() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'id', p.id, 'c', p.category_code, 'n', p.name,
    'd', case when p.description_reviewed then p.description end,
    'lat', p.lat, 'lng', p.lng, 'ph', p.phone, 'w', p.website,
    'h', coalesce(p.hours ->> 'osm', p.hours ->> 'text'),
    'm', p.media, 'r', p.rating_avg, 'rc', nullif(p.rating_count, 0),
    'free', p.is_free, 'pf', p.price_from, 'pc', case when p.price_from is not null then p.price_currency end, 'pn', p.price_note,
    'am', (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('c', a.amenity_code, 'f', a.is_free)) order by (a.is_free is not true), am.sort)
             from place_amenities a join amenities am on am.code = a.amenity_code where a.place_id = p.id)
  ))), '[]'::jsonb)
  from places p where p.is_active;
$$;

create or replace function public.sharm_amenities() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select coalesce(jsonb_object_agg(code, name), '{}'::jsonb) from amenities;
$$;

-- ───── الأدمن: تعديل مجاني / سعر / خدمات أي مكان ─────
create or replace function public.sharm_admin_find_places(p_q text) returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select jsonb_build_object('id', p.id, 'name', p.name, 'category', p.category_code, 'is_free', p.is_free,
      'price_from', p.price_from, 'price_currency', p.price_currency, 'price_note', p.price_note,
      'amenities', (select coalesce(jsonb_agg(jsonb_build_object('code', a.amenity_code, 'free', a.is_free)), '[]'::jsonb) from place_amenities a where a.place_id = p.id)) as x
    from places p
    where p.is_active and (p.name ->> 'ar' ilike '%' || p_q || '%' or p.name ->> 'en' ilike '%' || p_q || '%' or p.name ->> 'default' ilike '%' || p_q || '%')
    order by length(coalesce(p.name ->> 'en', p.name ->> 'ar', p.name ->> 'default')) limit 12) s);
end $$;

create or replace function public.sharm_admin_save_place(
  p_id uuid, p_free boolean, p_price numeric, p_currency text, p_note text, p_amenities jsonb
) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  update places set is_free = p_free, free_source = case when p_free is null then null else 'admin' end,
         price_from = case when p_price > 0 then p_price end,
         price_currency = case when upper(coalesce(p_currency, '')) in ('EGP','USD','EUR') then upper(p_currency) else 'EGP' end,
         price_note = case when btrim(coalesce(p_note, '')) <> '' then jsonb_build_object('ar', btrim(p_note)) end
   where id = p_id;
  delete from place_amenities where place_id = p_id;
  insert into place_amenities (place_id, amenity_code, is_free, source)
  select p_id, x.code, x.free, 'admin'
  from jsonb_to_recordset(coalesce(p_amenities, '[]'::jsonb)) as x(code text, free boolean)
  where exists (select 1 from amenities a where a.code = x.code);
end $$;

create or replace function public.sharm_fares() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) from settings
   where key in ('shop_trip_fee_usd', 'taxi_flag_egp', 'taxi_per_km_egp', 'docs_after_orders');
$$;

grant execute on function public.sharm_amenities(), public.sharm_admin_find_places(text),
  public.sharm_admin_save_place(uuid, boolean, numeric, text, text, jsonb) to anon, authenticated;

-- ───── أماكن دخولها مجاني ─────
-- دور العبادة والنُصب المفتوحة والأسواق والساحات العامة المعروفة. المصدر مكتوب في free_source،
-- وكلها تتعدل من لوحة الأدمن لو طلع فيها حاجة غير كده على الأرض.
update sharm.places set is_free = true, free_source = 'known_public_place'
 where is_free is null and is_active and (
       (extra ->> 'kind' in ('place_of_worship') and coalesce(name ->> 'en', '') !~* 'taj mahal')
    or extra ->> 'kind' in ('artwork', 'monument')
    or coalesce(name ->> 'en', name ->> 'default', '') ~* '^(old market|soho square|al sahaba mosque|al-mostafa mosque)$');
