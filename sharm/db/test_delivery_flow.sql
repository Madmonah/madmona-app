-- End-to-end test of delivery and rides. One DO block that ends by raising an exception with the
-- results, so every row it created is rolled back.
do $$
declare sid uuid; did uuid; prod uuid; o1 jsonb; o2 jsonb; ov jsonb; board jsonb; rv jsonb; ride jsonb; place_id uuid;
        blocked_store text := 'NOT BLOCKED'; low text := 'NOT BLOCKED'; no_offer text := 'NOT BLOCKED'; offer_id uuid; mine jsonb;
        admin_claims text := '{"email":"madmona@madmonacairo.com","role":"authenticated"}';
        owner_claims text := '{"email":"owner@example.com","role":"authenticated"}';
        driver_claims text := '{"email":"driver@example.com","role":"authenticated"}';
begin
  perform set_config('request.jwt.claims', admin_claims, true);
  sid := public.sharm_admin_add_provider('supermarket', 'TEST MARKET', 'Test Market', '+201000000000', null);
  perform public.sharm_admin_set_owner(sid, 'owner@example.com');
  perform public.sharm_admin_set_provider_status(sid, 'active');
  did := public.sharm_admin_add_provider('driver', 'TEST DRIVER', 'Test Driver', '+201111111111', null);
  perform public.sharm_admin_set_owner(did, 'driver@example.com');
  perform public.sharm_admin_set_provider_status(did, 'active');

  -- A) Madmona delivery: customer offers a delivery fare, a driver counters, customer accepts
  perform set_config('request.jwt.claims', owner_claims, true);
  select m.id into prod from sharm.master_products m join sharm.categories c on c.id = m.category_id where c.service_code = 'mart' order by m.id limit 1;
  perform public.sharm_store_set_product(sid, prod, 40, true);
  perform public.sharm_store_set_delivery(sid, 'madmona', 0);
  perform public.sharm_store_set_available(sid, true);

  perform set_config('request.jwt.claims', '', true);
  begin
    perform public.sharm_place_order(sid, jsonb_build_array(jsonb_build_object('id', prod, 'qty', 1)), 'Cust', '+79000000001', 'Hotel', '1', null, 'en');
  exception when others then no_offer := sqlerrm; end;
  o1 := public.sharm_place_order(sid, jsonb_build_array(jsonb_build_object('id', prod, 'qty', 3)), 'Cust', '+79000000001', 'Hotel', '1', null, 'en', 60, 27.91, 34.33);

  perform set_config('request.jwt.claims', owner_claims, true);
  perform public.sharm_store_set_order_status((o1 ->> 'id')::uuid, 'accepted');
  begin
    perform public.sharm_store_set_order_status((o1 ->> 'id')::uuid, 'delivered');
  exception when others then blocked_store := sqlerrm; end;

  perform set_config('request.jwt.claims', driver_claims, true);
  board := public.sharm_driver_board(did);
  perform public.sharm_driver_offer(did, (board -> 'open' -> 0 ->> 'id')::uuid, 80, 7);

  perform set_config('request.jwt.claims', '', true);
  ov := public.sharm_order((o1 ->> 'id')::uuid);
  offer_id := (ov -> 'ride' -> 'offers' -> 0 ->> 'id')::uuid;
  perform public.sharm_ride_accept_offer((ov -> 'ride' ->> 'id')::uuid, offer_id);

  perform set_config('request.jwt.claims', driver_claims, true);
  mine := public.sharm_driver_board(did) -> 'mine';
  perform public.sharm_driver_set_status(did, (ov -> 'ride' ->> 'id')::uuid, 'started');
  perform public.sharm_driver_set_status(did, (ov -> 'ride' ->> 'id')::uuid, 'done');
  perform set_config('request.jwt.claims', '', true);
  ov := public.sharm_order((o1 ->> 'id')::uuid);

  -- B) Store's own delivery at a fixed fee
  perform set_config('request.jwt.claims', owner_claims, true);
  perform public.sharm_store_set_delivery(sid, 'store', 25);
  perform set_config('request.jwt.claims', '', true);
  o2 := public.sharm_place_order(sid, jsonb_build_array(jsonb_build_object('id', prod, 'qty', 2)), 'Cust Two', '+79000000002', 'Hotel', '2', null, 'ru');

  -- C) A ride to a place on the map from 5 USD
  select id into place_id from sharm.places where category_code = 'supermarket' limit 1;
  begin
    perform public.sharm_request_ride('shop_trip', 'Rider', '+79000000003', '{"name":"My hotel","lat":27.91,"lng":34.33}'::jsonb, null, 4, 'USD', place_id, 'en');
  exception when others then low := sqlerrm; end;
  ride := public.sharm_request_ride('shop_trip', 'Rider', '+79000000003', '{"name":"My hotel","lat":27.91,"lng":34.33}'::jsonb, null, 5, 'USD', place_id, 'en');
  perform set_config('request.jwt.claims', driver_claims, true);
  perform public.sharm_driver_accept(did, (ride ->> 'id')::uuid);
  perform set_config('request.jwt.claims', '', true);
  rv := public.sharm_ride((ride ->> 'id')::uuid);

  raise exception 'TEST_RESULT %', jsonb_build_object(
    'A_order_without_delivery_offer', no_offer,
    'A_store_cannot_mark_delivered', blocked_store,
    'A_driver_sees_open_requests', jsonb_array_length(board -> 'open'),
    'A_driver_sees_order_amount', board -> 'open' -> 0 -> 'order_amount',
    'A_customer_offer', board -> 'open' -> 0 -> 'offered_fare',
    'A_driver_active_rides_after_accept', jsonb_array_length(mine),
    'A_final_delivery_fee', ov -> 'delivery_fee',
    'A_final_total', ov -> 'total',
    'A_order_status', ov ->> 'status',
    'A_ride_status', ov -> 'ride' ->> 'status',
    'B_delivery_fee', o2 -> 'delivery_fee',
    'B_total', o2 -> 'total',
    'C_under_5_usd', low,
    'C_ride_status', rv ->> 'status',
    'C_fare', rv -> 'final_fare',
    'C_currency', rv ->> 'currency',
    'C_reference_fare_egp', rv -> 'reference_fare',
    'C_driver_shown_to_customer', rv -> 'driver' -> 'name' ->> 'en');
end $$;
