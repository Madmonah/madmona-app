-- صفحة المحل للزبون بقت بترجّع طريقة التوصيل وسعره.
create or replace function public.sharm_store_menu(p_provider uuid) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'store', jsonb_build_object('id', p.id, 'name', p.name, 'kind', p.kind, 'is_available', p.is_available,
                                'delivery_mode', p.delivery_mode, 'delivery_fee', p.delivery_fee, 'lat', p.lat, 'lng', p.lng),
    'categories', (select coalesce(jsonb_agg(s.cat order by (s.cat ->> 'sort')::int), '[]'::jsonb) from (
      select jsonb_build_object('id', c.id, 'name', c.name, 'sort', c.sort,
        'products', jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
          'id', m.id, 'brand', m.brand, 'name', m.name, 'size', m.size, 'rx', nullif(m.needs_pharmacist, false),
          'price', pp.price, 'img', m.image_path)) order by m.brand ->> 'ar' nulls last, m.name ->> 'ar', m.size)) as cat
      from provider_products pp
      join master_products m on m.id = pp.product_id and m.is_active
      join categories c on c.id = m.category_id
      where pp.provider_id = p.id and pp.is_available
      group by c.id, c.name, c.sort) s))
  from providers p where p.id = p_provider and p.status = 'active';
$$;
