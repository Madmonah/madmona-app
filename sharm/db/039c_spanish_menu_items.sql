-- 039c: بعد تحديث التمبلت (038b): الأصناف اللي أصحاب الأماكن اختاروها من الجاهز ولسه باسمها العربي الأصلي تاخد الاسم الإسباني.
update sharm.menu_items mi set name = mi.name || jsonb_build_object('es', t.name ->> 'es')
  from sharm.menu_templates t where t.id = mi.template_id and mi.name ->> 'ar' = t.name ->> 'ar' and t.name ? 'es' and not (mi.name ? 'es');
