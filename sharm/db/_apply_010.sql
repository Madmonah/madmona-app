begin;
-- السوبرماركت والصيدلية من أولها لآخرها:
--   صاحب المحل (داخل بجوجل بإيميله المسجل على المحل): يختار أصنافه، يكتب السعر، يستقبل الطلبات.
--   الزبون (من غير حساب): يختار محل، يملى السلة، يطلب كاش عند الاستلام.

alter table sharm.providers add column if not exists owner_email text;
create index if not exists providers_owner_email on sharm.providers (lower(owner_email));
alter table sharm.orders
  add column if not exists code text,
  add column if not exists customer_name text,
  add column if not exists customer_phone text,
  add column if not exists notes text;
create index if not exists orders_provider_created on sharm.orders (provider_id, created_at desc);
create index if not exists orders_phone_created on sharm.orders (customer_phone, created_at desc);

update sharm.services set config = config || '{"href":"/mart"}'::jsonb where code = 'mart';
update sharm.services set config = config || '{"href":"/pharmacy"}'::jsonb where code = 'pharmacy';

-- bootstrap بقى بيرجّع إعداد كل خدمة (منها اللينك لو الخدمة اشتغلت)
create or replace function public.sharm_bootstrap() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'languages', (select jsonb_agg(jsonb_build_object('code', code, 'name', name, 'dir', dir) order by sort) from languages where is_active),
    'services', (select jsonb_agg(jsonb_build_object('code', code, 'name', name, 'icon', icon, 'payment', payment, 'config', config) order by sort) from services where is_active),
    'categories', (select jsonb_agg(jsonb_build_object('code', code, 'name', name) order by sort) from place_categories),
    'city', (select jsonb_build_object('slug', slug, 'name', name, 'lat', lat, 'lng', lng) from cities where is_active order by slug limit 1),
    'soft_opening', coalesce((select value from settings where key = 'soft_opening'), 'false'::jsonb),
    'strings', (select jsonb_object_agg(language_code, s) from (select language_code, jsonb_object_agg(key, value) as s from translations group by language_code) t),
    'place_count', (select count(*) from places where is_active)
  );
$$;

-- ───── صلاحية صاحب المحل ─────
create or replace function sharm.my_provider(p uuid) returns boolean
language sql stable security definer set search_path = sharm as $$
  select is_admin() or exists (
    select 1 from providers
     where id = p and owner_email is not null
       and lower(owner_email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

create or replace function sharm.provider_service(p_kind text) returns text
language sql immutable as $$ select case p_kind when 'supermarket' then 'mart' when 'pharmacy' then 'pharmacy' end $$;

-- ───── الأدمن: إيميل صاحب المحل ─────
create or replace function public.sharm_admin_set_owner(p_id uuid, p_email text) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  update providers set owner_email = nullif(lower(btrim(coalesce(p_email, ''))), '') where id = p_id;
end $$;

create or replace function public.sharm_admin_providers() returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'kind', p.kind, 'name', p.name, 'phone', p.phone, 'status', p.status, 'owner_email', p.owner_email,
      'place', (select pl.name from places pl where pl.provider_id = p.id limit 1),
      'products', (select count(*) from provider_products pp where pp.provider_id = p.id),
      'orders', (select count(*) from orders o where o.provider_id = p.id)
    ) order by p.created_at desc), '[]'::jsonb) from providers p);
end $$;

-- ───── واجهة صاحب المحل ─────
create or replace function public.sharm_store_me() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'email', auth.jwt() ->> 'email',
    'stores', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'kind', p.kind, 'name', p.name, 'status', p.status, 'is_available', p.is_available,
        'products', (select count(*) from provider_products pp where pp.provider_id = p.id),
        'new_orders', (select count(*) from orders o where o.provider_id = p.id and o.status = 'new')
      ) order by p.created_at)
      from providers p
      where p.kind in ('supermarket','pharmacy') and auth.jwt() ->> 'email' is not null
        and (is_admin() or lower(p.owner_email) = lower(auth.jwt() ->> 'email'))), '[]'::jsonb));
$$;

create or replace function public.sharm_store_catalog(p_provider uuid) returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
declare svc text;
begin
  if not my_provider(p_provider) then raise exception 'not_your_store' using errcode = '42501'; end if;
  select provider_service(kind) into svc from providers where id = p_provider;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'name', c.name,
      'products', (select coalesce(jsonb_agg(jsonb_build_object(
          'id', m.id, 'brand', m.brand, 'name', m.name, 'size', m.size, 'rx', m.needs_pharmacist,
          'price', pp.price, 'available', coalesce(pp.is_available, false)
        ) order by m.brand ->> 'ar' nulls last, m.name ->> 'ar', m.size), '[]'::jsonb)
        from master_products m left join provider_products pp on pp.product_id = m.id and pp.provider_id = p_provider
        where m.category_id = c.id and m.is_active)
    ) order by c.sort), '[]'::jsonb) from categories c where c.service_code = svc);
end $$;

create or replace function public.sharm_store_set_product(p_provider uuid, p_product uuid, p_price numeric, p_available boolean default true) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_store' using errcode = '42501'; end if;
  if p_price is null or p_price <= 0 then
    delete from provider_products where provider_id = p_provider and product_id = p_product;
  else
    insert into provider_products (provider_id, product_id, price, is_available)
    values (p_provider, p_product, round(p_price, 2), coalesce(p_available, true))
    on conflict (provider_id, product_id) do update set price = excluded.price, is_available = excluded.is_available;
  end if;
end $$;

create or replace function public.sharm_store_set_available(p_provider uuid, p_on boolean) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_store' using errcode = '42501'; end if;
  update providers set is_available = coalesce(p_on, false) where id = p_provider;
end $$;

create or replace function public.sharm_store_orders(p_provider uuid) returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_store' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(x order by (x ->> 'created_at') desc), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', o.id, 'code', o.code, 'status', o.status, 'created_at', o.created_at,
      'customer_name', o.customer_name, 'customer_phone', o.customer_phone, 'delivery', o.delivery, 'notes', o.notes,
      'items_total', o.items_total, 'delivery_fee', o.delivery_fee, 'commission', o.commission,
      'items', (select coalesce(jsonb_agg(jsonb_build_object('title', i.title, 'qty', i.qty, 'unit_price', i.unit_price)), '[]'::jsonb) from order_items i where i.order_id = o.id)
    ) as x
    from orders o where o.provider_id = p_provider order by o.created_at desc limit 60) s);
end $$;

create or replace function public.sharm_store_set_order_status(p_order uuid, p_status text) returns void
language plpgsql security definer set search_path = sharm as $$
declare o orders;
begin
  select * into o from orders where id = p_order;
  if not found or not my_provider(o.provider_id) then raise exception 'not_your_store' using errcode = '42501'; end if;
  if p_status not in ('accepted','rejected','on_the_way','delivered','cancelled') then raise exception 'bad_status'; end if;
  if o.status in ('delivered','rejected','cancelled') then raise exception 'order_closed'; end if;
  update orders set status = p_status where id = p_order;
  -- أول ما الطلب يتسلّم، نسبة مضمونة بتتسجل «مستحقة» على المحل
  if p_status = 'delivered' and o.commission > 0 then
    insert into commission_ledger (provider_id, order_id, amount) values (o.provider_id, o.id, o.commission);
  end if;
end $$;

-- ───── واجهة الزبون ─────
create or replace function public.sharm_stores(p_kind text) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.name, 'is_available', p.is_available, 'lat', p.lat, 'lng', p.lng,
      'products', (select count(*) from provider_products pp where pp.provider_id = p.id and pp.is_available)
    ) order by p.is_available desc, p.created_at), '[]'::jsonb)
  from providers p
  where p.kind = p_kind and p.status = 'active'
    and exists (select 1 from provider_products pp where pp.provider_id = p.id and pp.is_available);
$$;

create or replace function public.sharm_store_menu(p_provider uuid) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'store', jsonb_build_object('id', p.id, 'name', p.name, 'kind', p.kind, 'is_available', p.is_available),
    'categories', (select coalesce(jsonb_agg(c order by (c ->> 'sort')::int), '[]'::jsonb) from (
      select jsonb_build_object('id', c.id, 'name', c.name, 'sort', c.sort,
        'products', jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
          'id', m.id, 'brand', m.brand, 'name', m.name, 'size', m.size, 'rx', nullif(m.needs_pharmacist, false),
          'price', pp.price, 'img', m.image_path)) order by m.brand ->> 'ar' nulls last, m.name ->> 'ar', m.size)) as c
      from provider_products pp
      join master_products m on m.id = pp.product_id and m.is_active
      join categories c on c.id = m.category_id
      where pp.provider_id = p.id and pp.is_available
      group by c.id, c.name, c.sort) s))
  from providers p where p.id = p_provider and p.status = 'active';
$$;

create or replace function public.sharm_place_order(
  p_provider uuid, p_items jsonb, p_name text, p_phone text, p_hotel text, p_room text, p_notes text, p_lang text
) returns jsonb
language plpgsql security definer set search_path = sharm as $$
declare prov providers; uid uuid; oid uuid; total numeric; comm numeric := 0; rule commission_rules; ph text; svc text; cd text; n int;
begin
  select * into prov from providers where id = p_provider and status = 'active';
  if not found then raise exception 'store_not_found'; end if;
  if not prov.is_available then raise exception 'store_closed'; end if;
  svc := provider_service(prov.kind);
  if svc is null then raise exception 'store_not_found'; end if;
  if btrim(coalesce(p_name, '')) = '' then raise exception 'name_required'; end if;
  ph := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
  if length(regexp_replace(ph, '[^0-9]', '', 'g')) not between 8 and 15 then raise exception 'phone_invalid'; end if;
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

  select * into rule from commission_rules where service_code = svc and active_from <= now() order by active_from desc limit 1;
  if found then comm := round(coalesce(total * rule.percent / 100, rule.fixed_amount, 0), 2); end if;

  insert into users (phone, name, language_code, hotel, room)
  values (ph, btrim(p_name), (select code from languages where code = p_lang), nullif(btrim(coalesce(p_hotel, '')), ''), nullif(btrim(coalesce(p_room, '')), ''))
  on conflict (phone) do update set name = excluded.name, hotel = excluded.hotel, room = excluded.room,
     language_code = coalesce(excluded.language_code, users.language_code)
  returning id into uid;

  insert into orders (service_code, city_id, customer_id, provider_id, status, delivery, items_total, delivery_fee, commission, customer_name, customer_phone, notes)
  values (svc, prov.city_id, uid, p_provider, 'new',
          jsonb_strip_nulls(jsonb_build_object('hotel', nullif(btrim(coalesce(p_hotel, '')), ''), 'room', nullif(btrim(coalesce(p_room, '')), ''))),
          total, 0, comm, btrim(p_name), ph, nullif(btrim(coalesce(p_notes, '')), ''))
  returning id into oid;
  cd := upper(substr(replace(oid::text, '-', ''), 1, 6));
  update orders set code = cd where id = oid;
  insert into order_items (order_id, product_id, title, qty, unit_price) select oid, product_id, title, qty, price from _items;
  return jsonb_build_object('id', oid, 'code', cd, 'total', total);
end $$;

create or replace function public.sharm_order(p_id uuid) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object('id', o.id, 'code', o.code, 'status', o.status, 'total', o.items_total + o.delivery_fee, 'created_at', o.created_at,
    'store', (select name from providers where id = o.provider_id),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('title', i.title, 'qty', i.qty, 'unit_price', i.unit_price)), '[]'::jsonb) from order_items i where i.order_id = o.id))
  from orders o where o.id = p_id;
$$;

grant execute on function public.sharm_stores(text), public.sharm_store_menu(uuid), public.sharm_order(uuid),
  public.sharm_place_order(uuid, jsonb, text, text, text, text, text, text),
  public.sharm_store_me(), public.sharm_store_catalog(uuid), public.sharm_store_orders(uuid),
  public.sharm_store_set_product(uuid, uuid, numeric, boolean), public.sharm_store_set_available(uuid, boolean),
  public.sharm_store_set_order_status(uuid, text), public.sharm_admin_set_owner(uuid, text) to anon, authenticated;

commit;
