-- التوصيل والمشاوير:
--  (1) كل محل يختار: توصيله هو بسعر يحدده، أو توصيل مضمونة عن طريق السواقين المسجلين.
--  (2) توصيل مضمونة = مشوار: الزبون يعرض سعر التوصيل، السواق يقبل أو يعرض سعره، وشايف قيمة الأوردر اللي هيدفعها للمحل.
--  (3) توصيلة لأي مكان على الخريطة (تبدأ من shop_trip_fee_usd دولار للاتجاه الواحد) لأي حد.

insert into sharm.services (code, name, sort, payment, is_active)
values ('delivery', '{"ar":"توصيل طلب","en":"Order delivery"}', 90, 'cash', false) on conflict (code) do nothing;
update sharm.services set config = config || '{"href":"/map"}'::jsonb where code in ('ride', 'shop_trip');

alter table sharm.providers
  add column if not exists delivery_mode text not null default 'store' check (delivery_mode in ('store','madmona')),
  add column if not exists delivery_fee numeric(12,2) not null default 0;
alter table sharm.orders
  add column if not exists delivery_mode text not null default 'store',
  add column if not exists ride_id uuid references sharm.rides(id);
alter table sharm.rides
  add column if not exists order_id uuid references sharm.orders(id),
  add column if not exists order_amount numeric(12,2),
  add column if not exists place_id uuid references sharm.places(id),
  add column if not exists customer_name text,
  add column if not exists customer_phone text,
  add column if not exists code text;
create index if not exists rides_open on sharm.rides (status, created_at desc);
create index if not exists rides_driver on sharm.rides (driver_id, status);

-- ───── أدوات مشتركة ─────
create or replace function sharm.norm_phone(p text) returns text
language plpgsql immutable as $$
declare ph text := regexp_replace(coalesce(p, ''), '[^0-9+]', '', 'g');
begin
  if length(regexp_replace(ph, '[^0-9]', '', 'g')) not between 8 and 15 then raise exception 'phone_invalid'; end if;
  return ph;
end $$;

create or replace function sharm.guest_user(p_name text, p_phone text, p_lang text, p_hotel text default null, p_room text default null) returns uuid
language plpgsql security definer set search_path = sharm as $$
declare uid uuid;
begin
  if btrim(coalesce(p_name, '')) = '' then raise exception 'name_required'; end if;
  insert into users (phone, name, language_code, hotel, room)
  values (p_phone, btrim(p_name), (select code from languages where code = p_lang), nullif(btrim(coalesce(p_hotel, '')), ''), nullif(btrim(coalesce(p_room, '')), ''))
  on conflict (phone) do update set name = excluded.name,
     hotel = coalesce(excluded.hotel, users.hotel), room = coalesce(excluded.room, users.room),
     language_code = coalesce(excluded.language_code, users.language_code)
  returning id into uid;
  return uid;
end $$;

-- السعر الاسترشادي = فتح العداد + سعر الكيلو × المسافة (خط مستقيم بين النقطتين، يعني تقريبي)
create or replace function sharm.ref_fare(a jsonb, b jsonb) returns numeric
language sql stable set search_path = sharm as $$
  select case when a ? 'lat' and a ? 'lng' and b ? 'lat' and b ? 'lng' then
    round((select (value #>> '{}')::numeric from settings where key = 'taxi_flag_egp')
        + (select (value #>> '{}')::numeric from settings where key = 'taxi_per_km_egp')
        * (6371 * 2 * asin(sqrt(
            power(sin(radians(((b ->> 'lat')::float8 - (a ->> 'lat')::float8) / 2)), 2)
          + cos(radians((a ->> 'lat')::float8)) * cos(radians((b ->> 'lat')::float8))
          * power(sin(radians(((b ->> 'lng')::float8 - (a ->> 'lng')::float8) / 2)), 2))))::numeric)
  end;
$$;

create or replace function sharm.service_commission(p_service text, p_amount numeric) returns numeric
language sql stable set search_path = sharm as $$
  select coalesce((select round(coalesce(p_amount * r.percent / 100, r.fixed_amount, 0), 2)
                     from commission_rules r where r.service_code = p_service and r.active_from <= now()
                    order by r.active_from desc limit 1), 0);
$$;

create or replace function sharm.my_driver(p uuid) returns boolean
language sql stable security definer set search_path = sharm as $$
  select exists (select 1 from providers where id = p and kind = 'driver'
                   and (is_admin() or (owner_email is not null and lower(owner_email) = lower(coalesce(auth.jwt() ->> 'email', '')))));
$$;

-- ───── المحل: طريقة التوصيل ─────
create or replace function public.sharm_store_set_delivery(p_provider uuid, p_mode text, p_fee numeric) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_store' using errcode = '42501'; end if;
  if p_mode not in ('store','madmona') then raise exception 'bad_mode'; end if;
  update providers set delivery_mode = p_mode, delivery_fee = greatest(coalesce(p_fee, 0), 0) where id = p_provider;
end $$;

create or replace function public.sharm_store_me() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'email', auth.jwt() ->> 'email',
    'stores', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'kind', p.kind, 'name', p.name, 'status', p.status, 'is_available', p.is_available,
        'delivery_mode', p.delivery_mode, 'delivery_fee', p.delivery_fee,
        'products', (select count(*) from provider_products pp where pp.provider_id = p.id),
        'new_orders', (select count(*) from orders o where o.provider_id = p.id and o.status = 'new')
      ) order by p.created_at)
      from providers p
      where p.kind in ('supermarket','pharmacy') and auth.jwt() ->> 'email' is not null
        and (is_admin() or lower(p.owner_email) = lower(auth.jwt() ->> 'email'))), '[]'::jsonb));
$$;

create or replace function public.sharm_store_orders(p_provider uuid) returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_store' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(x order by (x ->> 'created_at') desc), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', o.id, 'code', o.code, 'status', o.status, 'created_at', o.created_at,
      'customer_name', o.customer_name, 'customer_phone', o.customer_phone, 'delivery', o.delivery, 'notes', o.notes,
      'items_total', o.items_total, 'delivery_fee', o.delivery_fee, 'commission', o.commission, 'delivery_mode', o.delivery_mode,
      'ride', (select jsonb_build_object('status', r.status, 'driver', (select d.name from providers d where d.id = r.driver_id),
                                         'driver_phone', (select d.phone from providers d where d.id = r.driver_id))
                 from rides r where r.id = o.ride_id),
      'items', (select coalesce(jsonb_agg(jsonb_build_object('title', i.title, 'qty', i.qty, 'unit_price', i.unit_price)), '[]'::jsonb) from order_items i where i.order_id = o.id)
    ) as x
    from orders o where o.provider_id = p_provider order by o.created_at desc limit 60) s);
end $$;

create or replace function public.sharm_store_set_order_status(p_order uuid, p_status text) returns void
language plpgsql security definer set search_path = sharm as $$
declare o orders; prov providers; rid uuid; pick jsonb; drop_ jsonb;
begin
  select * into o from orders where id = p_order;
  if not found or not my_provider(o.provider_id) then raise exception 'not_your_store' using errcode = '42501'; end if;
  if p_status not in ('accepted','rejected','on_the_way','delivered','cancelled') then raise exception 'bad_status'; end if;
  if o.status in ('delivered','rejected','cancelled') then raise exception 'order_closed'; end if;
  -- في توصيل مضمونة، السواق هو اللي بيحرّك الطلب بعد قبول المحل
  if o.delivery_mode = 'madmona' and p_status in ('on_the_way','delivered') then raise exception 'driver_updates_this'; end if;
  update orders set status = p_status where id = p_order;

  if p_status = 'accepted' and o.delivery_mode = 'madmona' and o.ride_id is null then
    select * into prov from providers where id = o.provider_id;
    pick := jsonb_strip_nulls(jsonb_build_object('name', prov.name, 'lat', prov.lat, 'lng', prov.lng, 'phone', prov.phone));
    drop_ := coalesce(o.delivery, '{}'::jsonb);
    insert into rides (service_code, city_id, customer_id, pickup, dropoff, reference_fare, offered_fare, currency, status,
                       order_id, order_amount, customer_name, customer_phone, code)
    values ('delivery', o.city_id, o.customer_id, pick, drop_, ref_fare(pick, drop_), o.delivery_fee, o.currency, 'searching',
            o.id, o.items_total, o.customer_name, o.customer_phone, o.code)
    returning id into rid;
    update orders set ride_id = rid where id = o.id;
  end if;
  if p_status in ('rejected','cancelled') and o.ride_id is not null then
    update rides set status = 'cancelled' where id = o.ride_id and status in ('searching','accepted');
  end if;
  if p_status = 'delivered' and o.commission > 0 then
    insert into commission_ledger (provider_id, order_id, amount) values (o.provider_id, o.id, o.commission);
  end if;
end $$;

-- ───── الزبون: المحلات والطلب ─────
create or replace function public.sharm_stores(p_kind text) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.name, 'is_available', p.is_available, 'lat', p.lat, 'lng', p.lng,
      'delivery_mode', p.delivery_mode, 'delivery_fee', p.delivery_fee,
      'products', (select count(*) from provider_products pp where pp.provider_id = p.id and pp.is_available)
    ) order by p.is_available desc, p.created_at), '[]'::jsonb)
  from providers p
  where p.kind = p_kind and p.status = 'active'
    and exists (select 1 from provider_products pp where pp.provider_id = p.id and pp.is_available);
$$;

drop function if exists public.sharm_place_order(uuid, jsonb, text, text, text, text, text, text);
create or replace function public.sharm_place_order(
  p_provider uuid, p_items jsonb, p_name text, p_phone text, p_hotel text, p_room text, p_notes text, p_lang text,
  p_delivery_offer numeric default null, p_lat float8 default null, p_lng float8 default null
) returns jsonb
language plpgsql security definer set search_path = sharm as $$
declare prov providers; uid uuid; oid uuid; total numeric; fee numeric; ph text; svc text; cd text; n int; dlv jsonb;
begin
  select * into prov from providers where id = p_provider and status = 'active';
  if not found then raise exception 'store_not_found'; end if;
  if not prov.is_available then raise exception 'store_closed'; end if;
  svc := provider_service(prov.kind);
  if svc is null then raise exception 'store_not_found'; end if;
  ph := norm_phone(p_phone);
  if (select count(*) from orders where customer_phone = ph and created_at > now() - interval '1 hour') >= 5 then raise exception 'too_many_orders'; end if;

  drop table if exists _items;
  create temp table _items on commit drop as
    select m.id as product_id, least(greatest((x.qty)::int, 1), 50) as qty, pp.price,
           jsonb_strip_nulls(jsonb_build_object('name', m.name, 'brand', m.brand, 'size', m.size)) as title
    from jsonb_to_recordset(coalesce(p_items, '[]'::jsonb)) as x(id uuid, qty numeric)
    join provider_products pp on pp.provider_id = p_provider and pp.product_id = x.id and pp.is_available
    join master_products m on m.id = pp.product_id and m.is_active;
  select count(*), coalesce(sum(qty * price), 0) into n, total from _items;
  if n = 0 then raise exception 'empty_order'; end if;

  if prov.delivery_mode = 'store' then
    fee := prov.delivery_fee;
  else
    fee := round(coalesce(p_delivery_offer, 0), 2);
    if fee <= 0 then raise exception 'delivery_offer_required'; end if;
  end if;

  uid := guest_user(p_name, ph, p_lang, p_hotel, p_room);
  dlv := jsonb_strip_nulls(jsonb_build_object('hotel', nullif(btrim(coalesce(p_hotel, '')), ''), 'room', nullif(btrim(coalesce(p_room, '')), ''), 'lat', p_lat, 'lng', p_lng));
  insert into orders (service_code, city_id, customer_id, provider_id, status, delivery, items_total, delivery_fee, commission,
                      customer_name, customer_phone, notes, delivery_mode)
  values (svc, prov.city_id, uid, p_provider, 'new', dlv, total, fee, service_commission(svc, total),
          btrim(p_name), ph, nullif(btrim(coalesce(p_notes, '')), ''), prov.delivery_mode)
  returning id into oid;
  cd := upper(substr(replace(oid::text, '-', ''), 1, 6));
  update orders set code = cd where id = oid;
  insert into order_items (order_id, product_id, title, qty, unit_price) select oid, product_id, title, qty, price from _items;
  return jsonb_build_object('id', oid, 'code', cd, 'items_total', total, 'delivery_fee', fee, 'total', total + fee, 'delivery_mode', prov.delivery_mode);
end $$;

-- ───── المشوار: شكله للزبون ─────
create or replace function sharm.ride_view(p_id uuid) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'id', r.id, 'code', r.code, 'service', r.service_code, 'status', r.status, 'offered_fare', r.offered_fare,
    'final_fare', r.final_fare, 'currency', r.currency, 'reference_fare', r.reference_fare, 'pickup', r.pickup, 'dropoff', r.dropoff,
    'driver', (select jsonb_build_object('name', d.name, 'phone', d.phone,
                      'car', (select jsonb_strip_nulls(jsonb_build_object('make', v.make, 'model', v.model, 'color', v.color, 'plate', v.plate)) from vehicles v where v.provider_id = d.id limit 1))
                 from providers d where d.id = r.driver_id),
    'offers', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'fare', f.fare, 'eta_min', f.eta_min,
                        'driver', (select d.name from providers d where d.id = f.driver_id)) order by f.fare), '[]'::jsonb)
                 from ride_offers f where f.ride_id = r.id and f.status = 'open'))
  from rides r where r.id = p_id;
$$;

create or replace function public.sharm_ride(p_id uuid) returns jsonb
language sql stable security definer set search_path = sharm as $$ select ride_view(p_id) $$;

create or replace function public.sharm_order(p_id uuid) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object('id', o.id, 'code', o.code, 'status', o.status, 'items_total', o.items_total, 'delivery_fee', o.delivery_fee,
    'total', o.items_total + o.delivery_fee, 'delivery_mode', o.delivery_mode, 'created_at', o.created_at,
    'store', (select name from providers where id = o.provider_id),
    'ride', case when o.ride_id is not null then ride_view(o.ride_id) end,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('title', i.title, 'qty', i.qty, 'unit_price', i.unit_price)), '[]'::jsonb) from order_items i where i.order_id = o.id))
  from orders o where o.id = p_id;
$$;

-- الزبون يطلب مشوار أو توصيلة لمكان
create or replace function public.sharm_request_ride(
  p_service text, p_name text, p_phone text, p_pickup jsonb, p_dropoff jsonb, p_offer numeric, p_currency text, p_place uuid, p_lang text
) returns jsonb
language plpgsql security definer set search_path = sharm as $$
declare uid uuid; rid uuid; ph text; cd text; minusd numeric; cur text := upper(coalesce(p_currency, 'EGP')); pl places; drp jsonb := coalesce(p_dropoff, '{}'::jsonb);
begin
  if p_service not in ('ride','shop_trip') then raise exception 'bad_service'; end if;
  if cur not in ('EGP','USD') then raise exception 'bad_currency'; end if;
  ph := norm_phone(p_phone);
  if (select count(*) from rides where customer_phone = ph and created_at > now() - interval '1 hour') >= 5 then raise exception 'too_many_orders'; end if;
  if coalesce(p_offer, 0) <= 0 then raise exception 'offer_too_low'; end if;
  if p_service = 'shop_trip' and cur = 'USD' then
    select (value #>> '{}')::numeric into minusd from settings where key = 'shop_trip_fee_usd';
    if p_offer < coalesce(minusd, 0) then raise exception 'offer_too_low'; end if;
  end if;
  if p_place is not null then
    select * into pl from places where id = p_place;
    if found then drp := drp || jsonb_build_object('name', pl.name, 'lat', pl.lat, 'lng', pl.lng); end if;
  end if;
  if not (drp ? 'name') then raise exception 'destination_required'; end if;
  uid := guest_user(p_name, ph, p_lang);
  insert into rides (service_code, city_id, customer_id, pickup, dropoff, reference_fare, offered_fare, currency, status, place_id, customer_name, customer_phone)
  values (p_service, (select id from cities where slug = 'sharm-el-sheikh'), uid, coalesce(p_pickup, '{}'::jsonb), drp,
          ref_fare(coalesce(p_pickup, '{}'::jsonb), drp), round(p_offer, 2), cur, 'searching', p_place, btrim(p_name), ph)
  returning id into rid;
  cd := upper(substr(replace(rid::text, '-', ''), 1, 6));
  update rides set code = cd where id = rid;
  return jsonb_build_object('id', rid, 'code', cd);
end $$;

create or replace function sharm.assign_ride(p_ride uuid, p_driver uuid, p_fare numeric) returns void
language plpgsql security definer set search_path = sharm as $$
declare r rides;
begin
  update rides set driver_id = p_driver, status = 'accepted', final_fare = p_fare,
         commission = service_commission(service_code, p_fare)
   where id = p_ride and status = 'searching' and driver_id is null
  returning * into r;
  if not found then raise exception 'ride_taken'; end if;
  update ride_offers set status = case when driver_id = p_driver then 'accepted' else 'declined' end where ride_id = p_ride and status = 'open';
  if r.order_id is not null then update orders set delivery_fee = p_fare where id = r.order_id; end if;
end $$;

create or replace function public.sharm_ride_accept_offer(p_ride uuid, p_offer uuid) returns void
language plpgsql security definer set search_path = sharm as $$
declare f ride_offers;
begin
  select * into f from ride_offers where id = p_offer and ride_id = p_ride and status = 'open';
  if not found then raise exception 'offer_not_found'; end if;
  perform assign_ride(p_ride, f.driver_id, f.fare);
end $$;

create or replace function public.sharm_ride_cancel(p_ride uuid) returns void
language sql security definer set search_path = sharm as $$
  update rides set status = 'cancelled' where id = p_ride and status = 'searching' and order_id is null;
$$;

-- ───── السواق ─────
create or replace function public.sharm_driver_me() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'email', auth.jwt() ->> 'email',
    'drivers', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'phone', p.phone, 'status', p.status, 'is_available', p.is_available) order by p.created_at)
      from providers p
      where p.kind = 'driver' and auth.jwt() ->> 'email' is not null
        and (is_admin() or lower(p.owner_email) = lower(auth.jwt() ->> 'email'))), '[]'::jsonb));
$$;

create or replace function public.sharm_driver_set_available(p_driver uuid, p_on boolean) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not my_driver(p_driver) then raise exception 'not_your_account' using errcode = '42501'; end if;
  update providers set is_available = coalesce(p_on, false) where id = p_driver;
end $$;

create or replace function public.sharm_driver_board(p_driver uuid) returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not my_driver(p_driver) then raise exception 'not_your_account' using errcode = '42501'; end if;
  return jsonb_build_object(
    'open', (select coalesce(jsonb_agg(x order by (x ->> 'created_at') desc), '[]'::jsonb) from (
      select jsonb_build_object('id', r.id, 'code', r.code, 'service', r.service_code, 'pickup', r.pickup, 'dropoff', r.dropoff,
        'offered_fare', r.offered_fare, 'currency', r.currency, 'reference_fare', r.reference_fare, 'order_amount', r.order_amount,
        'created_at', r.created_at,
        'my_offer', (select f.fare from ride_offers f where f.ride_id = r.id and f.driver_id = p_driver and f.status = 'open' limit 1)) as x
      from rides r where r.status = 'searching' and r.driver_id is null and r.created_at > now() - interval '3 hours'
      order by r.created_at desc limit 40) s),
    'mine', (select coalesce(jsonb_agg(x order by (x ->> 'created_at') desc), '[]'::jsonb) from (
      select jsonb_build_object('id', r.id, 'code', r.code, 'service', r.service_code, 'status', r.status, 'pickup', r.pickup, 'dropoff', r.dropoff,
        'final_fare', r.final_fare, 'currency', r.currency, 'order_amount', r.order_amount, 'commission', r.commission,
        'customer_name', r.customer_name, 'customer_phone', r.customer_phone, 'created_at', r.created_at) as x
      from rides r where r.driver_id = p_driver and r.status in ('accepted','started')) s));
end $$;

create or replace function public.sharm_driver_accept(p_driver uuid, p_ride uuid) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not my_driver(p_driver) then raise exception 'not_your_account' using errcode = '42501'; end if;
  if not exists (select 1 from providers where id = p_driver and status = 'active') then raise exception 'driver_not_active'; end if;
  perform assign_ride(p_ride, p_driver, (select offered_fare from rides where id = p_ride));
end $$;

create or replace function public.sharm_driver_offer(p_driver uuid, p_ride uuid, p_fare numeric, p_eta int default null) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not my_driver(p_driver) then raise exception 'not_your_account' using errcode = '42501'; end if;
  if not exists (select 1 from providers where id = p_driver and status = 'active') then raise exception 'driver_not_active'; end if;
  if coalesce(p_fare, 0) <= 0 then raise exception 'offer_too_low'; end if;
  if not exists (select 1 from rides where id = p_ride and status = 'searching') then raise exception 'ride_taken'; end if;
  delete from ride_offers where ride_id = p_ride and driver_id = p_driver and status = 'open';
  insert into ride_offers (ride_id, driver_id, fare, eta_min) values (p_ride, p_driver, round(p_fare, 2), p_eta);
end $$;

create or replace function public.sharm_driver_set_status(p_driver uuid, p_ride uuid, p_status text) returns void
language plpgsql security definer set search_path = sharm as $$
declare r rides; o orders;
begin
  if not my_driver(p_driver) then raise exception 'not_your_account' using errcode = '42501'; end if;
  select * into r from rides where id = p_ride and driver_id = p_driver and status in ('accepted','started');
  if not found then raise exception 'ride_not_found'; end if;
  if p_status not in ('started','done','cancelled') then raise exception 'bad_status'; end if;
  if p_status = 'cancelled' then
    -- السواق اعتذر: المشوار يرجع يدوّر على سواق تاني
    update rides set status = 'searching', driver_id = null, final_fare = null, commission = 0 where id = p_ride;
    return;
  end if;
  update rides set status = p_status where id = p_ride;
  if r.order_id is not null then
    select * into o from orders where id = r.order_id;
    if p_status = 'started' then update orders set status = 'on_the_way' where id = o.id and status = 'accepted'; end if;
    if p_status = 'done' then
      update orders set status = 'delivered' where id = o.id and status in ('accepted','on_the_way');
      if o.commission > 0 then insert into commission_ledger (provider_id, order_id, amount) values (o.provider_id, o.id, o.commission); end if;
    end if;
  end if;
  if p_status = 'done' and r.commission > 0 then
    insert into commission_ledger (provider_id, ride_id, amount) values (p_driver, r.id, r.commission);
  end if;
end $$;

-- الإعدادات اللي الواجهة محتاجاها للأسعار
create or replace function public.sharm_fares() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) from settings where key in ('shop_trip_fee_usd', 'taxi_flag_egp', 'taxi_per_km_egp');
$$;

grant execute on function
  public.sharm_store_set_delivery(uuid, text, numeric),
  public.sharm_place_order(uuid, jsonb, text, text, text, text, text, text, numeric, float8, float8),
  public.sharm_ride(uuid), public.sharm_request_ride(text, text, text, jsonb, jsonb, numeric, text, uuid, text),
  public.sharm_ride_accept_offer(uuid, uuid), public.sharm_ride_cancel(uuid), public.sharm_fares(),
  public.sharm_driver_me(), public.sharm_driver_set_available(uuid, boolean), public.sharm_driver_board(uuid),
  public.sharm_driver_accept(uuid, uuid), public.sharm_driver_offer(uuid, uuid, numeric, int), public.sharm_driver_set_status(uuid, uuid, text)
to anon, authenticated;
