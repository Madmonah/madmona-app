-- 035: فوتشر الكافيه/المطعم والدفع بيه من التطبيق.
-- المكان بيحدد فوتشراته (مثلًا: ادفع 500 وخد رصيد 550). الزبون يطلب الفوتشر من التطبيق وياخد كود،
-- يدفع تمنه للمكان، والمكان يفعّله من لوحته. بعدها أي طلب من المكان ده بيتحاسب من رصيد الفوتشر جوه التطبيق،
-- واللي يزيد عن الرصيد بيتدفع كاش. لو الطلب اترفض أو اتلغى أو رجع، الرصيد بيرجع للفوتشر.
-- مفيش بوابة دفع: فلوس الفوتشر بتروح للمكان مباشرة، ومضمونة بتسجل الرصيد والحركة بس.

create table if not exists sharm.voucher_plans (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references sharm.providers(id) on delete cascade,
  title text not null,
  price numeric(12,2) not null check (price > 0),     -- اللي الزبون بيدفعه
  value numeric(12,2) not null check (value > 0),     -- الرصيد اللي بياخده
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists sharm.vouchers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  provider_id uuid not null references sharm.providers(id) on delete cascade,
  plan_id uuid references sharm.voucher_plans(id) on delete set null,
  title text not null,
  customer_name text not null,
  customer_phone text not null,
  price numeric(12,2) not null,
  value numeric(12,2) not null,
  balance numeric(12,2) not null default 0,
  status text not null default 'pending' check (status in ('pending', 'active', 'used', 'cancelled')),
  created_at timestamptz not null default now(),
  activated_at timestamptz
);
create index if not exists vouchers_provider on sharm.vouchers (provider_id, created_at desc);
create table if not exists sharm.voucher_moves (
  id bigserial primary key,
  voucher_id uuid not null references sharm.vouchers(id) on delete cascade,
  order_id uuid references sharm.orders(id) on delete set null,
  amount numeric(12,2) not null,          -- سالب = اتخصم لطلب، موجب = تفعيل أو رجوع
  created_at timestamptz not null default now()
);
alter table sharm.voucher_plans enable row level security;
alter table sharm.vouchers enable row level security;
alter table sharm.voucher_moves enable row level security;

alter table sharm.orders
  add column if not exists voucher_id uuid references sharm.vouchers(id) on delete set null,
  add column if not exists paid_voucher numeric(12,2) not null default 0,
  add column if not exists voucher_refunded boolean not null default false;

create or replace function sharm.voucher_view(v sharm.vouchers) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object('code', v.code, 'title', v.title, 'status', v.status, 'price', v.price, 'value', v.value, 'balance', v.balance,
    'created_at', v.created_at, 'store_id', v.provider_id,
    'store', (select name from providers where id = v.provider_id), 'store_phone', (select phone from providers where id = v.provider_id));
$$;

-- ───── الزبون ─────
create or replace function public.sharm_voucher_plans(p_provider uuid) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', pl.id, 'title', pl.title, 'price', pl.price, 'value', pl.value) order by pl.price), '[]'::jsonb)
    from voucher_plans pl join providers p on p.id = pl.provider_id and p.status = 'active'
   where pl.provider_id = p_provider and pl.is_active;
$$;

create or replace function public.sharm_voucher_buy(p_plan uuid, p_name text, p_phone text) returns jsonb
language plpgsql security definer set search_path = sharm as $$
declare pl voucher_plans; ph text; v vouchers; cd text;
begin
  select pl2.* into pl from voucher_plans pl2 join providers p on p.id = pl2.provider_id and p.status = 'active' where pl2.id = p_plan and pl2.is_active;
  if not found then raise exception 'voucher_not_found'; end if;
  if btrim(coalesce(p_name, '')) = '' then raise exception 'name_required'; end if;
  ph := norm_phone(p_phone);
  if (select count(*) from vouchers where customer_phone = ph and status = 'pending' and created_at > now() - interval '1 day') >= 3 then raise exception 'too_many_orders'; end if;
  loop
    cd := upper(substr(md5(random()::text || clock_timestamp()::text || ph), 1, 8));
    exit when not exists (select 1 from vouchers where code = cd);
  end loop;
  insert into vouchers (code, provider_id, plan_id, title, customer_name, customer_phone, price, value)
  values (cd, pl.provider_id, pl.id, pl.title, btrim(p_name), ph, pl.price, pl.value) returning * into v;
  return voucher_view(v);
end $$;

-- الكود هو مفتاح الفوتشر: اللي معاه الكود يشوف رصيده ويدفع بيه
create or replace function public.sharm_my_vouchers(p_codes text[]) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select coalesce(jsonb_agg(voucher_view(v) order by v.created_at desc), '[]'::jsonb)
    from vouchers v where v.code = any (select upper(btrim(c)) from unnest(coalesce(p_codes[1:30], '{}'::text[])) c);
$$;

-- ───── صاحب المكان ─────
create or replace function public.sharm_voucher_plan_save(p_provider uuid, p_id uuid, p_data jsonb) returns uuid
language plpgsql security definer set search_path = sharm as $$
declare pid uuid; pr numeric := round(nullif(p_data ->> 'price', '')::numeric, 2); vl numeric := round(nullif(p_data ->> 'value', '')::numeric, 2);
        tt text := left(btrim(coalesce(p_data ->> 'title', '')), 60);
begin
  if not my_provider(p_provider) then raise exception 'not_your_store' using errcode = '42501'; end if;
  if not exists (select 1 from providers where id = p_provider and kind in ('restaurant', 'cafe')) then raise exception 'not_a_menu_place'; end if;
  if pr is null or pr <= 0 then raise exception 'price_required'; end if;
  vl := coalesce(vl, pr);
  if vl < pr then raise exception 'value_below_price'; end if;
  if tt = '' then tt := 'فوتشر ' || pr::text; end if;
  if p_id is null then
    if (select count(*) from voucher_plans where provider_id = p_provider) >= 20 then raise exception 'too_many'; end if;
    insert into voucher_plans (provider_id, title, price, value, is_active) values (p_provider, tt, pr, vl, coalesce((p_data ->> 'active')::boolean, true)) returning id into pid;
  else
    update voucher_plans set title = tt, price = pr, value = vl, is_active = coalesce((p_data ->> 'active')::boolean, true) where id = p_id and provider_id = p_provider returning id into pid;
    if pid is null then raise exception 'voucher_not_found'; end if;
  end if;
  return pid;
end $$;

create or replace function public.sharm_store_vouchers(p_provider uuid) returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_store' using errcode = '42501'; end if;
  return jsonb_build_object(
    'plans', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'title', title, 'price', price, 'value', value, 'active', is_active) order by price), '[]'::jsonb) from voucher_plans where provider_id = p_provider),
    'vouchers', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select jsonb_build_object('code', v.code, 'title', v.title, 'status', v.status, 'price', v.price, 'value', v.value, 'balance', v.balance,
               'name', v.customer_name, 'phone', v.customer_phone, 'created_at', v.created_at) as x
        from vouchers v where v.provider_id = p_provider order by (v.status = 'pending') desc, v.created_at desc limit 150) s),
    'sold', (select coalesce(sum(price), 0) from vouchers where provider_id = p_provider and status in ('active', 'used')),
    'open_balance', (select coalesce(sum(balance), 0) from vouchers where provider_id = p_provider and status = 'active'));
end $$;

-- المكان استلم تمن الفوتشر: يفعّله. أو يلغي طلب فوتشر ما اتدفعش.
create or replace function public.sharm_voucher_set(p_provider uuid, p_code text, p_action text) returns jsonb
language plpgsql security definer set search_path = sharm as $$
declare v vouchers;
begin
  if not my_provider(p_provider) then raise exception 'not_your_store' using errcode = '42501'; end if;
  if p_action = 'activate' then
    update vouchers set status = 'active', balance = value, activated_at = now() where code = upper(btrim(p_code)) and provider_id = p_provider and status = 'pending' returning * into v;
    if not found then raise exception 'voucher_not_found'; end if;
    insert into voucher_moves (voucher_id, amount) values (v.id, v.value);
  elsif p_action = 'cancel' then
    update vouchers set status = 'cancelled' where code = upper(btrim(p_code)) and provider_id = p_provider and status = 'pending' returning * into v;
    if not found then raise exception 'voucher_not_found'; end if;
  else
    raise exception 'bad_action';
  end if;
  return voucher_view(v);
end $$;

grant execute on function public.sharm_voucher_plans(uuid), public.sharm_voucher_buy(uuid, text, text), public.sharm_my_vouchers(text[]),
  public.sharm_voucher_plan_save(uuid, uuid, jsonb), public.sharm_store_vouchers(uuid), public.sharm_voucher_set(uuid, text, text) to anon, authenticated;

-- ───── الطلب: الدفع من الفوتشر ─────
drop function if exists public.sharm_place_order(uuid, jsonb, text, text, text, text, text, text, numeric, float8, float8);
create or replace function public.sharm_place_order(
  p_provider uuid, p_items jsonb, p_name text, p_phone text, p_hotel text, p_room text, p_notes text, p_lang text,
  p_delivery_offer numeric default null, p_lat float8 default null, p_lng float8 default null, p_voucher text default null
) returns jsonb
language plpgsql security definer set search_path = sharm as $$
declare prov providers; uid uuid; oid uuid; total numeric; fee numeric; ph text; svc text; cd text; n int; dlv jsonb; v vouchers; pay numeric := 0;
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
    select m.id as product_id, null::uuid as menu_item_id, least(greatest((x.qty)::int, 1), 50) as qty, pp.price,
           jsonb_strip_nulls(jsonb_build_object('name', m.name, 'brand', m.brand, 'size', m.size)) as title
    from jsonb_to_recordset(coalesce(p_items, '[]'::jsonb)) as x(id uuid, qty numeric)
    join provider_products pp on pp.provider_id = p_provider and pp.product_id = x.id and pp.is_available
    join master_products m on m.id = pp.product_id and m.is_active
    union all
    select null::uuid, mi.id, least(greatest((x.qty)::int, 1), 50), mi.price, jsonb_build_object('name', mi.name)
    from jsonb_to_recordset(coalesce(p_items, '[]'::jsonb)) as x(id uuid, qty numeric)
    join menu_items mi on mi.id = x.id and mi.provider_id = p_provider and mi.is_available;
  select count(*), coalesce(sum(qty * price), 0) into n, total from _items;
  if n = 0 then raise exception 'empty_order'; end if;

  if prov.delivery_mode = 'store' then
    fee := prov.delivery_fee;
  else
    fee := round(coalesce(p_delivery_offer, 0), 2);
    if fee <= 0 then raise exception 'delivery_offer_required'; end if;
  end if;

  -- الفوتشر بيغطي الأصناف، وتوصيل المكان لو هو اللي بيوصّل. أجرة سواق مضمونة بتتدفع له كاش.
  if nullif(btrim(coalesce(p_voucher, '')), '') is not null then
    select * into v from vouchers where code = upper(btrim(p_voucher)) and provider_id = p_provider and status = 'active' and balance > 0 for update;
    if not found then raise exception 'voucher_not_valid'; end if;
    pay := least(v.balance, total + case when prov.delivery_mode = 'store' then fee else 0 end);
  end if;

  uid := guest_user(p_name, ph, p_lang, p_hotel, p_room);
  dlv := jsonb_strip_nulls(jsonb_build_object('hotel', nullif(btrim(coalesce(p_hotel, '')), ''), 'room', nullif(btrim(coalesce(p_room, '')), ''), 'lat', p_lat, 'lng', p_lng));
  insert into orders (service_code, city_id, customer_id, provider_id, status, delivery, items_total, delivery_fee, commission,
                      customer_name, customer_phone, notes, delivery_mode, voucher_id, paid_voucher)
  values (svc, prov.city_id, uid, p_provider, 'new', dlv, total, fee, service_commission(svc, total),
          btrim(p_name), ph, nullif(btrim(coalesce(p_notes, '')), ''), prov.delivery_mode, case when pay > 0 then v.id end, pay)
  returning id into oid;
  cd := upper(substr(replace(oid::text, '-', ''), 1, 6));
  update orders set code = cd where id = oid;
  insert into order_items (order_id, product_id, menu_item_id, title, qty, unit_price) select oid, product_id, menu_item_id, title, qty, price from _items;
  if pay > 0 then
    update vouchers set balance = balance - pay, status = case when balance - pay <= 0 then 'used' else 'active' end where id = v.id;
    insert into voucher_moves (voucher_id, order_id, amount) values (v.id, oid, -pay);
  end if;
  return jsonb_build_object('id', oid, 'code', cd, 'items_total', total, 'delivery_fee', fee, 'total', total + fee, 'delivery_mode', prov.delivery_mode,
                            'paid_voucher', pay, 'cash_due', total + fee - pay);
end $$;
grant execute on function public.sharm_place_order(uuid, jsonb, text, text, text, text, text, text, numeric, float8, float8, text) to anon, authenticated;

-- الطلب اترفض أو اتلغى أو رجع: الرصيد يرجع للفوتشر مرة واحدة
create or replace function sharm.tg_voucher_refund() returns trigger
language plpgsql security definer set search_path = sharm as $$
begin
  if new.paid_voucher > 0 and not new.voucher_refunded and new.voucher_id is not null
     and new.status in ('rejected', 'cancelled', 'returned') and old.status is distinct from new.status then
    update vouchers set balance = balance + new.paid_voucher, status = 'active' where id = new.voucher_id and status in ('active', 'used');
    insert into voucher_moves (voucher_id, order_id, amount) values (new.voucher_id, new.id, new.paid_voucher);
    new.voucher_refunded := true;
  end if;
  return new;
end $$;
drop trigger if exists voucher_refund on sharm.orders;
create trigger voucher_refund before update of status on sharm.orders for each row execute function sharm.tg_voucher_refund();

-- الزبون بيشوف المدفوع من الفوتشر والباقي كاش
create or replace function public.sharm_order(p_id uuid) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object('id', o.id, 'code', o.code, 'service', o.service_code, 'status', o.status, 'items_total', o.items_total, 'delivery_fee', o.delivery_fee,
    'total', o.items_total + o.delivery_fee, 'delivery_mode', o.delivery_mode, 'created_at', o.created_at,
    'paid_voucher', case when o.voucher_refunded then 0 else o.paid_voucher end,
    'cash_due', o.items_total + o.delivery_fee - case when o.voucher_refunded then 0 else o.paid_voucher end,
    'delivery', o.delivery, 'notes', o.notes,
    'store', pr.name, 'store_phone', pr.phone,
    'store_at', case when pr.lat is not null then jsonb_build_object('lat', pr.lat, 'lng', pr.lng) end,
    'ride', case when o.ride_id is not null then ride_view(o.ride_id) end,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('title', i.title, 'qty', i.qty, 'unit_price', i.unit_price)), '[]'::jsonb) from order_items i where i.order_id = o.id))
  from orders o join providers pr on pr.id = o.provider_id where o.id = p_id;
$$;

-- لوحة المكان: المدفوع بالفوتشر ظاهر، واللي هيتحصّل كاش بعد خصمه
create or replace function public.sharm_store_orders(p_provider uuid) returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_store' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(x order by (x ->> 'created_at') desc), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', o.id, 'code', o.code, 'status', o.status, 'created_at', o.created_at,
      'customer_name', o.customer_name, 'customer_phone', o.customer_phone, 'delivery', o.delivery, 'notes', o.notes,
      'items_total', o.items_total, 'delivery_fee', o.delivery_fee, 'commission', o.commission, 'delivery_mode', o.delivery_mode,
      'paid_voucher', case when o.voucher_refunded then 0 else o.paid_voucher end,
      'ride', (select jsonb_build_object('status', r.status, 'driver', (select d.name from providers d where d.id = r.driver_id),
                                         'driver_phone', (select d.phone from providers d where d.id = r.driver_id),
                                         'no_driver', (r.status = 'searching' and r.searching_since < now() - make_interval(mins => search_minutes())))
                 from rides r where r.id = o.ride_id),
      'items', (select coalesce(jsonb_agg(jsonb_build_object('title', i.title, 'qty', i.qty, 'unit_price', i.unit_price)), '[]'::jsonb) from order_items i where i.order_id = o.id)
    ) as x
    from orders o where o.provider_id = p_provider order by o.created_at desc limit 60) s);
end $$;

-- توصيل مضمونة: السواق بيدفع للمكان الباقي بعد الفوتشر بس، وده اللي بيحصّله من الزبون
create or replace function public.sharm_store_set_order_status(p_order uuid, p_status text) returns void
language plpgsql security definer set search_path = sharm as $$
declare o orders; prov providers; rid uuid; pick jsonb; drop_ jsonb;
begin
  select * into o from orders where id = p_order;
  if not found or not my_provider(o.provider_id) then raise exception 'not_your_store' using errcode = '42501'; end if;
  if p_status not in ('accepted','rejected','on_the_way','delivered','cancelled','returned') then raise exception 'bad_status'; end if;
  if o.status in ('delivered','rejected','cancelled','returned') then raise exception 'order_closed'; end if;
  if o.delivery_mode = 'madmona' then
    if p_status in ('on_the_way','delivered') then raise exception 'driver_updates_this'; end if;
    if p_status = 'returned' and o.status <> 'returning' then raise exception 'bad_status'; end if;
    if p_status = 'cancelled' and o.status in ('on_the_way','returning') then raise exception 'order_with_driver'; end if;
  elsif p_status = 'returned' and o.status <> 'on_the_way' then
    raise exception 'bad_status';
  end if;
  update orders set status = p_status where id = p_order;

  if p_status = 'accepted' and o.delivery_mode = 'madmona' and o.ride_id is null then
    select * into prov from providers where id = o.provider_id;
    pick := jsonb_strip_nulls(jsonb_build_object('name', prov.name, 'lat', prov.lat, 'lng', prov.lng, 'phone', prov.phone));
    drop_ := coalesce(o.delivery, '{}'::jsonb);
    insert into rides (service_code, city_id, customer_id, pickup, dropoff, reference_fare, offered_fare, currency, status,
                       order_id, order_amount, customer_name, customer_phone, code)
    values ('delivery', o.city_id, o.customer_id, pick, drop_, ref_fare(pick, drop_), o.delivery_fee, o.currency, 'searching',
            o.id, greatest(o.items_total - o.paid_voucher, 0), o.customer_name, o.customer_phone, o.code)
    returning id into rid;
    update orders set ride_id = rid where id = o.id;
  end if;
  if p_status in ('rejected','cancelled') and o.ride_id is not null then
    update rides set status = 'cancelled' where id = o.ride_id and status in ('searching','accepted');
  end if;
  if p_status = 'returned' and o.ride_id is not null then
    update rides set status = 'returned' where id = o.ride_id and status = 'returning';
  end if;
  if p_status = 'delivered' and o.commission > 0 then
    insert into commission_ledger (provider_id, order_id, amount) values (o.provider_id, o.id, o.commission);
  end if;
end $$;

-- الأدمن بيشوف طلبات الفوتشرات وتفعيلها في سجل الحركة
drop trigger if exists admin_event on sharm.vouchers;
create trigger admin_event after insert or update of status on sharm.vouchers for each row execute function sharm.tg_admin_event('voucher');
