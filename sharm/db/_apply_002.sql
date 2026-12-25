begin;
-- محرك الترجمة: أي نص يتضاف أو يتعدل في أي جدول متعدد اللغات يدخل طابور الترجمة لوحده
-- لكل لغة شغالة وناقصة. ولما لغة جديدة تتضاف، كل المحتوى يدخل الطابور ليها.
-- المترجم نفسه (أي مزوّد) بيقرا من الطابور ويرجّع النص بـ apply_translation.

create table sharm.translation_queue (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_key text not null,
  column_name text not null,
  source_lang text not null,
  target_lang text not null references sharm.languages(code),
  source_text text not null,
  translated_text text,
  status text not null default 'pending' check (status in ('pending','done','failed','skipped')),
  provider text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (table_name, row_key, column_name, target_lang)
);
create index translation_queue_pending on sharm.translation_queue (status, target_lang) where status = 'pending';
alter table sharm.translation_queue enable row level security;

create function sharm.enqueue_translations() returns trigger
language plpgsql security definer set search_path = sharm as $$
declare
  pk text := tg_argv[0];
  rk text := to_jsonb(new) ->> tg_argv[0];
  col text; j jsonb; src_lang text; src text; l record; i int;
begin
  for i in 1 .. tg_nargs - 1 loop
    col := tg_argv[i];
    j := to_jsonb(new) -> col;
    if j is null or jsonb_typeof(j) <> 'object' then continue; end if;
    src_lang := case when j ? 'ar' then 'ar' when j ? 'en' then 'en'
                     else (select k from jsonb_object_keys(j) k where k <> 'default' limit 1) end;
    if src_lang is null then
      if j ? 'default' then src_lang := 'default'; else continue; end if;
    end if;
    src := j ->> src_lang;
    if src is null or btrim(src) = '' then continue; end if;
    for l in select code from languages where is_active loop
      if l.code = src_lang then continue; end if;
      if j ? l.code then
        -- الترجمة موجودة: لو كانت ترجمة آلية والنص الأصلي اتغير، ترجع الطابور. الترجمة اليدوية ما بتتلمسش.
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

create function sharm.apply_translation(p_id bigint, p_text text, p_provider text default null) returns void
language plpgsql security definer set search_path = sharm as $$
declare q translation_queue; pkcol text;
begin
  select * into q from translation_queue where id = p_id;
  if not found then raise exception 'translation job % not found', p_id; end if;
  select a.attname into pkcol
    from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey)
   where i.indrelid = format('sharm.%I', q.table_name)::regclass and i.indisprimary limit 1;
  execute format('update sharm.%I set %I = coalesce(%I, ''{}''::jsonb) || jsonb_build_object($1, $2) where %I::text = $3',
                 q.table_name, q.column_name, q.column_name, pkcol)
    using q.target_lang, p_text, q.row_key;
  update translation_queue
     set translated_text = p_text, status = 'done', provider = p_provider, error = null, updated_at = now()
   where id = p_id;
end $$;

create trigger translate_places after insert or update of name, description on sharm.places
  for each row execute function sharm.enqueue_translations('id', 'name', 'description');
create trigger translate_place_categories after insert or update of name on sharm.place_categories
  for each row execute function sharm.enqueue_translations('code', 'name');
create trigger translate_services after insert or update of name on sharm.services
  for each row execute function sharm.enqueue_translations('code', 'name');
create trigger translate_categories after insert or update of name on sharm.categories
  for each row execute function sharm.enqueue_translations('id', 'name');
create trigger translate_master_products after insert or update of name on sharm.master_products
  for each row execute function sharm.enqueue_translations('id', 'name');
create trigger translate_menu_items after insert or update of name, description on sharm.menu_items
  for each row execute function sharm.enqueue_translations('id', 'name', 'description');
create trigger translate_experiences after insert or update of name, description on sharm.experiences
  for each row execute function sharm.enqueue_translations('id', 'name', 'description');
create trigger translate_guide_cards after insert or update of title, body on sharm.guide_cards
  for each row execute function sharm.enqueue_translations('id', 'title', 'body');
create trigger translate_document_requirements after insert or update of name on sharm.document_requirements
  for each row execute function sharm.enqueue_translations('id', 'name');
create trigger translate_cities after insert or update of name on sharm.cities
  for each row execute function sharm.enqueue_translations('id', 'name');

-- يدخّل كل المحتوى الموجود في الطابور (بيتنده أول مرة، ومع أي لغة جديدة)
create function sharm.reenqueue_all() returns void
language plpgsql security definer set search_path = sharm as $$
begin
  update places set name = name;
  update place_categories set name = name;
  update services set name = name;
  update categories set name = name;
  update master_products set name = name;
  update menu_items set name = name;
  update experiences set name = name;
  update guide_cards set title = title;
  update document_requirements set name = name;
  update cities set name = name;
end $$;

create function sharm.languages_changed() returns trigger
language plpgsql security definer set search_path = sharm as $$
begin
  perform reenqueue_all();
  return null;
end $$;
create trigger languages_reenqueue after insert or update of is_active on sharm.languages
  for each statement execute function sharm.languages_changed();

revoke all on function sharm.apply_translation(bigint, text, text) from public;
revoke all on function sharm.reenqueue_all() from public;

select sharm.reenqueue_all();

commit;
