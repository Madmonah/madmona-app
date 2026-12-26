-- 036: تمبلت منيو الكافيه الجاهز (زي كتالوج السوبرماركت).
-- صاحب الكافيه يلاقي الأصناف المعروفة جاهزة (قهوة، مشروبات ساخنة وباردة، عصائر، حلويات...) ومترجمة بالـ9 لغات،
-- يكتب السعر بس والصنف يظهر في المنيو. بعدها يقدر يعدّل الاسم والوصف والصورة، ويضيف أصناف من عنده زي الأول.
-- الأصناف نفسها في 036b_cafe_template_seed.sql (متولّد من sharm/data/cafe_template.json).

create table if not exists sharm.menu_sections (
  code text primary key,
  name jsonb not null,           -- name.ar هو اللي بيتخزن في menu_items.section
  sort int not null default 0
);
create table if not exists sharm.menu_templates (
  id uuid primary key default gen_random_uuid(),
  section_code text not null references sharm.menu_sections(code) on delete cascade,
  name jsonb not null,
  sort int not null default 0,
  is_active boolean not null default true,
  unique (section_code, sort)
);
alter table sharm.menu_sections enable row level security;
alter table sharm.menu_templates enable row level security;
alter table sharm.menu_items add column if not exists template_id uuid references sharm.menu_templates(id) on delete set null;
create unique index if not exists menu_items_template on sharm.menu_items (provider_id, template_id) where template_id is not null;

-- ───── صاحب المكان: الأصناف الجاهزة ─────
create or replace function public.sharm_menu_template(p_provider uuid) returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_store' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('code', s.code, 'name', s.name,
      'items', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name,
                   'price', case when mi.is_available or mi.section is not null then mi.price end,
                   'available', coalesce(mi.is_available, false)) order by t.sort), '[]'::jsonb)
                  from menu_templates t left join menu_items mi on mi.template_id = t.id and mi.provider_id = p_provider
                 where t.section_code = s.code and t.is_active)) order by s.sort), '[]'::jsonb)
            from menu_sections s);
end $$;

-- يكتب السعر: الصنف يدخل المنيو باسمه المترجم. يمسح السعر: يتشال (أو يتخبّى لو اتطلب قبل كده).
create or replace function public.sharm_menu_template_set(p_provider uuid, p_template uuid, p_price numeric, p_available boolean default true) returns void
language plpgsql security definer set search_path = sharm as $$
declare t menu_templates; sec text; mid uuid;
begin
  if not my_provider(p_provider) then raise exception 'not_your_store' using errcode = '42501'; end if;
  if not exists (select 1 from providers where id = p_provider and kind in ('restaurant', 'cafe')) then raise exception 'not_a_menu_place'; end if;
  select * into t from menu_templates where id = p_template and is_active;
  if not found then raise exception 'item_not_found'; end if;
  select id into mid from menu_items where provider_id = p_provider and template_id = p_template;
  if p_price is null or p_price <= 0 then
    if mid is not null then perform public.sharm_menu_delete(p_provider, mid); end if;
    return;
  end if;
  select name ->> 'ar' into sec from menu_sections where code = t.section_code;
  if mid is null then
    insert into menu_items (provider_id, template_id, section, name, price, is_available, sort)
    values (p_provider, p_template, sec, t.name, round(p_price, 2), coalesce(p_available, true), t.sort);
  else
    -- الاسم والوصف والصورة اللي عدّلهم بيفضلوا زي ما هم
    update menu_items set price = round(p_price, 2), is_available = coalesce(p_available, true),
           section = coalesce(section, sec), sort = case when sort = 9999 then t.sort else sort end where id = mid;
  end if;
end $$;
grant execute on function public.sharm_menu_template(uuid), public.sharm_menu_template_set(uuid, uuid, numeric, boolean) to anon, authenticated;

-- التعديل: لو الاسم العربي ما اتغيرش، ترجمات الصنف الجاهز بتفضل
create or replace function public.sharm_menu_save(p_provider uuid, p_id uuid, p_data jsonb) returns uuid
language plpgsql security definer set search_path = sharm as $$
declare nm jsonb; ds jsonb; pr numeric; mid uuid; old menu_items; ar text := btrim(coalesce(p_data ->> 'name', '')); en text := btrim(coalesce(p_data ->> 'name_en', ''));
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
    select * into old from menu_items where id = p_id and provider_id = p_provider;
    if not found then raise exception 'item_not_found'; end if;
    if old.name ->> 'ar' = nm ->> 'ar' then
      nm := old.name || nm;
      if en = '' and not (old.name ? 'ru') then nm := nm - 'en'; end if;   -- مسح الإنجليزي من صنف مكتوب بإيده
    end if;
    update menu_items set section = nullif(left(btrim(coalesce(p_data ->> 'section', '')), 40), ''), name = nm, description = ds, price = pr,
           image_path = ph, is_available = coalesce((p_data ->> 'available')::boolean, true), sort = case when sort = 9999 then 0 else sort end
     where id = p_id returning id into mid;
  end if;
  return mid;
end $$;

-- الزبون: اسم القسم بلغته لو القسم من الأقسام الجاهزة، والأقسام بترتيبها المعروف
create or replace function public.sharm_store_menu(p_provider uuid) returns jsonb
language sql stable security definer set search_path = sharm as $$
  select jsonb_build_object(
    'store', jsonb_build_object('id', p.id, 'name', p.name, 'kind', p.kind, 'is_available', p.is_available,
                                'delivery_mode', p.delivery_mode, 'delivery_fee', p.delivery_fee, 'lat', p.lat, 'lng', p.lng),
    'categories', case when p.kind in ('restaurant', 'cafe') then
      (select coalesce(jsonb_agg(s.cat order by s.sec_sort, s.first_sort, s.sec), '[]'::jsonb) from (
        select coalesce(m.section, '') as sec, min(m.sort) as first_sort,
               coalesce((select ms.sort from menu_sections ms where ms.name ->> 'ar' = coalesce(m.section, '')), 500) as sec_sort,
               jsonb_build_object('id', coalesce(m.section, ''),
                 'name', coalesce((select ms.name from menu_sections ms where ms.name ->> 'ar' = coalesce(m.section, '')), jsonb_build_object('ar', coalesce(m.section, ''))),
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
