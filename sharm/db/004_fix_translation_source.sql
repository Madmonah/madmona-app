-- إصلاح: النص الأصلي هو اللغة اللي كتبها بني آدم، مش أي ترجمة آلية اتكتبت بعد كده.
-- (قبل الإصلاح: أول ما الترجمة العربي تتكتب، المحرك كان بيعتبرها المصدر ويعيد ترجمة الباقي منها.)
create or replace function sharm.enqueue_translations() returns trigger
language plpgsql security definer set search_path = sharm as $$
declare
  rk text := to_jsonb(new) ->> tg_argv[0];
  col text; j jsonb; src_lang text; src text; l record; i int;
begin
  for i in 1 .. tg_nargs - 1 loop
    col := tg_argv[i];
    j := to_jsonb(new) -> col;
    if j is null or jsonb_typeof(j) <> 'object' then continue; end if;
    -- المصدر = لغة موجودة ومالهاش مهمة ترجمة (يعني مكتوبة يدوي). الأولوية: عربي، إنجليزي، أي لغة تانية.
    select k into src_lang
      from jsonb_object_keys(j) k
     where k <> 'default'
       and not exists (select 1 from translation_queue t
                        where t.table_name = tg_table_name and t.row_key = rk
                          and t.column_name = col and t.target_lang = k)
     order by (k = 'ar') desc, (k = 'en') desc, k
     limit 1;
    if src_lang is null then
      if j ? 'default' then src_lang := 'default'; else continue; end if;
    end if;
    src := j ->> src_lang;
    if src is null or btrim(src) = '' then continue; end if;
    for l in select code from languages where is_active loop
      if l.code = src_lang then continue; end if;
      if j ? l.code then
        update translation_queue
           set source_text = src, source_lang = src_lang, status = 'pending', updated_at = now()
         where table_name = tg_table_name and row_key = rk and column_name = col
           and target_lang = l.code and source_text is distinct from src;
        continue;
      end if;
      insert into translation_queue (table_name, row_key, column_name, source_lang, target_lang, source_text)
      values (tg_table_name, rk, col, src_lang, l.code, src)
      on conflict (table_name, row_key, column_name, target_lang) do update
        set source_text = excluded.source_text, source_lang = excluded.source_lang,
            status = 'pending', translated_text = null, updated_at = now()
        where translation_queue.source_text is distinct from excluded.source_text;
    end loop;
  end loop;
  return new;
end $$;

-- الوصف ما يتعرضش للناس غير بعد مراجعة (فيه نصوص مسحوبة عبارة عن تعليقات مش وصف)
alter table sharm.places add column if not exists description_reviewed boolean not null default false;

-- إعادة حساب الطابور بالمصدر الصح
select sharm.reenqueue_all();
