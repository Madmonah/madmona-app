// Everything stored in the database that was still missing a language, written by hand in the chat:
//   i18n_misc.json                sign-up form labels and hints, required documents, provider blurbs, a service name,
//                                 items a cafe typed itself, provider names
//   i18n_place_descriptions.json  the 30 place descriptions, in every language
//   i18n_place_names.json         common-word place names (Pool bar, Beach...) translated; proper names kept in Latin letters
// Then every waiting job in sharm.translation_queue whose text now exists is closed, and jobs of deleted rows are removed.
// Writes sharm/data/_i18n_rest.sql. Safe to run again.
import { readFileSync, writeFileSync } from 'node:fs'
const D = 'E:/madmona-app/sharm/data/'
const q = (s) => s == null ? 'null' : "'" + String(s).replace(/'/g, "''") + "'"
const J = (f) => JSON.parse(readFileSync(D + f, 'utf8'))
const sql = ['begin;']

// 1. misc, keyed by the Arabic text
const misc = J('i18n_misc.json')
const mrows = []
for (const [tc, map] of Object.entries(misc)) {
  if (tc.startsWith('_')) continue
  for (const [ar, langs] of Object.entries(map)) for (const [l, v] of Object.entries(langs)) mrows.push(`(${q(tc)},${q(ar)},${q(l)},${q(v)})`)
}
sql.push(`create temp table _m (tc text, ar text, lang text, v text) on commit drop;\ninsert into _m values\n${mrows.join(',\n')};`)
for (const tc of Object.keys(misc).filter((k) => !k.startsWith('_'))) {
  const [t, c] = tc.split('.')
  // x.j || existing: a language that is already there is kept
  sql.push(`update sharm.${t} r set ${c} = x.j || r.${c} from (select r2.ctid as rid, jsonb_object_agg(m.lang, m.v) as j from sharm.${t} r2 join _m m on m.tc = ${q(tc)} and m.ar = r2.${c} ->> 'ar' group by r2.ctid) x where x.rid = r.ctid;`)
}

// 2. place descriptions
const pd = J('i18n_place_descriptions.json')
const drows = []
for (const [k, vals] of Object.entries(pd)) {
  if (k.startsWith('_')) continue
  if (vals.length < pd._order.length || vals.some((v) => !String(v || '').trim())) throw new Error('description incomplete: ' + k)
  const o = Object.fromEntries(pd._order.map((l, i) => [l, vals[i]]))
  if (vals[pd._order.length]) o.ar = vals[pd._order.length]
  drows.push(`(${q(k)},${q(JSON.stringify(o))}::jsonb)`)
}
sql.push(`create temp table _d (k text, j jsonb) on commit drop;\ninsert into _d values\n${drows.join(',\n')};
update sharm.places p set description = (coalesce(p.description, '{}'::jsonb) - 'default') || d.j, description_reviewed = true from _d d where p.id::text like d.k || '%';`)

// 3. place names
const pn = J('i18n_place_names.json')
const fix = Object.entries(pn.english_fix).map(([k, v]) => `(${q(k)},${q(v)})`).join(',')
const grows = []
const keys = { ...Object.fromEntries(Object.keys(pn.names).map((k) => [k, k])), ...pn.aliases }
for (const [alias, base] of Object.entries(keys)) {
  const vals = pn.names[base]
  if (!vals || vals.length !== pn._order.length) throw new Error('place name: ' + alias)
  vals.forEach((v, i) => grows.push(`(${q(alias)},${q(pn._order[i])},${q(v)})`))
}
sql.push(`create temp table _f (k text, en text) on commit drop;\ninsert into _f values ${fix};
-- a place whose only name is in Cyrillic or Arabic gets an English name; the Cyrillic one is kept as its Russian name
update sharm.places p set name = p.name || jsonb_build_object('en', f.en) || case when f.k ~ '[А-Яа-я]' then jsonb_build_object('ru', f.k) else '{}'::jsonb end
  from _f f where f.k in (p.name ->> 'en', p.name ->> 'default', p.name ->> 'ar') and coalesce(p.name ->> 'en', '') !~ '^[ -~]+$';
create temp table _g (k text, lang text, v text) on commit drop;\ninsert into _g values\n${grows.join(',\n')};
update sharm.places p set name = p.name || x.j from (
  select p2.id, jsonb_object_agg(g.lang, g.v) as j from sharm.places p2 join _g g on g.k = lower(btrim(coalesce(p2.name ->> 'en', p2.name ->> 'default'))) group by p2.id) x where x.id = p.id;
-- proper names: the Latin name in every language that is still missing
update sharm.places p set name = p.name || (select jsonb_object_agg(l.code, coalesce(p.name ->> 'en', p.name ->> 'default')) from sharm.languages l where l.is_active and not p.name ? l.code)
 where coalesce(p.name ->> 'en', p.name ->> 'default') ~ '[A-Za-z0-9]' and exists (select 1 from sharm.languages l where l.is_active and not p.name ? l.code);`)

// 4. close what is now answered, drop jobs of rows that no longer exist
sql.push(`do $$
declare r record; pk text;
begin
  for r in select distinct table_name, column_name from sharm.translation_queue where status = 'pending' loop
    select a.attname into pk from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey)
     where i.indrelid = format('sharm.%I', r.table_name)::regclass and i.indisprimary limit 1;
    execute format('delete from sharm.translation_queue j where j.table_name = %L and not exists (select 1 from sharm.%I t where t.%I::text = j.row_key)', r.table_name, r.table_name, pk);
    execute format('update sharm.translation_queue j set status = ''done'', provider = ''claude-chat'', translated_text = t.%I ->> j.target_lang, error = null, updated_at = now()
                      from sharm.%I t where j.table_name = %L and j.column_name = %L and j.status = ''pending'' and j.row_key = t.%I::text and coalesce(t.%I ->> j.target_lang, '''') <> ''''',
                   r.column_name, r.table_name, r.table_name, r.column_name, pk, r.column_name);
  end loop;
end $$;
commit;
select 'queue jobs still waiting' as what, coalesce((select string_agg(x, ' | ') from (select table_name || '.' || column_name || ':' || count(*) as x from sharm.translation_queue where status = 'pending' group by table_name, column_name) s), '0') as n
union all select 'places', count(*)::text from sharm.places
union all select 'places with a name in all 10 languages', count(*)::text from sharm.places p where (select count(*) from sharm.languages l where l.is_active and coalesce(p.name ->> l.code, '') <> '') = 10
union all select 'places still without a Latin name', coalesce(string_agg(p.name ->> 'ar', ' | '), '-') from sharm.places p where coalesce(p.name ->> 'en', p.name ->> 'default', '') !~ '[A-Za-z0-9]'
union all select 'descriptions in all 10 languages', count(*)::text || ' of ' || (select count(*) from sharm.places where description is not null and description <> '{}'::jsonb) from sharm.places p where (select count(*) from sharm.languages l where l.is_active and coalesce(p.description ->> l.code, '') <> '') = 10
union all select 'sign-up fields in all 10', count(*)::text || ' of ' || (select count(*) from sharm.signup_fields) from sharm.signup_fields f where (select count(*) from sharm.languages l where l.is_active and f.label ? l.code) = 10
union all select 'documents in all 10', count(*)::text || ' of ' || (select count(*) from sharm.document_requirements) from sharm.document_requirements f where (select count(*) from sharm.languages l where l.is_active and f.name ? l.code) = 10
union all select 'provider kinds (name+blurb) in all 10', count(*)::text || ' of ' || (select count(*) from sharm.provider_kinds) from sharm.provider_kinds f where (select count(*) from sharm.languages l where l.is_active and f.name ? l.code and f.blurb ? l.code) = 10
union all select 'services in all 10', count(*)::text || ' of ' || (select count(*) from sharm.services) from sharm.services f where (select count(*) from sharm.languages l where l.is_active and f.name ? l.code) = 10
union all select 'real menu items in all 10', count(*)::text || ' of ' || (select count(*) from sharm.menu_items) from sharm.menu_items f where (select count(*) from sharm.languages l where l.is_active and f.name ? l.code) = 10
union all select 'menu items missing a language', coalesce(string_agg(distinct f.name ->> 'ar', ' | '), '-') from sharm.menu_items f where (select count(*) from sharm.languages l where l.is_active and f.name ? l.code) < 10
union all select 'sign-up options', coalesce((select left(string_agg(distinct options::text, ' ~ '), 600) from sharm.signup_fields where options is not null), '-')
union all select 'hint/label fields missing', coalesce((select string_agg(distinct coalesce(f.hint ->> 'ar', f.label ->> 'ar'), ' | ') from sharm.signup_fields f where (f.hint is not null and not f.hint ? 'es') or not f.label ? 'es'), '-');
`)
writeFileSync(D + '_i18n_rest.sql', sql.join('\n'))
console.log('misc rows:', mrows.length, '| descriptions:', drows.length, '| generic place names:', Object.keys(keys).length)
