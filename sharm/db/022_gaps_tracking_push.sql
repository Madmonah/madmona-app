-- سدّ ثغرات موديل التوصيل + بيانات وصور العربية + تتبّع السواق + الإشعارات:
--  (1) طلب من غير سواق: بعد مهلة (driver_search_minutes) الزبون والمحل بيتقال لهم، والزبون يزوّد العرض أو يلغي،
--      والمحل يقدر يوصّل بنفسه.
--  (2) الزبون يلغي طلبه قبل ما المحل يقبل، أو طول ما مفيش سواق اتحدد.
--  (3) الزبون ما استلمش: الأوردر يرجع لصاحبه (المحل) والمحل يرجّع للسواق اللي دفعه.
--  (4) السواق: ماركة وموديل ولون العربية مطلوبين في التسجيل، وصور العربية مطلوبة قبل أول طلب.
--  (5) موقع السواق لايف: ظاهر على الخريطة وهو متاح، وللزبون أثناء المشوار.
--  (6) إشعارات الموبايل (Web Push) للمحل والسواقين.
-- السواقين لسه شايفين كل الطلبات المفتوحة في المدينة (قرار محمد).

insert into sharm.settings (key, value) values ('driver_search_minutes', '10') on conflict (key) do nothing;

alter table sharm.orders add column if not exists notified_at timestamptz;
alter table sharm.rides
  add column if not exists notified_at timestamptz,
  add column if not exists searching_since timestamptz not null default now();
alter table sharm.providers add column if not exists located_at timestamptz;
alter table sharm.document_requirements add column if not exists at_signup boolean not null default false;

create or replace function sharm.search_minutes() returns int
language sql stable set search_path = sharm as $$
  select coalesce((select (value #>> '{}')::int from settings where key = 'driver_search_minutes'), 10);
$$;

-- ───── (4) بيانات وصور العربية ─────
update sharm.signup_fields set stage = 'signup', is_required = true
 where provider_kind = 'driver' and code in ('make', 'model', 'color');
update sharm.document_requirements set at_signup = true where provider_kind = 'driver' and code = 'vehicle_photo';
insert into sharm.document_requirements (provider_kind, code, name, is_required, blocks_activation, sort, at_signup)
select 'driver', v.code, v.name::jsonb, true, true, 8, true
from (values ('vehicle_photo_back', '{"ar":"صورة العربية من ورا","en":"Photo of the vehicle from the back"}'),
             ('vehicle_photo_inside', '{"ar":"صورة العربية من جوه","en":"Photo of the vehicle interior"}')) as v(code, name)
where not exists (select 1 from sharm.document_requirements r where r.provider_kind = 'driver' and r.code = v.code);

-- المستندات المطلوبة «دلوقتي» (قبل أول طلب)
create or replace function sharm.docs_missing_now(p uuid) returns int
language sql stable security definer set search_path = sharm as $$
  select count(*)::int from document_requirements r join providers pr on pr.kind = r.provider_kind
   where pr.id = p and r.is_required and r.at_signup
     and not exists (select 1 from provider_documents pd where pd.provider_id = p and pd.requirement_id = r.id and pd.status in ('submitted','approved'));
$$;

create or replace function sharm.docs_due(p uuid) returns boolean
language sql stable security definer set search_path = sharm as $$
  select docs_missing_now(p) > 0
      or (completed_jobs(p) >= coalesce((select (value #>> '{}')::int from settings where key = 'docs_after_orders'), 10) and docs_missing(p) > 0);
$$;

create or replace function public.sharm_signup_meta() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'code', k.code, 'name', k.name, 'blurb', k.blurb, 'icon', k.icon, 'dashboard', k.dashboard,
    'fields', (select coalesce(jsonb_agg(jsonb_build_object('code', f.code, 'label', f.label, 'hint', f.hint, 'type', f.type,
                 'options', f.options, 'required', f.is_required, 'stage', f.stage) order by (f.stage = 'later'), f.sort), '[]'::jsonb) from signup_fields f where f.provider_kind = k.code),
    'documents', (select coalesce(jsonb_agg(jsonb_build_object('code', d.code, 'name', d.name, 'hint', d.hint,
                 'required', d.is_required, 'blocking', d.blocks_activation, 'now', d.at_signup) order by d.at_signup desc, d.sort, d.code), '[]'::jsonb) from document_requirements d where d.provider_kind = k.code)
  ) order by k.sort), '[]'::jsonb)
  from provider_kinds k where k.is_active;
$$;

create or replace function public.sharm_my_applications() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'kind', p.kind, 'name', p.name, 'status', p.status, 'profile', p.profile,
    'dashboard', (select dashboard from provider_kinds where code = p.kind),
    'completed', completed_jobs(p.id), 'docs_due', docs_due(p.id), 'docs_now', docs_missing_now(p.id),
    'docs_after', coalesce((select (value #>> '{}')::int from settings where key = 'docs_after_orders'), 10),
    'documents', (select coalesce(jsonb_agg(jsonb_build_object('code', r.code, 'name', r.name, 'hint', r.hint,
        'required', r.is_required, 'blocking', r.blocks_activation, 'now', r.at_signup,
        'status', coalesce((select pd.status from provider_documents pd where pd.provider_id = p.id and pd.requirement_id = r.id), 'missing')
      ) order by r.at_signup desc, r.sort, r.code), '[]'::jsonb) from document_requirements r where r.provider_kind = p.kind)
  ) order by p.created_at), '[]'::jsonb)
  from providers p
  where auth.jwt() ->> 'email' is not null and lower(p.owner_email) = lower(auth.jwt() ->> 'email');
$$;

-- ───── (5) موقع السواق ─────
create or replace function public.sharm_driver_ping(p_driver uuid, p_lat float8, p_lng float8) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not my_driver(p_driver) then raise exception 'not_your_account' using errcode = '42501'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'bad_location'; end if;
  update providers set lat = p_lat, lng = p_lng, located_at = now() where id = p_driver;
end $$;

-- السواقين المتاحين اللي بعتوا موقعهم في آخر 5 دقايق. من غير أسامي ولا أرقام.
create or replace function public.sharm_drivers_live() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select coalesce(jsonb_agg(jsonb_build_object('lat', round(d.lat::numeric, 4), 'lng', round(d.lng::numeric, 4),
           'class', (select v.class from vehicles v where v.provider_id = d.id limit 1))), '[]'::jsonb)
    from providers d
   where d.kind = 'driver' and d.status = 'active' and d.is_available
     and d.located_at > now() - interval '5 minutes' and d.lat is not null and not docs_due(d.id);
$$;

create or replace function sharm.ride_view(p_id uuid) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'id', r.id, 'code', r.code, 'service', r.service_code, 'status', r.status, 'offered_fare', r.offered_fare,
    'final_fare', r.final_fare, 'currency', r.currency, 'reference_fare', r.reference_fare, 'pickup', r.pickup, 'dropoff', r.dropoff,
    'no_driver', (r.status = 'searching' and r.searching_since < now() - make_interval(mins => search_minutes())),
    'driver', (select jsonb_strip_nulls(jsonb_build_object('name', d.name, 'phone', d.phone,
                      'lat', case when r.status in ('accepted','started','returning') and d.located_at > now() - interval '5 minutes' then d.lat end,
                      'lng', case when r.status in ('accepted','started','returning') and d.located_at > now() - interval '5 minutes' then d.lng end,
                      'car', (select jsonb_strip_nulls(jsonb_build_object('make', v.make, 'model', v.model, 'color', v.color, 'plate', v.plate)) from vehicles v where v.provider_id = d.id limit 1)))
                 from providers d where d.id = r.driver_id),
    'offers', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'fare', f.fare, 'eta_min', f.eta_min,
                        'driver', (select d.name from providers d where d.id = f.driver_id)) order by f.fare), '[]'::jsonb)
                 from ride_offers f where f.ride_id = r.id and f.status = 'open'))
  from rides r where r.id = p_id;
$$;

-- ───── (1) و(2): الزبون يزوّد العرض أو يلغي ─────
create or replace function public.sharm_ride_raise_offer(p_ride uuid, p_fare numeric) returns void
language plpgsql security definer set search_path = sharm as $$
declare r rides;
begin
  update rides set offered_fare = round(p_fare, 2), searching_since = now(), notified_at = null
   where id = p_ride and status = 'searching' and p_fare > offered_fare
  returning * into r;
  if not found then raise exception 'offer_too_low'; end if;
  if r.order_id is not null then update orders set delivery_fee = r.offered_fare where id = r.order_id; end if;
end $$;

create or replace function public.sharm_order_cancel(p_id uuid) returns void
language plpgsql security definer set search_path = sharm as $$
declare o orders;
begin
  select * into o from orders where id = p_id;
  if not found then raise exception 'order_not_found'; end if;
  if o.status = 'new'
     or (o.status = 'accepted' and o.delivery_mode = 'madmona' and exists (select 1 from rides where id = o.ride_id and status = 'searching')) then
    update orders set status = 'cancelled' where id = p_id;
    update rides set status = 'cancelled' where id = o.ride_id and status = 'searching';
  else
    raise exception 'cannot_cancel_now';
  end if;
end $$;

-- المحل يوصّل بنفسه لو مفيش سواق قبل
create or replace function public.sharm_store_take_delivery(p_order uuid) returns void
language plpgsql security definer set search_path = sharm as $$
declare o orders;
begin
  select * into o from orders where id = p_order;
  if not found or not my_provider(o.provider_id) then raise exception 'not_your_store' using errcode = '42501'; end if;
  if not (o.status = 'accepted' and o.delivery_mode = 'madmona') then raise exception 'bad_status'; end if;
  update rides set status = 'cancelled' where id = o.ride_id and status = 'searching';
  if not found then raise exception 'driver_already_assigned'; end if;
  update orders set delivery_mode = 'store', ride_id = null where id = o.id;
end $$;

-- ───── (3) حالات الطلب عند المحل، ومنها المرتجع ─────
create or replace function public.sharm_store_set_order_status(p_order uuid, p_status text) returns void
language plpgsql security definer set search_path = sharm as $$
declare o orders; prov providers; rid uuid; pick jsonb; drop_ jsonb;
begin
  select * into o from orders where id = p_order;
  if not found or not my_provider(o.provider_id) then raise exception 'not_your_store' using errcode = '42501'; end if;
  if p_status not in ('accepted','rejected','on_the_way','delivered','cancelled','returned') then raise exception 'bad_status'; end if;
  if o.status in ('delivered','rejected','cancelled','returned') then raise exception 'order_closed'; end if;
  if o.delivery_mode = 'madmona' then
    -- في توصيل مضمونة السواق هو اللي بيحرّك الطلب بعد قبول المحل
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
            o.id, o.items_total, o.customer_name, o.customer_phone, o.code)
    returning id into rid;
    update orders set ride_id = rid where id = o.id;
  end if;
  if p_status in ('rejected','cancelled') and o.ride_id is not null then
    update rides set status = 'cancelled' where id = o.ride_id and status in ('searching','accepted');
  end if;
  -- المحل استلم المرتجع من السواق ورجّعله قيمة الأوردر
  if p_status = 'returned' and o.ride_id is not null then
    update rides set status = 'returned' where id = o.ride_id and status = 'returning';
  end if;
  if p_status = 'delivered' and o.commission > 0 then
    insert into commission_ledger (provider_id, order_id, amount) values (o.provider_id, o.id, o.commission);
  end if;
end $$;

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
                                         'driver_phone', (select d.phone from providers d where d.id = r.driver_id),
                                         'no_driver', (r.status = 'searching' and r.searching_since < now() - make_interval(mins => search_minutes())))
                 from rides r where r.id = o.ride_id),
      'items', (select coalesce(jsonb_agg(jsonb_build_object('title', i.title, 'qty', i.qty, 'unit_price', i.unit_price)), '[]'::jsonb) from order_items i where i.order_id = o.id)
    ) as x
    from orders o where o.provider_id = p_provider order by o.created_at desc limit 60) s);
end $$;

-- ───── السواق ─────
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
      from rides r where r.driver_id = p_driver and r.status in ('accepted','started','returning')) s));
end $$;

create or replace function public.sharm_driver_offer(p_driver uuid, p_ride uuid, p_fare numeric, p_eta int default null) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not my_driver(p_driver) then raise exception 'not_your_account' using errcode = '42501'; end if;
  if not exists (select 1 from providers where id = p_driver and status = 'active') then raise exception 'driver_not_active'; end if;
  if docs_due(p_driver) then raise exception 'docs_required'; end if;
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
  if p_status not in ('started','done','cancelled','not_received') then raise exception 'bad_status'; end if;
  if p_status = 'cancelled' then
    -- السواق اعتذر قبل ما يبدأ: المشوار يرجع يدوّر على سواق تاني
    if r.status <> 'accepted' then raise exception 'already_started'; end if;
    update rides set status = 'searching', driver_id = null, final_fare = null, commission = 0, searching_since = now(), notified_at = null where id = p_ride;
    return;
  end if;
  if p_status = 'not_received' then
    -- الزبون ما استلمش: الأوردر يرجع للمحل، والمحل يرجّع للسواق اللي دفعه. مفيش عمولة.
    if r.order_id is null or r.status <> 'started' then raise exception 'bad_status'; end if;
    update rides set status = 'returning', commission = 0 where id = p_ride;
    update orders set status = 'returning' where id = r.order_id and status = 'on_the_way';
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

-- ───── (6) إشعارات الموبايل ─────
create table if not exists sharm.push_subscriptions (
  endpoint text primary key,
  provider_id uuid not null references sharm.providers(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table sharm.push_subscriptions enable row level security;

create or replace function public.sharm_push_subscribe(p_provider uuid, p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_account' using errcode = '42501'; end if;
  if p_endpoint !~ '^https://' or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then raise exception 'bad_subscription'; end if;
  insert into push_subscriptions (endpoint, provider_id, p256dh, auth) values (p_endpoint, p_provider, p_p256dh, p_auth)
  on conflict (endpoint) do update set provider_id = excluded.provider_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

-- السيرفر بس: بيرجّع مين يتبعتله الإشعار، مرة واحدة لكل طلب (notified_at)
create or replace function public.sharm_push_claim(p_kind text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = sharm as $$
declare o orders; r rides; rid uuid := p_id; dest text;
begin
  if p_kind = 'order' then
    update orders set notified_at = now() where id = p_id and status = 'new' and notified_at is null returning * into o;
    if not found then return null; end if;
    return jsonb_build_object('title', 'طلب جديد على مضمونة', 'url', '/store',
      'body', o.customer_name || ' · ' || round(o.items_total)::text || ' ج',
      'subs', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb)
                 from push_subscriptions s where s.provider_id = o.provider_id));
  end if;
  if p_kind = 'delivery' then select ride_id into rid from orders where id = p_id; end if;
  if p_kind not in ('delivery', 'ride') or rid is null then return null; end if;
  update rides set notified_at = now() where id = rid and status = 'searching' and notified_at is null returning * into r;
  if not found then return null; end if;
  dest := case when jsonb_typeof(r.dropoff -> 'name') = 'object' then coalesce(r.dropoff -> 'name' ->> 'ar', r.dropoff -> 'name' ->> 'en', r.dropoff -> 'name' ->> 'default')
               else coalesce(r.dropoff ->> 'name', r.dropoff ->> 'hotel') end;
  return jsonb_build_object('url', '/driver',
    'title', case when r.order_id is not null then 'أوردر توصيل جديد' else 'طلب توصيلة جديد' end,
    'body', case when r.order_id is not null
                 then 'هتدفع للمحل ' || round(r.order_amount)::text || ' ج · التوصيل ' || round(r.offered_fare)::text || ' ج'
                 else coalesce('إلى ' || dest || ' · ', '') || trim(trailing '.' from trim(trailing '0' from r.offered_fare::text)) || case when r.currency = 'USD' then ' $' else ' ج' end end,
    'subs', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb)
               from push_subscriptions s join providers d on d.id = s.provider_id
              where d.kind = 'driver' and d.status = 'active' and d.is_available and not docs_due(d.id)));
end $$;

create or replace function public.sharm_push_remove(p_endpoint text) returns void
language sql security definer set search_path = sharm as $$ delete from push_subscriptions where endpoint = p_endpoint $$;

revoke execute on function public.sharm_push_claim(text, uuid), public.sharm_push_remove(text) from public, anon, authenticated;
grant execute on function public.sharm_push_claim(text, uuid), public.sharm_push_remove(text) to service_role;

-- ───── الأدمن: مهلة البحث عن سواق بقت إعداد ─────
create or replace function public.sharm_admin_config() returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return jsonb_build_object(
    'services', (select coalesce(jsonb_agg(jsonb_build_object('code', s.code, 'name', s.name, 'is_active', s.is_active,
          'percent', r.percent, 'fixed', r.fixed_amount, 'since', r.active_from) order by s.sort), '[]'::jsonb)
        from services s
        left join lateral (select cr.percent, cr.fixed_amount, cr.active_from from commission_rules cr
                            where cr.service_code = s.code and cr.active_from <= now()
                            order by cr.active_from desc, cr.id desc limit 1) r on true),
    'settings', (select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) from settings
                  where key in ('docs_after_orders','shop_trip_fee_usd','taxi_flag_egp','taxi_per_km_egp','signup_auto_activate','soft_opening','driver_search_minutes')));
end $$;

create or replace function public.sharm_admin_set_setting(p_key text, p_value text) returns void
language plpgsql security definer set search_path = sharm as $$
declare v jsonb; n numeric;
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if p_key in ('signup_auto_activate','soft_opening') then
    if p_value not in ('true','false') then raise exception 'bad_value'; end if;
    v := to_jsonb(p_value = 'true');
  elsif p_key in ('docs_after_orders','shop_trip_fee_usd','taxi_flag_egp','taxi_per_km_egp','driver_search_minutes') then
    begin n := p_value::numeric; exception when others then raise exception 'bad_value'; end;
    if n < 0 or (p_key in ('docs_after_orders','driver_search_minutes') and n <> trunc(n)) then raise exception 'bad_value'; end if;
    v := to_jsonb(n);
  else
    raise exception 'bad_key';
  end if;
  insert into settings (key, value) values (p_key, v)
  on conflict (key) do update set value = excluded.value, updated_at = now();
end $$;

grant execute on function public.sharm_driver_ping(uuid, float8, float8), public.sharm_drivers_live(),
  public.sharm_ride_raise_offer(uuid, numeric), public.sharm_order_cancel(uuid), public.sharm_store_take_delivery(uuid),
  public.sharm_push_subscribe(uuid, text, text, text) to anon, authenticated;

-- ───── النصوص (مترجمة في الشات) ─────
insert into sharm.translations (key, language_code, value)
select k.key, l.lang, l.vals ->> (k.ord::int - 1)
from unnest(array['no_driver','raise_offer','cancel_order','st_returning','st_returned','rs_returning','rs_returned','doc_now','docs_now_msg']) with ordinality as k(key, ord)
cross join (values
 ('ar', $j$["لسه مفيش سواق قبل الطلب. زوّد سعر التوصيل أو الغي الطلب.","زوّد العرض","الغي الطلب","الطلب راجع للمحل","الطلب رجع للمحل","السواق راجع بالطلب للمحل","الطلب رجع للمحل","مطلوب دلوقتي","ارفع صور العربية عشان تبدأ تستقبل طلبات."]$j$::jsonb),
 ('en', $j$["No driver has accepted yet. Raise the delivery price or cancel the order.","Raise offer","Cancel order","Order is going back to the store","Order returned to the store","The driver is returning the order to the store","Order returned to the store","Required now","Upload the vehicle photos to start receiving requests."]$j$::jsonb),
 ('ru', $j$["Пока ни один водитель не принял заказ. Повысьте цену доставки или отмените заказ.","Повысить цену","Отменить заказ","Заказ возвращается в магазин","Заказ возвращён в магазин","Водитель возвращает заказ в магазин","Заказ возвращён в магазин","Нужно сейчас","Загрузите фото автомобиля, чтобы начать получать заказы."]$j$::jsonb),
 ('uk', $j$["Поки жоден водій не прийняв замовлення. Підвищте ціну доставки або скасуйте замовлення.","Підвищити ціну","Скасувати замовлення","Замовлення повертається до магазину","Замовлення повернено до магазину","Водій повертає замовлення до магазину","Замовлення повернено до магазину","Потрібно зараз","Завантажте фото автомобіля, щоб почати отримувати замовлення."]$j$::jsonb),
 ('it', $j$["Nessun autista ha ancora accettato. Aumenta il prezzo di consegna o annulla l’ordine.","Aumenta l’offerta","Annulla l’ordine","L’ordine sta tornando al negozio","Ordine restituito al negozio","L’autista sta riportando l’ordine al negozio","Ordine restituito al negozio","Richiesto ora","Carica le foto del veicolo per iniziare a ricevere richieste."]$j$::jsonb),
 ('de', $j$["Noch hat kein Fahrer angenommen. Erhöhen Sie den Lieferpreis oder stornieren Sie die Bestellung.","Angebot erhöhen","Bestellung stornieren","Die Bestellung geht zurück zum Geschäft","Bestellung an das Geschäft zurückgegeben","Der Fahrer bringt die Bestellung zum Geschäft zurück","Bestellung an das Geschäft zurückgegeben","Jetzt erforderlich","Laden Sie die Fahrzeugfotos hoch, um Aufträge zu erhalten."]$j$::jsonb),
 ('pl', $j$["Żaden kierowca jeszcze nie przyjął zamówienia. Podnieś cenę dostawy lub anuluj zamówienie.","Podnieś ofertę","Anuluj zamówienie","Zamówienie wraca do sklepu","Zamówienie zwrócone do sklepu","Kierowca odwozi zamówienie do sklepu","Zamówienie zwrócone do sklepu","Wymagane teraz","Prześlij zdjęcia pojazdu, aby zacząć otrzymywać zlecenia."]$j$::jsonb),
 ('zh', $j$["暂时还没有司机接单。请提高配送费或取消订单。","提高出价","取消订单","订单正在退回商店","订单已退回商店","司机正在将订单送回商店","订单已退回商店","现在必填","请上传车辆照片后开始接单。"]$j$::jsonb),
 ('ja', $j$["まだドライバーが承諾していません。配達料金を上げるか、注文をキャンセルしてください。","提示額を上げる","注文をキャンセル","注文は店舗に戻っています","注文は店舗に返却されました","ドライバーが注文を店舗に戻しています","注文は店舗に返却されました","今すぐ必要","依頼を受けるには車両の写真をアップロードしてください。"]$j$::jsonb)
) as l(lang, vals)
on conflict (key, language_code) do update set value = excluded.value;
