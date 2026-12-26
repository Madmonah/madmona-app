-- 031: «طلباتي» وتتبّع السواق للزبون.
-- قبل كده تفاصيل الطلب كانت بتظهر مرة واحدة بعد الطلب وتضيع لو الصفحة اتقفلت، والخريطة ما كانتش بتظهر غير لو موقع السواق لسه واصل.
--  * الطلب والمشوار بقوا بيرجّعوا كل التفاصيل: الأصناف، المحل ورقمه ومكانه، عنوان التوصيل، وقت الطلب، وعمر آخر موقع للسواق.
--  * دالة واحدة ترجّع كل طلبات الزبون المحفوظة على موبايله (بالأرقام السرية للطلبات نفسها، مش برقم التليفون).
--  * دالة تلاقي الطلب بالكود + رقم الموبايل، للي فتح من موبايل تاني أو مسح بيانات المتصفح.
--  * إشعار الزبون بقى يفتح صفحة «طلباتي».

-- ───── المشوار: شكله للزبون ─────
-- موقع السواق بيرجع لو اتبعت في آخر 30 دقيقة، ومعاه عمره بالثواني عشان الواجهة تقول «آخر موقع من كام دقيقة».
create or replace function sharm.ride_view(p_id uuid) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'id', r.id, 'code', r.code, 'service', r.service_code, 'status', r.status, 'offered_fare', r.offered_fare,
    'final_fare', r.final_fare, 'currency', r.currency, 'reference_fare', r.reference_fare, 'pickup', r.pickup, 'dropoff', r.dropoff,
    'created_at', r.created_at, 'order_id', r.order_id,
    'no_driver', (r.status = 'searching' and r.searching_since < now() - make_interval(mins => search_minutes())),
    'eta_min', (select f.eta_min from ride_offers f where f.ride_id = r.id and f.status = 'accepted' limit 1),
    'driver', (select jsonb_strip_nulls(jsonb_build_object('name', d.name, 'phone', d.phone, 'avatar', d.avatar_path,
                      'lat', case when r.status in ('accepted','started','returning') and d.located_at > now() - interval '30 minutes' then d.lat end,
                      'lng', case when r.status in ('accepted','started','returning') and d.located_at > now() - interval '30 minutes' then d.lng end,
                      'seen_sec', case when r.status in ('accepted','started','returning') and d.located_at > now() - interval '30 minutes'
                                       then extract(epoch from now() - d.located_at)::int end,
                      'car', (select jsonb_strip_nulls(jsonb_build_object('make', v.make, 'model', v.model, 'color', v.color, 'plate', v.plate)) from vehicles v where v.provider_id = d.id limit 1)))
                 from providers d where d.id = r.driver_id),
    'offers', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'fare', f.fare, 'eta_min', f.eta_min,
                        'driver', (select d.name from providers d where d.id = f.driver_id)) order by f.fare), '[]'::jsonb)
                 from ride_offers f where f.ride_id = r.id and f.status = 'open'))
  from rides r where r.id = p_id;
$$;

-- ───── الطلب: شكله للزبون ─────
create or replace function public.sharm_order(p_id uuid) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object('id', o.id, 'code', o.code, 'service', o.service_code, 'status', o.status, 'items_total', o.items_total, 'delivery_fee', o.delivery_fee,
    'total', o.items_total + o.delivery_fee, 'delivery_mode', o.delivery_mode, 'created_at', o.created_at,
    'delivery', o.delivery, 'notes', o.notes,
    'store', pr.name, 'store_phone', pr.phone,
    'store_at', case when pr.lat is not null then jsonb_build_object('lat', pr.lat, 'lng', pr.lng) end,
    'ride', case when o.ride_id is not null then ride_view(o.ride_id) end,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('title', i.title, 'qty', i.qty, 'unit_price', i.unit_price)), '[]'::jsonb) from order_items i where i.order_id = o.id))
  from orders o join providers pr on pr.id = o.provider_id where o.id = p_id;
$$;

-- ───── كل طلبات الزبون المحفوظة على موبايله في نداء واحد ─────
create or replace function public.sharm_my_activity(p_orders uuid[], p_rides uuid[], p_rentals uuid[]) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'orders', (select coalesce(jsonb_agg(public.sharm_order(o.id) order by o.created_at desc), '[]'::jsonb)
                 from orders o where o.id = any(coalesce(p_orders[1:30], '{}'::uuid[]))),
    'rides', (select coalesce(jsonb_agg(ride_view(r.id) order by r.created_at desc), '[]'::jsonb)
                from rides r where r.id = any(coalesce(p_rides[1:30], '{}'::uuid[])) and r.order_id is null),
    'rentals', (select coalesce(jsonb_agg(rental_view(b, false) order by b.created_at desc), '[]'::jsonb)
                  from rental_bookings b where b.id = any(coalesce(p_rentals[1:30], '{}'::uuid[]))));
$$;

-- ───── تابع طلب بالكود + رقم الموبايل ─────
create or replace function public.sharm_find(p_code text, p_phone text) returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
declare ph text; cd text := upper(btrim(coalesce(p_code, ''))); x uuid;
begin
  cd := regexp_replace(cd, '^#', '');
  if length(cd) < 4 then return null; end if;
  ph := norm_phone(p_phone);
  select id into x from orders where upper(code) = cd and customer_phone = ph order by created_at desc limit 1;
  if found then return jsonb_build_object('kind', 'order', 'id', x); end if;
  select id into x from rides where upper(code) = cd and customer_phone = ph and order_id is null order by created_at desc limit 1;
  if found then return jsonb_build_object('kind', 'ride', 'id', x); end if;
  select id into x from rental_bookings where upper(code) = cd and customer_phone = ph order by created_at desc limit 1;
  if found then return jsonb_build_object('kind', 'rental', 'id', x); end if;
  return null;
end $$;

grant execute on function public.sharm_my_activity(uuid[], uuid[], uuid[]), public.sharm_find(text, text) to anon, authenticated;

-- ───── إشعار الزبون يفتح «طلباتي» ─────
create or replace function public.sharm_push_claim_customer(p_kind text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = sharm as $$
declare o orders; r rides; b rental_bookings; ph text; k text; cd text; mark text; n int;
begin
  if p_kind = 'ride' then
    select * into r from rides where id = p_id;
    if not found then return null; end if;
    if r.order_id is not null then p_kind := 'order'; p_id := r.order_id;
    else
      if r.status = 'searching' then
        select count(*) into n from ride_offers where ride_id = r.id;
        if n = 0 then return null; end if;
        mark := 'offers:' || n; k := 'driver_offers';
      else mark := r.status; k := 'rs_' || r.status; end if;
      update rides set cust_notified = mark where id = r.id and cust_notified is distinct from mark;
      if not found then return null; end if;
      ph := r.customer_phone; cd := r.code;
    end if;
  end if;
  if p_kind = 'order' then
    select * into o from orders where id = p_id;
    if not found or o.status = 'new' then return null; end if;
    update orders set cust_notified = o.status where id = o.id and cust_notified is distinct from o.status;
    if not found then return null; end if;
    ph := o.customer_phone; cd := o.code; k := 'st_' || o.status;
  elsif p_kind = 'rental' then
    select * into b from rental_bookings where id = p_id;
    if not found or b.status = 'new' then return null; end if;
    update rental_bookings set cust_notified = b.status where id = b.id and cust_notified is distinct from b.status;
    if not found then return null; end if;
    ph := b.customer_phone; cd := b.code; k := 'bs_' || b.status;
  end if;
  if ph is null then return null; end if;
  return jsonb_build_object('url', '/orders', 'subs', (
    select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth,
        'title', coalesce((select value from translations where key = 'brand' and language_code = coalesce(s.lang, 'en')), 'Madmona') || coalesce(' · ' || cd, ''),
        'body', coalesce((select value from translations where key = k and language_code = coalesce(s.lang, 'en')),
                         (select value from translations where key = k and language_code = 'en'), k))), '[]'::jsonb)
      from customer_push s where s.phone = ph));
end $$;
revoke execute on function public.sharm_push_claim_customer(text, uuid) from public, anon, authenticated;
grant execute on function public.sharm_push_claim_customer(text, uuid) to service_role;
