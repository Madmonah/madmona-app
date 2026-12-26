-- 037: أول طلب حقيقي لكافيه وصل من غير عنوان ولا موقع ولا تتبّع. الإصلاح:
--  (1) الطلب ما يتسجلش من غير عنوان مكتوب أو موقع على الخريطة.
--  (2) لوحة المكان بتعرف مكانها (عشان ترسم مكان الزبون والمسافة).
--  (3) لما المكان بيوصّل بنفسه: موبايل اللي بيوصّل بيبعت موقعه طول ما الطلب «في الطريق»، والزبون يتابعه على الخريطة.

-- (1)
create or replace function sharm.tg_order_needs_address() returns trigger
language plpgsql set search_path = sharm as $$
begin
  if coalesce(new.delivery ->> 'hotel', '') = '' and (new.delivery ->> 'lat') is null then raise exception 'address_required'; end if;
  return new;
end $$;
drop trigger if exists order_needs_address on sharm.orders;
create trigger order_needs_address before insert on sharm.orders for each row execute function sharm.tg_order_needs_address();

-- (2)
create or replace function public.sharm_store_me() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'email', auth.jwt() ->> 'email',
    'stores', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'kind', p.kind, 'name', p.name, 'status', p.status, 'is_available', p.is_available,
        'delivery_mode', p.delivery_mode, 'delivery_fee', p.delivery_fee, 'docs_due', docs_due(p.id),
        'lat', p.lat, 'lng', p.lng,
        'menu', p.kind in ('restaurant', 'cafe'),
        'products', (select count(*) from provider_products pp where pp.provider_id = p.id) + (select count(*) from menu_items mi where mi.provider_id = p.id),
        'new_orders', (select count(*) from orders o where o.provider_id = p.id and o.status = 'new')
      ) order by p.created_at)
      from providers p
      where p.kind in ('supermarket','pharmacy','restaurant','cafe') and auth.jwt() ->> 'email' is not null
        and (is_admin() or lower(p.owner_email) = lower(auth.jwt() ->> 'email'))), '[]'::jsonb));
$$;

-- (3) موقع اللي بيوصّل متسجل لوحده، وموقع المحل الثابت ما بيتغيرش
alter table sharm.providers
  add column if not exists courier_lat float8,
  add column if not exists courier_lng float8,
  add column if not exists courier_at timestamptz;

create or replace function public.sharm_store_ping(p_provider uuid, p_lat float8, p_lng float8) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_store' using errcode = '42501'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'bad_location'; end if;
  update providers set courier_lat = p_lat, courier_lng = p_lng, courier_at = now() where id = p_provider;
end $$;
grant execute on function public.sharm_store_ping(uuid, float8, float8) to anon, authenticated;

create or replace function public.sharm_order(p_id uuid) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object('id', o.id, 'code', o.code, 'service', o.service_code, 'status', o.status, 'items_total', o.items_total, 'delivery_fee', o.delivery_fee,
    'total', o.items_total + o.delivery_fee, 'delivery_mode', o.delivery_mode, 'created_at', o.created_at,
    'paid_voucher', case when o.voucher_refunded then 0 else o.paid_voucher end,
    'cash_due', o.items_total + o.delivery_fee - case when o.voucher_refunded then 0 else o.paid_voucher end,
    'delivery', o.delivery, 'notes', o.notes,
    'store', pr.name, 'store_phone', pr.phone,
    'store_at', case when pr.lat is not null then jsonb_build_object('lat', pr.lat, 'lng', pr.lng) end,
    -- المكان بيوصّل بنفسه والطلب في الطريق: آخر موقع لموبايل اللي بيوصّل (في آخر 30 دقيقة)
    'courier', case when o.delivery_mode = 'store' and o.status = 'on_the_way' and pr.courier_at > now() - interval '30 minutes'
                    then jsonb_build_object('lat', pr.courier_lat, 'lng', pr.courier_lng, 'seen_sec', extract(epoch from now() - pr.courier_at)::int) end,
    'ride', case when o.ride_id is not null then ride_view(o.ride_id) end,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('title', i.title, 'qty', i.qty, 'unit_price', i.unit_price)), '[]'::jsonb) from order_items i where i.order_id = o.id))
  from orders o join providers pr on pr.id = o.provider_id where o.id = p_id;
$$;
