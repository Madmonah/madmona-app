-- إيجار الشاليهات والغرف الفندقية + إيجار العربيات + أسعار وخصومات شركات السياحة على الفنادق + سعر استرشادي للفنادق.
-- نفس النظام: صاحب الوحدة أو السمسار أو مكتب التأجير أو شركة السياحة بيسجل نفسه ويضيف عروضه بنفسه.
-- الدفع عند الوصول/الاستلام. عمولة مضمونة بتتسجل لما الحجز يتم (completed) وبتتحصل بره المنصة زي الباقي.

-- ── أنواع مقدمي الخدمة الجديدة ──
insert into sharm.provider_kinds (code, name, blurb, icon, dashboard, sort, is_active) values
('host', '{"ar":"صاحب شاليه أو غرفة فندقية","en":"Chalet or hotel room owner","ru":"Владелец шале или номера","uk":"Власник шале або номера","it":"Proprietario di chalet o camera","de":"Besitzer von Chalet oder Hotelzimmer","pl":"Właściciel domku lub pokoju","zh":"度假屋或客房业主","ja":"シャレー・客室オーナー"}',
  '{"ar":"ضيف وحدتك بالصور والسعر واستقبل طلبات الحجز","en":"Add your unit with photos and a price, and receive booking requests"}', 'bed', '/host', 7, true),
('broker', '{"ar":"سمسار إيجارات","en":"Rental broker","ru":"Брокер по аренде","uk":"Брокер з оренди","it":"Agente per affitti","de":"Mietmakler","pl":"Pośrednik wynajmu","zh":"租赁中介","ja":"賃貸ブローカー"}',
  '{"ar":"ضيف الوحدات اللي معاك واستقبل طلبات الحجز","en":"Add the units you handle and receive booking requests"}', 'key', '/host', 8, true),
('travel_agency', '{"ar":"شركة سياحة","en":"Travel agency","ru":"Турагентство","uk":"Турагенція","it":"Agenzia di viaggi","de":"Reisebüro","pl":"Biuro podróży","zh":"旅行社","ja":"旅行会社"}',
  '{"ar":"قدّم أسعارك وخصوماتك على الإقامة في الفنادق","en":"Offer your prices and discounts for hotel stays"}', 'ticket', '/host', 9, true),
('car_rental', '{"ar":"مكتب تأجير عربيات","en":"Car rental office","ru":"Прокат автомобилей","uk":"Прокат автомобілів","it":"Autonoleggio","de":"Autovermietung","pl":"Wypożyczalnia aut","zh":"租车行","ja":"レンタカー店"}',
  '{"ar":"ضيف عربياتك بالسعر اليومي واستقبل طلبات الإيجار","en":"Add your cars with a daily price and receive rental requests"}', 'car', '/host', 10, true)
on conflict (code) do update set name = excluded.name, blurb = excluded.blurb, icon = excluded.icon, dashboard = excluded.dashboard, sort = excluded.sort, is_active = true;

-- التسجيل بسيط: الاسم والتليفون بس (نفس حقول السوبرماركت الأساسية)
insert into sharm.signup_fields (provider_kind, code, label, hint, type, options, is_required, sort, stage)
select k.code, f.code, f.label, f.hint, f.type, f.options, f.is_required, f.sort, f.stage
  from sharm.signup_fields f cross join (values ('host'), ('broker'), ('travel_agency'), ('car_rental')) k(code)
 where f.provider_kind = 'supermarket' and f.code in ('name_ar', 'name_en', 'phone')
   and not exists (select 1 from sharm.signup_fields x where x.provider_kind = k.code and x.code = f.code);

-- ── الخدمات في الرئيسية + العمولة الاسترشادية ──
insert into sharm.services (code, name, icon, sort, is_active, payment, config) values
('stays', '{"ar":"شاليهات وغرف","en":"Chalets & rooms","ru":"Шале и номера","uk":"Шале та номери","it":"Chalet e camere","de":"Chalets & Zimmer","pl":"Domki i pokoje","zh":"度假屋与客房","ja":"シャレー・客室"}', 'bed', 5, true, 'cash', '{"href":"/stays"}'),
('car_rental', '{"ar":"إيجار عربيات","en":"Car rental","ru":"Прокат авто","uk":"Прокат авто","it":"Autonoleggio","de":"Mietwagen","pl":"Wynajem aut","zh":"租车","ja":"レンタカー"}', 'key', 6, true, 'cash', '{"href":"/cars"}')
on conflict (code) do update set name = excluded.name, icon = excluded.icon, is_active = true, config = excluded.config;
update sharm.services set sort = 7 where code = 'pharmacy' and sort = 5;
update sharm.services set sort = 8 where code = 'food';
update sharm.services set sort = 9 where code = 'trips';

insert into sharm.commission_rules (service_code, city_id, percent, fixed_amount, currency)
select s.code, r.city_id, 10, 0, r.currency
  from (values ('stays'), ('car_rental')) s(code)
  cross join lateral (select city_id, currency from sharm.commission_rules where service_code = 'mart' order by active_from desc limit 1) r
 where not exists (select 1 from sharm.commission_rules x where x.service_code = s.code);

-- ── العروض ──
create table if not exists sharm.listings (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references sharm.providers(id) on delete cascade,
  type text not null check (type in ('stay', 'car')),
  subtype text not null,
  title text not null,
  description text,
  place_id uuid references sharm.places(id) on delete set null,
  area text,
  price numeric(12,2) not null check (price > 0),
  currency text not null default 'USD' check (currency in ('USD', 'EGP', 'EUR')),
  min_units int not null default 1 check (min_units between 1 and 90),
  specs jsonb not null default '{}'::jsonb,
  photos jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table sharm.listings enable row level security;
create index if not exists listings_type on sharm.listings (type, is_active);
create index if not exists listings_place on sharm.listings (place_id) where place_id is not null;

create table if not exists sharm.hotel_offers (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references sharm.providers(id) on delete cascade,
  place_id uuid not null references sharm.places(id) on delete cascade,
  board text not null default 'AI' check (board in ('RO', 'BB', 'HB', 'FB', 'AI')),
  room text,
  price numeric(12,2) not null check (price > 0),
  currency text not null default 'USD' check (currency in ('USD', 'EGP', 'EUR')),
  per text not null default 'room' check (per in ('room', 'person')),
  discount_percent numeric(5,2) not null default 0 check (discount_percent >= 0 and discount_percent <= 90),
  valid_to date,
  note text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table sharm.hotel_offers enable row level security;
create index if not exists hotel_offers_place on sharm.hotel_offers (place_id, is_active);

create table if not exists sharm.rental_bookings (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  listing_id uuid references sharm.listings(id) on delete set null,
  offer_id uuid references sharm.hotel_offers(id) on delete set null,
  provider_id uuid not null references sharm.providers(id) on delete cascade,
  service_code text not null,
  title text not null,
  customer_id uuid references sharm.users(id),
  customer_name text not null,
  customer_phone text not null,
  date_from date not null,
  date_to date not null,
  units int not null,
  guests int not null default 1,
  total numeric(12,2) not null,
  currency text not null,
  commission numeric(12,2) not null default 0,
  status text not null default 'new' check (status in ('new', 'accepted', 'rejected', 'cancelled', 'completed')),
  notes text,
  notified_at timestamptz,
  created_at timestamptz not null default now()
);
alter table sharm.rental_bookings enable row level security;
create index if not exists rental_bookings_provider on sharm.rental_bookings (provider_id, created_at desc);
alter table sharm.commission_ledger add column if not exists rental_id uuid references sharm.rental_bookings(id) on delete cascade;

-- صور العروض: مجلد عام، كل مقدم خدمة يرفع في مجلده بس
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listings', 'listings', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "listings public read" on storage.objects;
create policy "listings public read" on storage.objects for select using (bucket_id = 'listings');
drop policy if exists "listings insert by owner" on storage.objects;
create policy "listings insert by owner" on storage.objects for insert to authenticated
  with check (bucket_id = 'listings' and sharm.my_provider(((storage.foldername(name))[1])::uuid));
drop policy if exists "listings delete by owner" on storage.objects;
create policy "listings delete by owner" on storage.objects for delete to authenticated
  using (bucket_id = 'listings' and sharm.my_provider(((storage.foldername(name))[1])::uuid));

-- ── عرض العرض ──
create or replace function sharm.listing_view(l sharm.listings) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object('id', l.id, 'type', l.type, 'subtype', l.subtype, 'title', l.title, 'description', l.description,
    'area', l.area, 'price', l.price, 'currency', l.currency, 'min_units', l.min_units, 'specs', l.specs, 'photos', l.photos,
    'active', l.is_active,
    'place', (select jsonb_build_object('id', p.id, 'n', p.name) from places p where p.id = l.place_id),
    'by', (select jsonb_build_object('name', pr.name, 'kind', pr.kind, 'avatar', pr.avatar_path) from providers pr where pr.id = l.provider_id));
$$;

create or replace function public.sharm_listings(p_type text, p_place uuid default null) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select coalesce(jsonb_agg(listing_view(l) order by l.created_at desc), '[]'::jsonb)
    from listings l join providers pr on pr.id = l.provider_id
   where l.type = p_type and l.is_active and pr.status = 'active' and (p_place is null or l.place_id = p_place);
$$;

create or replace function public.sharm_my_listings(p_provider uuid) returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_account' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(listing_view(l) order by l.created_at desc), '[]'::jsonb) from listings l where l.provider_id = p_provider);
end $$;

create or replace function public.sharm_listing_save(p_provider uuid, p_id uuid, p_data jsonb) returns uuid
language plpgsql security definer set search_path = sharm as $$
declare k text; ty text; sub text := p_data ->> 'subtype'; ttl text := btrim(coalesce(p_data ->> 'title', '')); pr numeric := nullif(p_data ->> 'price', '')::numeric;
        cur text := coalesce(nullif(p_data ->> 'currency', ''), 'USD'); ph jsonb := coalesce(p_data -> 'photos', '[]'::jsonb); lid uuid; bad int;
begin
  if not my_provider(p_provider) then raise exception 'not_your_account' using errcode = '42501'; end if;
  select kind into k from providers where id = p_provider;
  ty := case when k in ('host', 'broker') then 'stay' when k = 'car_rental' then 'car' end;
  if ty is null then raise exception 'kind_cannot_list'; end if;
  if ty = 'stay' and sub not in ('chalet', 'hotel_room', 'apartment', 'villa', 'studio') then raise exception 'bad_subtype'; end if;
  if ty = 'car' and sub not in ('economy', 'sedan', 'suv', 'van') then raise exception 'bad_subtype'; end if;
  if length(ttl) < 3 then raise exception 'title_required'; end if;
  if pr is null or pr <= 0 then raise exception 'price_required'; end if;
  if cur not in ('USD', 'EGP', 'EUR') then raise exception 'bad_currency'; end if;
  if jsonb_typeof(ph) <> 'array' or jsonb_array_length(ph) > 10 then raise exception 'bad_photos'; end if;
  select count(*) into bad from jsonb_array_elements_text(ph) x where split_part(x, '/', 1) <> p_provider::text;
  if bad > 0 then raise exception 'bad_photos'; end if;
  if p_id is null then
    insert into listings (provider_id, type, subtype, title, description, place_id, area, price, currency, min_units, specs, photos)
    values (p_provider, ty, sub, ttl, nullif(btrim(coalesce(p_data ->> 'description', '')), ''), nullif(p_data ->> 'place_id', '')::uuid,
            nullif(btrim(coalesce(p_data ->> 'area', '')), ''), pr, cur, greatest(coalesce(nullif(p_data ->> 'min_units', '')::int, 1), 1),
            coalesce(p_data -> 'specs', '{}'::jsonb), ph)
    returning id into lid;
  else
    update listings set subtype = sub, title = ttl, description = nullif(btrim(coalesce(p_data ->> 'description', '')), ''),
           place_id = nullif(p_data ->> 'place_id', '')::uuid, area = nullif(btrim(coalesce(p_data ->> 'area', '')), ''), price = pr, currency = cur,
           min_units = greatest(coalesce(nullif(p_data ->> 'min_units', '')::int, 1), 1), specs = coalesce(p_data -> 'specs', '{}'::jsonb), photos = ph, updated_at = now()
     where id = p_id and provider_id = p_provider returning id into lid;
    if lid is null then raise exception 'not_found'; end if;
  end if;
  return lid;
end $$;

create or replace function public.sharm_listing_set_active(p_provider uuid, p_id uuid, p_on boolean) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_account' using errcode = '42501'; end if;
  update listings set is_active = p_on, updated_at = now() where id = p_id and provider_id = p_provider;
end $$;

-- ── عروض شركات السياحة على الفنادق ──
create or replace function sharm.offer_view(o sharm.hotel_offers) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object('id', o.id, 'board', o.board, 'room', o.room, 'price', o.price, 'currency', o.currency, 'per', o.per,
    'discount', o.discount_percent, 'final', round(o.price * (100 - o.discount_percent) / 100, 2), 'valid_to', o.valid_to, 'note', o.note, 'active', o.is_active,
    'place', (select jsonb_build_object('id', p.id, 'n', p.name) from places p where p.id = o.place_id),
    'by', (select jsonb_build_object('name', pr.name) from providers pr where pr.id = o.provider_id));
$$;

create or replace function public.sharm_offer_save(p_provider uuid, p_id uuid, p_data jsonb) returns uuid
language plpgsql security definer set search_path = sharm as $$
declare oid uuid; pr numeric := nullif(p_data ->> 'price', '')::numeric; pl uuid := nullif(p_data ->> 'place_id', '')::uuid;
        cur text := coalesce(nullif(p_data ->> 'currency', ''), 'USD'); dis numeric := coalesce(nullif(p_data ->> 'discount', '')::numeric, 0);
begin
  if not my_provider(p_provider) then raise exception 'not_your_account' using errcode = '42501'; end if;
  if (select kind from providers where id = p_provider) <> 'travel_agency' then raise exception 'kind_cannot_offer'; end if;
  if not exists (select 1 from places where id = pl and category_code = 'hotel' and is_active) then raise exception 'hotel_required'; end if;
  if pr is null or pr <= 0 then raise exception 'price_required'; end if;
  if dis < 0 or dis > 90 then raise exception 'bad_discount'; end if;
  if p_id is null then
    insert into hotel_offers (provider_id, place_id, board, room, price, currency, per, discount_percent, valid_to, note)
    values (p_provider, pl, coalesce(nullif(p_data ->> 'board', ''), 'AI'), nullif(btrim(coalesce(p_data ->> 'room', '')), ''), pr, cur,
            coalesce(nullif(p_data ->> 'per', ''), 'room'), dis, nullif(p_data ->> 'valid_to', '')::date, nullif(btrim(coalesce(p_data ->> 'note', '')), ''))
    returning id into oid;
  else
    update hotel_offers set place_id = pl, board = coalesce(nullif(p_data ->> 'board', ''), 'AI'), room = nullif(btrim(coalesce(p_data ->> 'room', '')), ''),
           price = pr, currency = cur, per = coalesce(nullif(p_data ->> 'per', ''), 'room'), discount_percent = dis,
           valid_to = nullif(p_data ->> 'valid_to', '')::date, note = nullif(btrim(coalesce(p_data ->> 'note', '')), '')
     where id = p_id and provider_id = p_provider returning id into oid;
    if oid is null then raise exception 'not_found'; end if;
  end if;
  return oid;
end $$;

create or replace function public.sharm_offer_set_active(p_provider uuid, p_id uuid, p_on boolean) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_account' using errcode = '42501'; end if;
  update hotel_offers set is_active = p_on where id = p_id and provider_id = p_provider;
end $$;

create or replace function public.sharm_my_offers(p_provider uuid) returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_account' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(offer_view(o) order by o.created_at desc), '[]'::jsonb) from hotel_offers o where o.provider_id = p_provider);
end $$;

create or replace function public.sharm_offer(p_id uuid) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select offer_view(o) from hotel_offers o join providers pr on pr.id = o.provider_id
   where o.id = p_id and o.is_active and pr.status = 'active' and (o.valid_to is null or o.valid_to >= current_date);
$$;

-- كل اللي متاح في فندق معيّن: عروض الشركات + الوحدات المعروضة للإيجار فيه
create or replace function public.sharm_place_offers(p_place uuid) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'offers', (select coalesce(jsonb_agg(offer_view(o) order by round(o.price * (100 - o.discount_percent) / 100, 2)), '[]'::jsonb)
                 from hotel_offers o join providers pr on pr.id = o.provider_id
                where o.place_id = p_place and o.is_active and pr.status = 'active' and (o.valid_to is null or o.valid_to >= current_date)),
    'stays', (select count(*) from listings l join providers pr on pr.id = l.provider_id where l.place_id = p_place and l.type = 'stay' and l.is_active and pr.status = 'active'));
$$;

-- ── الحجز ──
create or replace function sharm.rental_view(b sharm.rental_bookings, p_owner boolean) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object('id', b.id, 'code', b.code, 'title', b.title, 'service', b.service_code, 'from', b.date_from, 'to', b.date_to, 'units', b.units,
    'guests', b.guests, 'total', b.total, 'currency', b.currency, 'status', b.status, 'notes', b.notes, 'created_at', b.created_at,
    'customer', case when p_owner then jsonb_build_object('name', b.customer_name, 'phone', b.customer_phone) end,
    'commission', case when p_owner then b.commission end,
    -- رقم صاحب العرض بيظهر للزبون بعد ما الحجز يتأكد
    'by', (select jsonb_build_object('name', pr.name, 'phone', case when b.status in ('accepted', 'completed') then pr.phone end) from providers pr where pr.id = b.provider_id));
$$;

create or replace function public.sharm_rent(p_listing uuid, p_offer uuid, p_name text, p_phone text, p_from date, p_to date, p_guests int, p_notes text, p_lang text) returns jsonb
language plpgsql security definer set search_path = sharm as $$
declare l listings; o hotel_offers; ph text; uid uuid; n int; tot numeric; cur text; prov uuid; svc text; ttl text; g int := greatest(coalesce(p_guests, 1), 1); b rental_bookings; c text;
begin
  if p_from is null or p_to is null or p_from < current_date or p_to < p_from or p_to > current_date + 400 then raise exception 'bad_dates'; end if;
  begin ph := norm_phone(p_phone); exception when others then raise exception 'phone_invalid'; end;
  if (select count(*) from rental_bookings where customer_phone = ph and status = 'new') >= 5 then raise exception 'too_many'; end if;
  if p_listing is not null then
    select x.* into l from listings x join providers pr on pr.id = x.provider_id where x.id = p_listing and x.is_active and pr.status = 'active';
    if not found then raise exception 'not_found'; end if;
    n := case when l.type = 'stay' then p_to - p_from else p_to - p_from + 1 end;
    if n < 1 then raise exception 'bad_dates'; end if;
    if n < l.min_units then raise exception 'min_units:%', l.min_units; end if;
    if exists (select 1 from rental_bookings x where x.listing_id = l.id and x.status = 'accepted'
                and case when l.type = 'stay' then x.date_from < p_to and x.date_to > p_from else x.date_from <= p_to and x.date_to >= p_from end) then
      raise exception 'not_available';
    end if;
    tot := l.price * n; cur := l.currency; prov := l.provider_id; ttl := l.title; svc := case when l.type = 'stay' then 'stays' else 'car_rental' end;
  elsif p_offer is not null then
    select x.* into o from hotel_offers x join providers pr on pr.id = x.provider_id
     where x.id = p_offer and x.is_active and pr.status = 'active' and (x.valid_to is null or x.valid_to >= current_date);
    if not found then raise exception 'not_found'; end if;
    n := p_to - p_from;
    if n < 1 then raise exception 'bad_dates'; end if;
    tot := round(o.price * (100 - o.discount_percent) / 100, 2) * n * case when o.per = 'person' then g else 1 end;
    cur := o.currency; prov := o.provider_id; svc := 'stays';
    ttl := (select coalesce(p.name ->> 'en', p.name ->> 'ar', p.name ->> 'default') from places p where p.id = o.place_id) || ' · ' || o.board || coalesce(' · ' || o.room, '');
  else raise exception 'not_found';
  end if;
  uid := guest_user(p_name, ph, p_lang);
  loop
    c := 'B' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5));
    exit when not exists (select 1 from rental_bookings x where x.code = c);
  end loop;
  insert into rental_bookings (code, listing_id, offer_id, provider_id, service_code, title, customer_id, customer_name, customer_phone, date_from, date_to, units, guests, total, currency, commission, notes)
  values (c, l.id, o.id, prov, svc, ttl, uid, btrim(p_name), ph, p_from, p_to, n, g, tot, cur, service_commission(svc, tot), nullif(btrim(coalesce(p_notes, '')), ''))
  returning * into b;
  return rental_view(b, false);
end $$;

create or replace function public.sharm_rental(p_id uuid) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select rental_view(b, false) from rental_bookings b where b.id = p_id;
$$;

create or replace function public.sharm_rental_cancel(p_id uuid, p_phone text) returns jsonb
language plpgsql security definer set search_path = sharm as $$
declare b rental_bookings;
begin
  update rental_bookings set status = 'cancelled' where id = p_id and customer_phone = norm_phone(p_phone) and status in ('new', 'accepted') returning * into b;
  if not found then raise exception 'cannot_cancel'; end if;
  return rental_view(b, false);
end $$;

create or replace function public.sharm_my_rentals(p_provider uuid) returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_account' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(rental_view(b, true) order by b.created_at desc), '[]'::jsonb)
            from (select * from rental_bookings where provider_id = p_provider order by created_at desc limit 100) b);
end $$;

create or replace function public.sharm_rental_set_status(p_provider uuid, p_id uuid, p_status text) returns jsonb
language plpgsql security definer set search_path = sharm as $$
declare b rental_bookings; l listings;
begin
  if not my_provider(p_provider) then raise exception 'not_your_account' using errcode = '42501'; end if;
  select * into b from rental_bookings where id = p_id and provider_id = p_provider for update;
  if not found then raise exception 'not_found'; end if;
  if not ((b.status = 'new' and p_status in ('accepted', 'rejected')) or (b.status = 'accepted' and p_status in ('completed', 'cancelled'))) then raise exception 'bad_status'; end if;
  if p_status = 'accepted' and b.listing_id is not null then
    select * into l from listings where id = b.listing_id;
    if exists (select 1 from rental_bookings x where x.listing_id = b.listing_id and x.id <> b.id and x.status = 'accepted'
                and case when l.type = 'stay' then x.date_from < b.date_to and x.date_to > b.date_from else x.date_from <= b.date_to and x.date_to >= b.date_from end) then
      raise exception 'not_available';
    end if;
  end if;
  update rental_bookings set status = p_status where id = b.id returning * into b;
  if p_status = 'completed' and b.commission > 0 then
    insert into commission_ledger (provider_id, rental_id, amount, currency) values (b.provider_id, b.id, b.commission, b.currency);
  end if;
  return rental_view(b, true);
end $$;

-- إشعار الموبايل لصاحب العرض بحجز جديد (مرة واحدة لكل حجز)
create or replace function public.sharm_push_claim_rental(p_id uuid) returns jsonb
language plpgsql security definer set search_path = sharm as $$
declare b rental_bookings;
begin
  update rental_bookings set notified_at = now() where id = p_id and status = 'new' and notified_at is null returning * into b;
  if not found then return null; end if;
  return jsonb_build_object('title', 'طلب حجز جديد على مضمونة', 'url', '/host',
    'body', b.customer_name || ' · ' || b.title || ' · ' || b.units::text || case when b.service_code = 'car_rental' then ' يوم' else ' ليلة' end,
    'subs', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb)
               from push_subscriptions s where s.provider_id = b.provider_id));
end $$;
revoke execute on function public.sharm_push_claim_rental(uuid) from public, anon, authenticated;
grant execute on function public.sharm_push_claim_rental(uuid) to service_role;

-- شير واكسب: الزبون اللي جه من لينك وحجز بيتحسب كمان
create or replace function sharm.referral_on_commission() returns trigger
language plpgsql security definer set search_path = sharm as $$
declare pct numeric := coalesce((select (value #>> '{}')::numeric from settings where key = 'referral_percent'), 0);
        days int := coalesce((select (value #>> '{}')::int from settings where key = 'referral_days'), 30);
        ref uuid; src text; cust uuid;
begin
  if pct <= 0 or new.amount <= 0 then return new; end if;
  select referred_by into ref from providers where id = new.provider_id and referred_by is not null and referred_at > now() - make_interval(days => days);
  if ref is not null then src := 'provider';
  else
    if new.order_id is not null then select customer_id into cust from orders where id = new.order_id;
    elsif new.ride_id is not null then select customer_id into cust from rides where id = new.ride_id;
    elsif new.rental_id is not null then select customer_id into cust from rental_bookings where id = new.rental_id; end if;
    select referred_by into ref from users where id = cust and referred_by is not null and referred_at > now() - make_interval(days => days);
    if ref is not null then src := 'customer'; end if;
  end if;
  if ref is not null then
    insert into referral_earnings (referrer_id, ledger_id, source, amount, currency)
    values (ref, new.id, src, round(new.amount * pct / 100, 2), new.currency) on conflict (ledger_id) do nothing;
  end if;
  return new;
end $$;

-- ── سعر استرشادي للفنادق على الخريطة (لليلة، غرفة لفردين). حسب عدد النجوم لو معروف، وإلا رقم عام. يتعدل لكل فندق من الأدمن. ──
update sharm.places set
  price_from = case coalesce(extra ->> 'stars', '') when '5' then 90 when '4' then 55 when '3' then 35 else 45 end,
  price_currency = 'USD',
  price_note = '{"ar":"سعر استرشادي لليلة لغرفة لفردين، مش سعر حجز","en":"Indicative price per night for a double room, not a booking price","ru":"Ориентировочная цена за ночь за двухместный номер, не цена бронирования","uk":"Орієнтовна ціна за ніч за двомісний номер, не ціна бронювання","it":"Prezzo indicativo a notte per camera doppia, non un prezzo di prenotazione","de":"Richtpreis pro Nacht im Doppelzimmer, kein Buchungspreis","pl":"Cena orientacyjna za noc w pokoju dwuosobowym, nie cena rezerwacji","zh":"双人间每晚参考价，非预订价","ja":"ツイン1泊の目安料金（予約料金ではありません）"}'::jsonb
 where category_code = 'hotel' and is_active and price_from is null;
