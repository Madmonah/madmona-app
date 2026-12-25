-- End-to-end test of admin-set commission rates, settings and the commissions ledger. One DO block
-- that ends by raising an exception with the results, so everything (rates and settings included) is rolled back.
do $$
declare sid uuid; did uuid; prod uuid; o jsonb; r jsonb; place_id uuid; cfg jsonb; due1 jsonb; due2 jsonb; mine jsonb; paid numeric;
        not_admin text := 'NOT BLOCKED'; bad_key text := 'NOT BLOCKED'; bad_pct text := 'NOT BLOCKED';
        admin_claims text := '{"email":"madmona@madmonacairo.com","role":"authenticated"}';
        owner_claims text := '{"email":"owner@example.com","role":"authenticated"}';
        driver_claims text := '{"email":"driver@example.com","role":"authenticated"}';
begin
  -- a non-admin cannot change rates
  perform set_config('request.jwt.claims', owner_claims, true);
  begin perform public.sharm_admin_set_commission('mart', 50, 0); exception when others then not_admin := sqlerrm; end;

  -- admin sets the rates and a setting
  perform set_config('request.jwt.claims', admin_claims, true);
  perform public.sharm_admin_set_commission('mart', 10, 0);
  perform public.sharm_admin_set_commission('shop_trip', 15, 0);
  perform public.sharm_admin_set_setting('docs_after_orders', '7');
  begin perform public.sharm_admin_set_setting('admin_emails', '[]'); exception when others then bad_key := sqlerrm; end;
  begin perform public.sharm_admin_set_commission('mart', 140, 0); exception when others then bad_pct := sqlerrm; end;
  cfg := public.sharm_admin_config();

  sid := public.sharm_admin_add_provider('supermarket', 'TEST MARKET', 'Test Market', '+201000000000', null);
  perform public.sharm_admin_set_owner(sid, 'owner@example.com');
  perform public.sharm_admin_set_provider_status(sid, 'active');
  did := public.sharm_admin_add_provider('driver', 'TEST DRIVER', 'Test Driver', '+201111111111', null);
  perform public.sharm_admin_set_owner(did, 'driver@example.com');
  perform public.sharm_admin_set_provider_status(did, 'active');

  -- a 100 EGP order delivered by the store: 10% is recorded as due
  perform set_config('request.jwt.claims', owner_claims, true);
  select m.id into prod from sharm.master_products m join sharm.categories c on c.id = m.category_id where c.service_code = 'mart' order by m.id limit 1;
  perform public.sharm_store_set_product(sid, prod, 50, true);
  perform public.sharm_store_set_available(sid, true);
  perform set_config('request.jwt.claims', '', true);
  o := public.sharm_place_order(sid, jsonb_build_array(jsonb_build_object('id', prod, 'qty', 2)), 'Cust', '+79000000001', 'Hotel', '1', null, 'en');
  perform set_config('request.jwt.claims', owner_claims, true);
  perform public.sharm_store_set_order_status((o ->> 'id')::uuid, 'accepted');
  perform public.sharm_store_set_order_status((o ->> 'id')::uuid, 'on_the_way');
  perform public.sharm_store_set_order_status((o ->> 'id')::uuid, 'delivered');
  mine := public.sharm_my_commission(sid);

  -- a 5 USD ride: 15% is recorded as due, in USD
  select id into place_id from sharm.places where category_code = 'supermarket' limit 1;
  perform set_config('request.jwt.claims', '', true);
  r := public.sharm_request_ride('shop_trip', 'Rider', '+79000000003', '{"name":"My hotel"}'::jsonb, null, 5, 'USD', place_id, 'en');
  perform set_config('request.jwt.claims', driver_claims, true);
  perform public.sharm_driver_accept(did, (r ->> 'id')::uuid);
  perform public.sharm_driver_set_status(did, (r ->> 'id')::uuid, 'started');
  perform public.sharm_driver_set_status(did, (r ->> 'id')::uuid, 'done');

  -- admin sees both, marks the store's commission as paid
  perform set_config('request.jwt.claims', admin_claims, true);
  due1 := public.sharm_admin_commissions();
  paid := public.sharm_admin_mark_commission_paid(sid, 'EGP', 'ZB-TEST-1');
  due2 := public.sharm_admin_commissions();

  raise exception 'TEST_RESULT %', jsonb_build_object(
    'non_admin_set_rate', not_admin,
    'setting_outside_allowed_list', bad_key,
    'percent_over_100', bad_pct,
    'mart_percent_in_config', (select e -> 'percent' from jsonb_array_elements(cfg -> 'services') e where e ->> 'code' = 'mart'),
    'docs_after_in_config', cfg -> 'settings' -> 'docs_after_orders',
    'order_total', o -> 'items_total',
    'store_sees_due', mine,
    'admin_rows', jsonb_array_length(due1),
    'store_due_before', (select e -> 'due' from jsonb_array_elements(due1) e where e ->> 'provider_id' = sid::text),
    'driver_due', (select (e ->> 'due') || ' ' || (e ->> 'currency') from jsonb_array_elements(due1) e where e ->> 'provider_id' = did::text),
    'marked_paid_amount', paid,
    'store_due_after', (select e -> 'due' from jsonb_array_elements(due2) e where e ->> 'provider_id' = sid::text),
    'store_paid_after', (select e -> 'paid' from jsonb_array_elements(due2) e where e ->> 'provider_id' = sid::text),
    'paid_ref_saved', (select paid_ref from sharm.commission_ledger where provider_id = sid limit 1));
end $$;
