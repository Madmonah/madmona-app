-- 038: أصناف جاهزة للمطاعم بأنواعها (فاست فود، أكل شرقي، مشويات، أسماك، مقبلات وسلطات) جنب تمبلت الكافيه.
-- كل قسم تابع لنوع مطبخ، وصاحب المكان يختار النوع ويكتب السعر بس. الأصناف نفسها في 038b (متولّد من ملفات json).

create table if not exists sharm.menu_groups (
  code text primary key,
  name text not null,            -- بالعربي بس: بيظهر لصاحب المكان في لوحته
  sort int not null default 0
);
alter table sharm.menu_groups enable row level security;
alter table sharm.menu_sections add column if not exists grp text references sharm.menu_groups(code);
-- اسم القسم بالعربي هو اللي بيربط صنف المنيو بترجمة القسم، فلازم مايتكررش
create unique index if not exists menu_sections_ar on sharm.menu_sections ((name ->> 'ar'));

create or replace function public.sharm_menu_template(p_provider uuid) returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not my_provider(p_provider) then raise exception 'not_your_store' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('code', s.code, 'name', s.name, 'group', coalesce(g.code, 'other'), 'group_name', coalesce(g.name, 'أصناف تانية'),
      'items', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name,
                   'price', case when mi.is_available or mi.section is not null then mi.price end,
                   'available', coalesce(mi.is_available, false)) order by t.sort), '[]'::jsonb)
                  from menu_templates t left join menu_items mi on mi.template_id = t.id and mi.provider_id = p_provider
                 where t.section_code = s.code and t.is_active)) order by coalesce(g.sort, 9999), s.sort), '[]'::jsonb)
            from menu_sections s left join menu_groups g on g.code = s.grp);
end $$;
