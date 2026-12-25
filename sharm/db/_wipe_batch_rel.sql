do $$ declare r record; begin
for r in select n.nspname, c.relname, c.relkind from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('v','m','r','p') and not exists (select 1 from pg_depend d where d.objid=c.oid and d.deptype='e') order by (c.relkind in ('v','m')) desc limit 20 loop
execute format('drop %s if exists %I.%I cascade', case r.relkind when 'm' then 'materialized view' when 'v' then 'view' else 'table' end, r.nspname, r.relname);
end loop; end $$;