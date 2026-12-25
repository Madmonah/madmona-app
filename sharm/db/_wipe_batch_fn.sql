do $$ declare r record; begin
perform set_config('search_path','public',true);
for r in select p.oid::regprocedure::text as sig, p.prokind from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and not exists (select 1 from pg_depend d where d.objid=p.oid and d.deptype='e') limit 150 loop
execute format('drop %s if exists %s cascade', case r.prokind when 'p' then 'procedure' when 'a' then 'aggregate' else 'function' end, r.sig);
end loop; end $$;