-- مسح كل كائنات المشروع القديم من public (بموافقة محمد ٢٥ ديسمبر ٢٠٢٦).
-- إضافات النظام (pg_net, pg_trgm) وقسم sharm مش بيتلمسوا.
do $$
declare r record;
begin
  perform set_config('search_path', 'public', true);

  for r in
    select n.nspname, c.relname, c.relkind
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('v','m')
      and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
  loop
    execute format('drop %s if exists %I.%I cascade',
      case r.relkind when 'm' then 'materialized view' else 'view' end, r.nspname, r.relname);
  end loop;

  for r in
    select n.nspname, c.relname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r','p')
      and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
  loop
    execute format('drop table if exists %I.%I cascade', r.nspname, r.relname);
  end loop;

  for r in
    select p.oid::regprocedure::text as sig, p.prokind
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    execute format('drop %s if exists %s cascade',
      case r.prokind when 'p' then 'procedure' when 'a' then 'aggregate' else 'function' end, r.sig);
  end loop;

  for r in
    select n.nspname, c.relname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'S'
      and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
  loop
    execute format('drop sequence if exists %I.%I cascade', r.nspname, r.relname);
  end loop;

  for r in
    select n.nspname, t.typname
    from pg_type t join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typtype in ('e','d')
      and not exists (select 1 from pg_depend d where d.objid = t.oid and d.deptype = 'e')
  loop
    execute format('drop type if exists %I.%I cascade', r.nspname, r.typname);
  end loop;
end $$;
