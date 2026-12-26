-- 033: متابعة الأدمن.
--  (1) سجل حركة: أي مقدم خدمة أو زبون أو مسوّق جديد، أي طلب أو مشوار أو حجز جديد، وأي تغيير في حالته.
--  (2) إشعار على موبايل الأدمن بكل حركة (Web Push)، بنفس طريقة إشعارات المحل والسواق.
--  (3) الترافيك: زيارات الموقع من غير أي خدمة خارجية (زوار وصفحات ومصادر ولغات)، وعدد الموجودين دلوقتي.
-- حسابات وأرقام الاختبار (e2e-…@madmona-test.invalid و +7900555…) ما بتتسجلش في الحركة.

-- ───── (1) سجل الحركة ─────
create table if not exists sharm.admin_events (
  id bigserial primary key,
  kind text not null,            -- provider_new, customer_new, referrer_new, listing_new, order_new, order_status, ride_new, ride_status, rental_new, rental_status
  ref uuid not null,
  status text,
  created_at timestamptz not null default now(),
  notified_at timestamptz
);
create index if not exists admin_events_new on sharm.admin_events (id) where notified_at is null;
alter table sharm.admin_events enable row level security;

create or replace function sharm.tg_admin_event() returns trigger
language plpgsql security definer set search_path = sharm as $$
declare k text := tg_argv[0]; j jsonb := to_jsonb(new);
begin
  if coalesce(j ->> 'customer_phone', j ->> 'phone', '') like '+7900555%'
     or coalesce(j ->> 'owner_email', '') like 'e2e-%@madmona-test.invalid'
     or (j ->> 'provider_id' is not null and exists (select 1 from providers p where p.id = (j ->> 'provider_id')::uuid and p.owner_email like 'e2e-%@madmona-test.invalid'))
     or (j ->> 'driver_id' is not null and exists (select 1 from providers p where p.id = (j ->> 'driver_id')::uuid and p.owner_email like 'e2e-%@madmona-test.invalid')) then
    return new;
  end if;
  -- مشوار توصيل الطلب بيتحسب مع الطلب نفسه
  if k = 'ride' and j ->> 'order_id' is not null then return new; end if;
  if tg_op = 'INSERT' then
    insert into admin_events (kind, ref) values (k || '_new', new.id);
  elsif j ->> 'status' is distinct from to_jsonb(old) ->> 'status' then
    insert into admin_events (kind, ref, status) values (k || '_status', new.id, j ->> 'status');
  end if;
  return new;
end $$;

drop trigger if exists admin_event on sharm.providers;
create trigger admin_event after insert on sharm.providers for each row execute function sharm.tg_admin_event('provider');
drop trigger if exists admin_event on sharm.users;
create trigger admin_event after insert on sharm.users for each row execute function sharm.tg_admin_event('customer');
drop trigger if exists admin_event on sharm.referrers;
create trigger admin_event after insert on sharm.referrers for each row execute function sharm.tg_admin_event('referrer');
drop trigger if exists admin_event on sharm.listings;
create trigger admin_event after insert on sharm.listings for each row execute function sharm.tg_admin_event('listing');
drop trigger if exists admin_event on sharm.orders;
create trigger admin_event after insert or update of status on sharm.orders for each row execute function sharm.tg_admin_event('order');
drop trigger if exists admin_event on sharm.rides;
create trigger admin_event after insert or update of status on sharm.rides for each row execute function sharm.tg_admin_event('ride');
drop trigger if exists admin_event on sharm.rental_bookings;
create trigger admin_event after insert or update of status on sharm.rental_bookings for each row execute function sharm.tg_admin_event('rental');

-- نص الحركة بيتبني وقت القراءة من الصف نفسه (الكود والسعر بيتحطوا بعد الإدخال)
create or replace function sharm.event_text(k text, p_ref uuid, st text) returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
declare j jsonb; lbl text; dest text;
begin
  if k = 'provider_new' then
    select to_jsonb(p) into j from providers p where id = p_ref;
    if j is null then return null; end if;
    return jsonb_build_object('title', 'مقدم خدمة جديد: ' || coalesce(j #>> '{name,ar}', j #>> '{name,en}', ''),
      'body', concat_ws(' · ', j ->> 'kind', j ->> 'phone', j ->> 'owner_email'));
  elsif k = 'customer_new' then
    select to_jsonb(u) into j from users u where id = p_ref;
    if j is null then return null; end if;
    return jsonb_build_object('title', 'زبون جديد: ' || coalesce(j ->> 'name', ''), 'body', concat_ws(' · ', j ->> 'phone', j ->> 'lang'));
  elsif k = 'referrer_new' then
    select to_jsonb(r) into j from referrers r where id = p_ref;
    if j is null then return null; end if;
    return jsonb_build_object('title', 'مسوّق جديد في شير واكسب: ' || coalesce(j ->> 'name', ''), 'body', concat_ws(' · ', j ->> 'phone', j ->> 'code'));
  elsif k = 'listing_new' then
    select to_jsonb(l) into j from listings l where id = p_ref;
    if j is null then return null; end if;
    return jsonb_build_object('title', 'عرض جديد: ' || coalesce(j ->> 'title', ''),
      'body', concat_ws(' · ', j ->> 'type', (select name ->> 'ar' from providers where id = (j ->> 'provider_id')::uuid)));
  elsif k like 'order%' then
    select to_jsonb(o) into j from orders o where id = p_ref;
    if j is null then return null; end if;
    select value into lbl from translations where key = 'st_' || st and language_code = 'ar';
    return jsonb_build_object(
      'title', case when k = 'order_new' then 'طلب جديد #' || coalesce(j ->> 'code', '') || ' · ' || ((j ->> 'items_total')::numeric + (j ->> 'delivery_fee')::numeric)::text || ' ج'
                    else 'طلب #' || coalesce(j ->> 'code', '') || ': ' || coalesce(lbl, st) end,
      'body', concat_ws(' · ', j ->> 'customer_name', j ->> 'customer_phone', (select name ->> 'ar' from providers where id = (j ->> 'provider_id')::uuid)));
  elsif k like 'ride%' then
    select to_jsonb(r) into j from rides r where id = p_ref;
    if j is null then return null; end if;
    select value into lbl from translations where key = 'rs_' || st and language_code = 'ar';
    dest := case when jsonb_typeof(j #> '{dropoff,name}') = 'string' then j #>> '{dropoff,name}' else coalesce(j #>> '{dropoff,name,ar}', j #>> '{dropoff,name,en}') end;
    return jsonb_build_object(
      'title', case when k = 'ride_new' then 'مشوار جديد #' || coalesce(j ->> 'code', '') || ' · ' || coalesce(j ->> 'offered_fare', '') || ' ' || coalesce(j ->> 'currency', '')
                    else 'مشوار #' || coalesce(j ->> 'code', '') || ': ' || coalesce(lbl, st) end,
      'body', concat_ws(' · ', j ->> 'customer_name', j ->> 'customer_phone', 'إلى ' || dest, (select 'السواق ' || (name ->> 'ar') from providers where id = (j ->> 'driver_id')::uuid)));
  elsif k like 'rental%' then
    select to_jsonb(b) into j from rental_bookings b where id = p_ref;
    if j is null then return null; end if;
    select value into lbl from translations where key = 'bs_' || st and language_code = 'ar';
    return jsonb_build_object(
      'title', case when k = 'rental_new' then 'حجز جديد #' || coalesce(j ->> 'code', '') || ' · ' || coalesce(j ->> 'total', '') || ' ' || coalesce(j ->> 'currency', '')
                    else 'حجز #' || coalesce(j ->> 'code', '') || ': ' || coalesce(lbl, st) end,
      'body', concat_ws(' · ', j ->> 'title', j ->> 'customer_name', j ->> 'customer_phone'));
  end if;
  return null;
end $$;

create or replace function public.sharm_admin_activity(p_limit int default 40) returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(x order by (x ->> 'id')::bigint desc), '[]'::jsonb) from (
    select event_text(e.kind, e.ref, e.status) || jsonb_build_object('id', e.id, 'kind', e.kind, 'at', e.created_at) as x
      from (select * from admin_events order by id desc limit least(greatest(p_limit, 1), 200)) e) s where x is not null);
end $$;

-- ───── (2) إشعارات موبايل الأدمن ─────
create table if not exists sharm.admin_push (
  endpoint text primary key, email text not null, p256dh text not null, auth text not null, created_at timestamptz not null default now()
);
alter table sharm.admin_push enable row level security;

create or replace function public.sharm_admin_push_subscribe(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = sharm as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if coalesce(p_endpoint, '') !~ '^https://' or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then raise exception 'bad_subscription'; end if;
  insert into admin_push (endpoint, email, p256dh, auth) values (p_endpoint, lower(auth.jwt() ->> 'email'), p_p256dh, p_auth)
  on conflict (endpoint) do update set email = excluded.email, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

create or replace function public.sharm_admin_push_remove(p_endpoint text) returns void
language sql security definer set search_path = sharm as $$ delete from admin_push where endpoint = p_endpoint $$;

-- السيرفر بياخد الحركات اللي لسه ما اتبعتش (كل حركة مرة واحدة) ومعاها موبايلات الأدمن
create or replace function public.sharm_push_claim_admin() returns jsonb
language plpgsql security definer set search_path = sharm as $$
declare ev jsonb;
begin
  update admin_events set notified_at = now() where notified_at is null and created_at <= now() - interval '2 hours';
  with got as (
    update admin_events e set notified_at = now()
     where e.id in (select id from admin_events where notified_at is null order by id limit 8 for update skip locked)
    returning e.id, e.kind, e.ref, e.status)
  select coalesce(jsonb_agg(t order by gid), '[]'::jsonb) into ev
    from (select g.id as gid, event_text(g.kind, g.ref, g.status) || jsonb_build_object('id', g.id) as t from got g) s where t is not null;
  return jsonb_build_object('events', ev,
    'subs', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth)), '[]'::jsonb) from admin_push));
end $$;

revoke execute on function public.sharm_push_claim_admin(), public.sharm_admin_push_remove(text) from public, anon, authenticated;
grant execute on function public.sharm_push_claim_admin(), public.sharm_admin_push_remove(text) to service_role;
grant execute on function public.sharm_admin_activity(int), public.sharm_admin_push_subscribe(text, text, text) to anon, authenticated;

-- ───── (3) الترافيك ─────
create table if not exists sharm.visits (
  day date not null,
  device text not null,
  path text not null,
  lang text,
  source text,
  hits int not null default 1,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  primary key (day, device, path)
);
create index if not exists visits_last on sharm.visits (last_at desc);
alter table sharm.visits enable row level security;

create or replace function public.sharm_hit(p_path text, p_device text, p_lang text, p_source text) returns void
language plpgsql security definer set search_path = sharm as $$
declare pth text;
begin
  if coalesce(p_device, '') !~ '^[A-Za-z0-9-]{16,64}$' or coalesce(p_path, '') !~ '^/' then return; end if;
  pth := left(regexp_replace(split_part(p_path, '?', 1), '^/place/.*$', '/place'), 40);
  insert into visits (day, device, path, lang, source)
  values ((now() at time zone 'Africa/Cairo')::date, p_device, pth, left(coalesce(p_lang, ''), 5), left(lower(coalesce(nullif(btrim(p_source), ''), 'direct')), 60))
  on conflict (day, device, path) do update set hits = least(visits.hits + 1, 500), last_at = now();
end $$;
grant execute on function public.sharm_hit(text, text, text, text) to anon, authenticated;

create or replace function public.sharm_admin_traffic() returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
declare today date := (now() at time zone 'Africa/Cairo')::date;
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return jsonb_build_object(
    'online', (select count(distinct device) from visits where last_at > now() - interval '5 minutes'),
    'today', (select jsonb_build_object('visitors', count(distinct device), 'views', coalesce(sum(hits), 0)) from visits where day = today),
    'yesterday', (select jsonb_build_object('visitors', count(distinct device), 'views', coalesce(sum(hits), 0)) from visits where day = today - 1),
    'd7', (select jsonb_build_object('visitors', count(distinct device), 'views', coalesce(sum(hits), 0)) from visits where day > today - 7),
    'd30', (select jsonb_build_object('visitors', count(distinct device), 'views', coalesce(sum(hits), 0)) from visits where day > today - 30),
    'days', (select jsonb_agg(jsonb_build_object('d', to_char(g, 'DD/MM'), 'v', (select count(distinct device) from visits where day = g::date), 'h', (select coalesce(sum(hits), 0) from visits where day = g::date)) order by g)
               from generate_series(today - 13, today, interval '1 day') g),
    'pages', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select jsonb_build_object('path', path, 'visitors', count(distinct device), 'views', sum(hits)) as x from visits where day > today - 7 group by path order by count(distinct device) desc, sum(hits) desc limit 10) s),
    'sources', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select jsonb_build_object('source', coalesce(source, 'direct'), 'visitors', count(distinct device)) as x from visits where day > today - 7 group by coalesce(source, 'direct') order by count(distinct device) desc limit 8) s),
    'langs', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select jsonb_build_object('lang', coalesce(nullif(lang, ''), '?'), 'visitors', count(distinct device)) as x from visits where day > today - 7 group by coalesce(nullif(lang, ''), '?') order by count(distinct device) desc limit 9) s));
end $$;
grant execute on function public.sharm_admin_traffic() to anon, authenticated;
