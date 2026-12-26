-- 034: منيو الكافيهات والمطاعم.
-- صاحب الكافيه/المطعم بيكتب المنيو بتاعه بنفسه (قسم، اسم، وصف، سعر، صورة)، والزبون يطلب منه زي السوبرماركت بالظبط:
-- سلة، كاش عند الاستلام، توصيل المحل أو سواقين مضمونة، وتتبّع الطلب في «طلباتي». حجز الترابيزات فاضل زي ما هو.

alter table sharm.menu_items
  add column if not exists section text,
  add column if not exists sort int not null default 0,
  add column if not exists created_at timestamptz not null default now();
create index if not exists menu_items_provider on sharm.menu_items (provider_id, sort, created_at);

create or replace function sharm.provider_service(p_kind text) returns text
language sql immutable as $$ select case p_kind when 'supermarket' then 'mart' when 'pharmacy' then 'pharmacy' when 'restaurant' then 'food' when 'cafe' then 'food' end $$;

-- لوحة الكافيه والمطعم بقت لوحة المحل (طلبات + منيو)، ومنها لينك لحجز الترابيزات
update sharm.provider_kinds set dashboard = '/store' where code in ('restaurant', 'cafe');

-- ───── صاحب المكان: المنيو ─────
create or replace function public.sharm_menu_mine(p_provider uuid) returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_store' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'section', coalesce(m.section, ''), 'name', m.name, 'description', m.description,
            'price', m.price, 'photo', m.image_path, 'available', m.is_available) order by m.section nulls last, m.sort, m.created_at), '[]'::jsonb)
            from menu_items m where m.provider_id = p_provider);
end $$;

create or replace function public.sharm_menu_save(p_provider uuid, p_id uuid, p_data jsonb) returns uuid
language plpgsql security definer set search_path = sharm as $$
declare nm jsonb; ds jsonb; pr numeric; mid uuid; ar text := btrim(coalesce(p_data ->> 'name', '')); en text := btrim(coalesce(p_data ->> 'name_en', ''));
        d text := btrim(coalesce(p_data ->> 'description', '')); ph text := nullif(btrim(coalesce(p_data ->> 'photo', '')), '');
begin
  if not my_provider(p_provider) then raise exception 'not_your_store' using errcode = '42501'; end if;
  if not exists (select 1 from providers where id = p_provider and kind in ('restaurant', 'cafe')) then raise exception 'not_a_menu_place'; end if;
  if ar = '' then raise exception 'name_required'; end if;
  pr := round(nullif(p_data ->> 'price', '')::numeric, 2);
  if pr is null or pr <= 0 then raise exception 'price_required'; end if;
  if ph is not null and split_part(ph, '/', 1) <> p_provider::text then raise exception 'bad_photo'; end if;
  nm := jsonb_strip_nulls(jsonb_build_object('ar', left(ar, 80), 'en', nullif(left(en, 80), '')));
  ds := case when d = '' then null else jsonb_build_object('ar', left(d, 200)) end;
  if p_id is null then
    if (select count(*) from menu_items where provider_id = p_provider) >= 300 then raise exception 'menu_full'; end if;
    insert into menu_items (provider_id, section, name, description, price, image_path, is_available)
    values (p_provider, nullif(left(btrim(coalesce(p_data ->> 'section', '')), 40), ''), nm, ds, pr, ph, coalesce((p_data ->> 'available')::boolean, true))
    returning id into mid;
  else
    update menu_items set section = nullif(left(btrim(coalesce(p_data ->> 'section', '')), 40), ''), name = nm, description = ds, price = pr,
           image_path = ph, is_available = coalesce((p_data ->> 'available')::boolean, true)
     where id = p_id and provider_id = p_provider returning id into mid;
    if mid is null then raise exception 'item_not_found'; end if;
  end if;
  return mid;
end $$;

create or replace function public.sharm_menu_set_available(p_provider uuid, p_id uuid, p_on boolean) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_store' using errcode = '42501'; end if;
  update menu_items set is_available = coalesce(p_on, true) where id = p_id and provider_id = p_provider;
end $$;

-- الصنف اللي اتطلب قبل كده بيتخبّى بدل ما يتمسح، عشان الطلبات القديمة تفضل سليمة
create or replace function public.sharm_menu_delete(p_provider uuid, p_id uuid) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_store' using errcode = '42501'; end if;
  if exists (select 1 from order_items where menu_item_id = p_id) then
    update menu_items set is_available = false, section = null, sort = 9999 where id = p_id and provider_id = p_provider;
  else
    delete from menu_items where id = p_id and provider_id = p_provider;
  end if;
end $$;
grant execute on function public.sharm_menu_mine(uuid), public.sharm_menu_save(uuid, uuid, jsonb), public.sharm_menu_set_available(uuid, uuid, boolean), public.sharm_menu_delete(uuid, uuid) to anon, authenticated;

-- ───── لوحة المحل بقت بتشمل المطاعم والكافيهات ─────
create or replace function public.sharm_store_me() returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'email', auth.jwt() ->> 'email',
    'stores', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'kind', p.kind, 'name', p.name, 'status', p.status, 'is_available', p.is_available,
        'delivery_mode', p.delivery_mode, 'delivery_fee', p.delivery_fee, 'docs_due', docs_due(p.id),
        'menu', p.kind in ('restaurant', 'cafe'),
        'products', (select count(*) from provider_products pp where pp.provider_id = p.id) + (select count(*) from menu_items mi where mi.provider_id = p.id),
        'new_orders', (select count(*) from orders o where o.provider_id = p.id and o.status = 'new')
      ) order by p.created_at)
      from providers p
      where p.kind in ('supermarket','pharmacy','restaurant','cafe') and auth.jwt() ->> 'email' is not null
        and (is_admin() or lower(p.owner_email) = lower(auth.jwt() ->> 'email'))), '[]'::jsonb));
$$;

-- ───── الزبون ─────
-- p_kind = 'food' بيرجّع المطاعم والكافيهات اللي عندها منيو
create or replace function public.sharm_stores(p_kind text) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.name, 'kind', p.kind, 'is_available', p.is_available, 'lat', p.lat, 'lng', p.lng,
      'delivery_mode', p.delivery_mode, 'delivery_fee', p.delivery_fee,
      'products', (select count(*) from provider_products pp where pp.provider_id = p.id and pp.is_available)
                + (select count(*) from menu_items mi where mi.provider_id = p.id and mi.is_available)
    ) order by p.is_available desc, p.created_at), '[]'::jsonb)
  from providers p
  where (p.kind = p_kind or (p_kind = 'food' and p.kind in ('restaurant', 'cafe'))) and p.status = 'active' and not docs_due(p.id)
    and (exists (select 1 from provider_products pp where pp.provider_id = p.id and pp.is_available)
      or exists (select 1 from menu_items mi where mi.provider_id = p.id and mi.is_available));
$$;

create or replace function public.sharm_store_menu(p_provider uuid) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'store', jsonb_build_object('id', p.id, 'name', p.name, 'kind', p.kind, 'is_available', p.is_available,
                                'delivery_mode', p.delivery_mode, 'delivery_fee', p.delivery_fee, 'lat', p.lat, 'lng', p.lng),
    'categories', case when p.kind in ('restaurant', 'cafe') then
      (select coalesce(jsonb_agg(s.cat order by s.first_sort, s.sec), '[]'::jsonb) from (
        select coalesce(m.section, '') as sec, min(m.sort) as first_sort,
               jsonb_build_object('id', coalesce(m.section, ''), 'name', jsonb_build_object('ar', coalesce(m.section, '')),
                 'products', jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', m.id, 'name', m.name, 'desc', m.description, 'price', m.price, 'photo', m.image_path)) order by m.sort, m.created_at)) as cat
          from menu_items m where m.provider_id = p.id and m.is_available group by coalesce(m.section, '')) s)
    else
      (select coalesce(jsonb_agg(s.cat order by (s.cat ->> 'sort')::int), '[]'::jsonb) from (
        select jsonb_build_object('id', c.id, 'name', c.name, 'sort', c.sort,
          'products', jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
            'id', m.id, 'brand', m.brand, 'name', m.name, 'size', m.size, 'rx', nullif(m.needs_pharmacist, false),
            'price', pp.price, 'img', m.image_path)) order by m.brand ->> 'ar' nulls last, m.name ->> 'ar', m.size)) as cat
        from provider_products pp
        join master_products m on m.id = pp.product_id and m.is_active
        join categories c on c.id = m.category_id
        where pp.provider_id = p.id and pp.is_available
        group by c.id, c.name, c.sort) s) end)
  from providers p where p.id = p_provider and p.status = 'active';
$$;

-- الطلب: الأصناف من كتالوج المحل أو من منيو المطعم/الكافيه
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

  uid := guest_user(p_name, ph, p_lang, p_hotel, p_room);
  dlv := jsonb_strip_nulls(jsonb_build_object('hotel', nullif(btrim(coalesce(p_hotel, '')), ''), 'room', nullif(btrim(coalesce(p_room, '')), ''), 'lat', p_lat, 'lng', p_lng));
  insert into orders (service_code, city_id, customer_id, provider_id, status, delivery, items_total, delivery_fee, commission,
                      customer_name, customer_phone, notes, delivery_mode)
  values (svc, prov.city_id, uid, p_provider, 'new', dlv, total, fee, service_commission(svc, total),
          btrim(p_name), ph, nullif(btrim(coalesce(p_notes, '')), ''), prov.delivery_mode)
  returning id into oid;
  cd := upper(substr(replace(oid::text, '-', ''), 1, 6));
  update orders set code = cd where id = oid;
  insert into order_items (order_id, product_id, menu_item_id, title, qty, unit_price) select oid, product_id, menu_item_id, title, qty, price from _items;
  return jsonb_build_object('id', oid, 'code', cd, 'items_total', total, 'delivery_fee', fee, 'total', total + fee, 'delivery_mode', prov.delivery_mode);
end $$;
