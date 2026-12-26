-- Checks 031 on real rows, then rolls everything back (the block ends by raising TEST_RESULT).
do $$
declare prov uuid; drv uuid; oid uuid; rid uuid; solo uuid; o jsonb; a jsonb; f jsonb; res text := '';
        prod uuid; city uuid;
begin
  select id into city from sharm.cities where slug = 'sharm-el-sheikh';
  insert into sharm.providers (kind, name, phone, status, is_available, city_id, lat, lng, delivery_mode, owner_email)
    values ('supermarket', '{"ar":"ماركت اختبار"}', '+201000077701', 'active', true, city, 27.91, 34.33, 'madmona', 'sqltest-shop@madmona-test.invalid') returning id into prov;
  insert into sharm.providers (kind, name, phone, status, is_available, city_id, lat, lng, located_at, owner_email)
    values ('driver', '{"ar":"سواق اختبار"}', '+201000077702', 'active', true, city, 27.92, 34.34, now(), 'sqltest-driver@madmona-test.invalid') returning id into drv;
  insert into sharm.vehicles (provider_id, class, make, model, color, plate) values (drv, 'car', 'Kia', 'Cerato', 'white', 'ABC 123');
  select id into prod from sharm.master_products where is_active limit 1;
  insert into sharm.provider_products (provider_id, product_id, price, is_available) values (prov, prod, 50, true);

  oid := (public.sharm_place_order(prov, jsonb_build_array(jsonb_build_object('id', prod, 'qty', 2)), 'Test', '+79005559901', 'Hotel X', '12', 'ring twice', 'en', 30, 27.95, 34.36) ->> 'id')::uuid;
  o := public.sharm_order(oid);
  res := res || case when jsonb_array_length(o -> 'items') = 1 and (o ->> 'total')::numeric = 130 and o ->> 'store_phone' = '+201000077701'
                      and o #>> '{delivery,hotel}' = 'Hotel X' and o ->> 'notes' = 'ring twice' and (o #>> '{store_at,lat}')::numeric = 27.91
                 then ' order_details:ok' else ' order_details:FAIL ' || o::text end;

  -- store accepts -> a delivery ride appears; a driver takes it
  update sharm.orders set status = 'accepted' where id = oid;
  insert into sharm.rides (service_code, city_id, customer_id, pickup, dropoff, offered_fare, currency, status, order_id, customer_phone, code)
    values ('delivery', city, (select customer_id from sharm.orders where id = oid), '{"lat":27.91,"lng":34.33}', '{"hotel":"Hotel X","lat":27.95,"lng":34.36}', 30, 'EGP', 'searching', oid, '+79005559901', o ->> 'code') returning id into rid;
  update sharm.orders set ride_id = rid where id = oid;
  -- the test driver has no car photos; the photo rule is checked elsewhere (rolled back with everything else)
  alter table sharm.rides disable trigger user;
  perform sharm.assign_ride(rid, drv, 30);
  o := public.sharm_order(oid);
  res := res || case when o #>> '{ride,status}' = 'accepted' and (o #>> '{ride,driver,lat}')::numeric = 27.92 and (o #>> '{ride,driver,seen_sec}')::int < 60
                      and o #>> '{ride,driver,car,plate}' = 'ABC 123' then ' driver_live:ok' else ' driver_live:FAIL ' || (o -> 'ride')::text end;

  -- an old location (10 min) still shows, with its age; a very old one (40 min) does not
  update sharm.providers set located_at = now() - interval '10 minutes' where id = drv;
  o := public.sharm_order(oid);
  res := res || case when (o #>> '{ride,driver,seen_sec}')::int between 590 and 660 and o #>> '{ride,driver,lat}' is not null then ' stale_shown:ok' else ' stale_shown:FAIL' end;
  update sharm.providers set located_at = now() - interval '40 minutes' where id = drv;
  o := public.sharm_order(oid);
  res := res || case when o #>> '{ride,driver,lat}' is null and o #>> '{ride,driver,phone}' = '+201000077702' then ' very_old_hidden:ok' else ' very_old_hidden:FAIL' end;

  -- a ride on its own
  solo := (public.sharm_request_ride('shop_trip', 'Test', '+79005559901', '{"name":"Hotel X","lat":27.93,"lng":34.35}', '{"name":"Somewhere","lat":27.9,"lng":34.3}', 9, 'USD', null, 'en') ->> 'id')::uuid;

  a := public.sharm_my_activity(array[oid, gen_random_uuid()], array[solo, rid], array[]::uuid[]);
  res := res || case when jsonb_array_length(a -> 'orders') = 1 and jsonb_array_length(a -> 'rides') = 1 and a #>> '{rides,0,id}' = solo::text
                      and jsonb_array_length(a -> 'rentals') = 0 then ' my_activity:ok' else ' my_activity:FAIL ' || a::text end;
  a := public.sharm_my_activity(null, null, null);
  res := res || case when jsonb_array_length(a -> 'orders') = 0 then ' empty_lists:ok' else ' empty_lists:FAIL' end;

  f := public.sharm_find(lower(o ->> 'code'), '+79005559901');
  res := res || case when f ->> 'kind' = 'order' and f ->> 'id' = oid::text then ' find_by_code:ok' else ' find_by_code:FAIL ' || coalesce(f::text, 'null') end;
  f := public.sharm_find(o ->> 'code', '+79005559902');
  res := res || case when f is null then ' wrong_phone_refused:ok' else ' wrong_phone_refused:FAIL' end;
  f := public.sharm_find((select code from sharm.rides where id = solo), '+79005559901');
  res := res || case when f ->> 'kind' = 'ride' then ' find_ride:ok' else ' find_ride:FAIL' end;

  update sharm.orders set status = 'on_the_way' where id = oid;
  a := public.sharm_push_claim_customer('order', oid);
  res := res || case when a ->> 'url' = '/orders' then ' push_opens_orders:ok' else ' push_opens_orders:FAIL ' || coalesce(a::text, 'null') end;

  raise exception 'TEST_RESULT %', res;
end $$;
