-- Checks 033 on real rows, then rolls back (the block ends by raising TEST_RESULT).
do $$
declare res text := ''; pl uuid; plat float8; plng float8; r jsonb; rid uuid; n0 bigint; a jsonb; c jsonb; t jsonb; city uuid; prov uuid;
begin
  select coalesce(max(id), 0) into n0 from sharm.admin_events;
  select id, lat, lng into pl, plat, plng from sharm.places where is_active limit 1;
  select id into city from sharm.cities where slug = 'sharm-el-sheikh';

  -- a real-looking customer asks for a ride: a new customer and a new ride are logged
  r := public.sharm_request_ride('shop_trip', 'Anna', '+4915112345678', jsonb_build_object('name', 'Hotel X', 'lat', plat + 0.02, 'lng', plng), null, 500, 'EGP', pl, 'de');
  rid := (r ->> 'id')::uuid;
  res := res || case when (select count(*) from sharm.admin_events where id > n0 and kind = 'customer_new') = 1 and (select count(*) from sharm.admin_events where id > n0 and kind = 'ride_new' and ref = rid) = 1
                 then ' ride_and_customer_logged:ok' else ' ride_and_customer_logged:FAIL' end;
  update sharm.rides set status = 'cancelled' where id = rid;
  res := res || case when (select status from sharm.admin_events where id > n0 and kind = 'ride_status' and ref = rid) = 'cancelled' then ' status_change_logged:ok' else ' status_change_logged:FAIL' end;

  -- a new provider and a test account
  insert into sharm.providers (kind, name, phone, status, city_id, owner_email) values ('driver', '{"ar":"سواق حقيقي"}', '+201055500011', 'active', city, 'someone@example.com') returning id into prov;
  insert into sharm.providers (kind, name, phone, status, city_id, owner_email) values ('driver', '{"ar":"اختبار"}', '+201055500012', 'active', city, 'e2e-x-1@madmona-test.invalid');
  res := res || case when (select count(*) from sharm.admin_events where id > n0 and kind = 'provider_new') = 1 then ' provider_logged_test_account_skipped:ok' else ' provider_logged_test_account_skipped:FAIL' end;
  r := public.sharm_request_ride('shop_trip', 'Test', '+79005559921', jsonb_build_object('name', 'Hotel X', 'lat', plat + 0.02, 'lng', plng), null, 500, 'EGP', pl, 'ru');
  res := res || case when not exists (select 1 from sharm.admin_events where id > n0 and ref = (r ->> 'id')::uuid) then ' test_phone_skipped:ok' else ' test_phone_skipped:FAIL' end;

  -- the admin reads the feed; nobody else can
  begin a := public.sharm_admin_activity(10); res := res || ' visitor_reads_feed:FAIL';
  exception when others then res := res || ' visitor_blocked:ok'; end;
  perform set_config('request.jwt.claims', '{"email":"madmona@madmonacairo.com"}', true);
  a := public.sharm_admin_activity(10);
  res := res || case when a -> 0 ->> 'title' like 'مقدم خدمة جديد: سواق حقيقي%' and exists (select 1 from jsonb_array_elements(a) x where x ->> 'title' like 'مشوار جديد #% · 500% EGP' and x ->> 'body' like 'Anna · +4915112345678 · إلى %')
                      and exists (select 1 from jsonb_array_elements(a) x where x ->> 'title' like 'مشوار #%: المشوار اتلغى') and exists (select 1 from jsonb_array_elements(a) x where x ->> 'title' = 'زبون جديد: Anna')
                 then ' feed_text:ok' else ' feed_text:FAIL ' || a::text end;

  -- push: each event is handed out once
  perform public.sharm_admin_push_subscribe('https://push.example.invalid/admin-test', 'k', 'a');
  c := public.sharm_push_claim_admin();
  res := res || case when jsonb_array_length(c -> 'events') = 4 and exists (select 1 from jsonb_array_elements(c -> 'subs') s where s ->> 'endpoint' = 'https://push.example.invalid/admin-test') then ' push_claim:ok' else ' push_claim:FAIL ' || c::text end;
  c := public.sharm_push_claim_admin();
  res := res || case when jsonb_array_length(c -> 'events') = 0 then ' push_once:ok' else ' push_once:FAIL' end;

  -- traffic
  perform public.sharm_hit('/', 'sqltest-device-000001', 'ru', 'facebook.com');
  perform public.sharm_hit('/', 'sqltest-device-000001', 'ru', 'facebook.com');
  perform public.sharm_hit('/place/abc?x=1', 'sqltest-device-000001', 'ru', 'facebook.com');
  perform public.sharm_hit('/map', 'sqltest-device-000002', 'de', '');
  perform public.sharm_hit('/map', 'bad device', 'de', '');
  t := public.sharm_admin_traffic();
  res := res || case when (t #>> '{today,visitors}')::int >= 2 and (t #>> '{today,views}')::int >= 4 and (t ->> 'online')::int >= 2
                      and exists (select 1 from jsonb_array_elements(t -> 'pages') x where x ->> 'path' = '/place')
                      and exists (select 1 from jsonb_array_elements(t -> 'sources') x where x ->> 'source' = 'facebook.com')
                      and jsonb_array_length(t -> 'days') = 14 and (select count(*) from sharm.visits where device like 'sqltest-%') = 3
                 then ' traffic:ok' else ' traffic:FAIL ' || t::text end;
  raise exception 'TEST_RESULT %', res;
end $$;
