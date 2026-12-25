-- End-to-end test of the mart flow. Everything runs inside one DO block that ends by raising
-- an exception carrying the results, so every row it created is rolled back.
do $$
declare pid uuid; prod1 uuid; prod2 uuid; me jsonb; ord jsonb; seen jsonb; denied text := 'NOT BLOCKED'; closed text := 'NOT BLOCKED';
begin
  -- admin adds a store, sets its owner, activates it
  perform set_config('request.jwt.claims', '{"email":"madmona@madmonacairo.com","role":"authenticated"}', true);
  pid := public.sharm_admin_add_provider('supermarket', 'TEST MARKET', 'Test Market', '+201000000000', null);
  perform public.sharm_admin_set_owner(pid, 'Owner@Example.com');
  perform public.sharm_admin_set_provider_status(pid, 'active');

  -- the owner prices two products and opens the store
  perform set_config('request.jwt.claims', '{"email":"owner@example.com","role":"authenticated"}', true);
  me := public.sharm_store_me();
  select m.id into prod1 from sharm.master_products m join sharm.categories c on c.id = m.category_id where c.service_code = 'mart' order by m.id limit 1;
  select m.id into prod2 from sharm.master_products m join sharm.categories c on c.id = m.category_id where c.service_code = 'mart' order by m.id offset 1 limit 1;
  perform public.sharm_store_set_product(pid, prod1, 25.5, true);
  perform public.sharm_store_set_product(pid, prod2, 10, true);

  -- a customer cannot order while the store is closed
  perform set_config('request.jwt.claims', '', true);
  begin
    perform public.sharm_place_order(pid, jsonb_build_array(jsonb_build_object('id', prod1, 'qty', 1)), 'Test Customer', '+79000000000', 'Test Hotel', '101', null, 'ru');
  exception when others then closed := sqlerrm; end;

  perform set_config('request.jwt.claims', '{"email":"owner@example.com","role":"authenticated"}', true);
  perform public.sharm_store_set_available(pid, true);

  -- another signed-in user cannot touch this store
  perform set_config('request.jwt.claims', '{"email":"stranger@example.com","role":"authenticated"}', true);
  begin
    perform public.sharm_store_set_product(pid, prod1, 1, true);
  exception when others then denied := sqlerrm; end;

  -- the customer orders without an account
  perform set_config('request.jwt.claims', '', true);
  ord := public.sharm_place_order(pid,
    jsonb_build_array(jsonb_build_object('id', prod1, 'qty', 2), jsonb_build_object('id', prod2, 'qty', 3)),
    'Test Customer', '+7 900 000 00 00', 'Test Hotel', '101', 'ring the bell', 'ru');

  -- the owner sees it, accepts it, delivers it
  perform set_config('request.jwt.claims', '{"email":"owner@example.com","role":"authenticated"}', true);
  seen := public.sharm_store_orders(pid);
  perform public.sharm_store_set_order_status((ord ->> 'id')::uuid, 'accepted');
  perform public.sharm_store_set_order_status((ord ->> 'id')::uuid, 'delivered');

  raise exception 'TEST_RESULT %', jsonb_build_object(
    'stores_for_owner', jsonb_array_length(me -> 'stores'),
    'closed_store_blocks_order', closed,
    'stranger_blocked', denied,
    'order_code', ord ->> 'code',
    'order_total', ord -> 'total',
    'expected_total', 2 * 25.5 + 3 * 10,
    'orders_seen_by_store', jsonb_array_length(seen),
    'items_in_order', jsonb_array_length(seen -> 0 -> 'items'),
    'phone_stored', seen -> 0 ->> 'customer_phone',
    'final_status', public.sharm_order((ord ->> 'id')::uuid) ->> 'status',
    'public_stores', jsonb_array_length(public.sharm_stores('supermarket')),
    'menu_categories', jsonb_array_length(public.sharm_store_menu(pid) -> 'categories'));
end $$;
