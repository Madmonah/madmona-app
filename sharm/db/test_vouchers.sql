-- Checks 035 on real rows, then rolls back (the block ends by raising TEST_RESULT).
do $$
declare res text := ''; city uuid; cafe uuid; other uuid; drv uuid; plan uuid; item uuid; v jsonb; cd text; o jsonb; oid uuid; bal numeric; rid uuid;
begin
  select id into city from sharm.cities where slug = 'sharm-el-sheikh';
  insert into sharm.providers (kind, name, phone, status, is_available, city_id, lat, lng, delivery_mode, delivery_fee, owner_email)
    values ('cafe', '{"ar":"كافيه اختبار"}', '+201000077711', 'active', true, city, 27.91, 34.33, 'store', 15, 'e2e-sql-cafe@madmona-test.invalid') returning id into cafe;
  insert into sharm.providers (kind, name, phone, status, is_available, city_id, delivery_mode, owner_email)
    values ('cafe', '{"ar":"كافيه تاني"}', '+201000077712', 'active', true, city, 'store', 'e2e-sql-cafe2@madmona-test.invalid') returning id into other;
  insert into sharm.menu_items (provider_id, section, name, price) values (cafe, 'قهوة', '{"ar":"لاتيه"}', 70) returning id into item;
  insert into sharm.voucher_plans (provider_id, title, price, value) values (cafe, 'فوتشر 200', 200, 220) returning id into plan;

  v := public.sharm_voucher_buy(plan, 'Test', '+79005559931');
  cd := v ->> 'code';
  res := res || case when v ->> 'status' = 'pending' and (v ->> 'balance')::numeric = 0 and length(cd) = 8 then ' buy_pending:ok' else ' buy_pending:FAIL ' || v::text end;

  -- not active yet: cannot pay with it
  begin perform public.sharm_place_order(cafe, jsonb_build_array(jsonb_build_object('id', item, 'qty', 1)), 'Test', '+79005559931', 'H', '1', null, 'en', null, null, null, cd); res := res || ' pending_pays:FAIL';
  exception when others then res := res || case when sqlerrm like '%voucher_not_valid%' then ' pending_cannot_pay:ok' else ' pending_cannot_pay:FAIL ' || sqlerrm end; end;

  -- only the owner activates
  begin perform public.sharm_voucher_set(cafe, cd, 'activate'); res := res || ' visitor_activates:FAIL';
  exception when others then res := res || ' visitor_cannot_activate:ok'; end;
  perform set_config('request.jwt.claims', '{"email":"e2e-sql-cafe@madmona-test.invalid"}', true);
  v := public.sharm_voucher_set(cafe, cd, 'activate');
  res := res || case when v ->> 'status' = 'active' and (v ->> 'balance')::numeric = 220 then ' activate:ok' else ' activate:FAIL' end;
  begin perform public.sharm_voucher_set(cafe, cd, 'activate'); res := res || ' double_activate:FAIL';
  exception when others then res := res || ' no_double_activate:ok'; end;
  perform set_config('request.jwt.claims', '{}', true);

  -- pays 2 x 70 + 15 delivery = 155 fully from the voucher
  o := public.sharm_place_order(cafe, jsonb_build_array(jsonb_build_object('id', item, 'qty', 2)), 'Test', '+79005559931', 'H', '1', null, 'en', null, null, null, lower(cd));
  oid := (o ->> 'id')::uuid;
  select balance into bal from sharm.vouchers where code = cd;
  res := res || case when (o ->> 'paid_voucher')::numeric = 155 and (o ->> 'cash_due')::numeric = 0 and bal = 65 then ' full_pay:ok' else ' full_pay:FAIL ' || o::text || ' bal ' || bal end;
  -- next order 2 x 70 + 15 = 155: voucher covers 65, cash 90, voucher used up
  o := public.sharm_place_order(cafe, jsonb_build_array(jsonb_build_object('id', item, 'qty', 2)), 'Test', '+79005559931', 'H', '1', null, 'en', null, null, null, cd);
  res := res || case when (o ->> 'paid_voucher')::numeric = 65 and (o ->> 'cash_due')::numeric = 90 and (select status from sharm.vouchers where code = cd) = 'used' then ' part_pay_and_used:ok' else ' part_pay_and_used:FAIL ' || o::text end;
  v := public.sharm_order((o ->> 'id')::uuid);
  res := res || case when (v ->> 'paid_voucher')::numeric = 65 and (v ->> 'cash_due')::numeric = 90 then ' customer_sees_split:ok' else ' customer_sees_split:FAIL' end;

  -- the cafe rejects the second order: 65 comes back once, voucher active again
  update sharm.orders set status = 'rejected' where id = (o ->> 'id')::uuid;
  update sharm.orders set status = 'cancelled' where id = (o ->> 'id')::uuid;
  select balance into bal from sharm.vouchers where code = cd;
  res := res || case when bal = 65 and (select status from sharm.vouchers where code = cd) = 'active' and (public.sharm_order((o ->> 'id')::uuid) ->> 'paid_voucher')::numeric = 0 then ' refund_once:ok' else ' refund_once:FAIL bal ' || bal end;

  -- a voucher of this cafe does not work at another place; an empty one is refused
  begin perform public.sharm_place_order(other, '[]'::jsonb, 'Test', '+79005559931', 'H', '1', null, 'en', null, null, null, cd); res := res || ' other_place:FAIL';
  exception when others then res := res || ' other_place_refused:ok'; end;

  -- Madmona-driver delivery: the driver pays the cafe only what the voucher did not cover
  update sharm.providers set delivery_mode = 'madmona' where id = cafe;
  o := public.sharm_place_order(cafe, jsonb_build_array(jsonb_build_object('id', item, 'qty', 2)), 'Test', '+79005559931', 'H', '1', null, 'en', 30, null, null, cd);
  perform set_config('request.jwt.claims', '{"email":"e2e-sql-cafe@madmona-test.invalid"}', true);
  perform public.sharm_store_set_order_status((o ->> 'id')::uuid, 'accepted');
  select ride_id into rid from sharm.orders where id = (o ->> 'id')::uuid;
  res := res || case when (o ->> 'paid_voucher')::numeric = 65 and (o ->> 'cash_due')::numeric = 105 and (select order_amount from sharm.rides where id = rid) = 75 then ' driver_pays_rest:ok' else ' driver_pays_rest:FAIL ' || o::text || ' ride ' || (select order_amount from sharm.rides where id = rid) end;

  v := public.sharm_store_vouchers(cafe);
  res := res || case when (v ->> 'sold')::numeric = 200 and jsonb_array_length(v -> 'vouchers') = 1 and jsonb_array_length(v -> 'plans') = 1 then ' owner_desk:ok' else ' owner_desk:FAIL ' || v::text end;
  res := res || case when (select count(*) from sharm.voucher_moves m join sharm.vouchers x on x.id = m.voucher_id where x.code = cd) = 5 then ' moves_logged:ok' else ' moves_logged:FAIL ' || (select count(*) from sharm.voucher_moves m join sharm.vouchers x on x.id = m.voucher_id where x.code = cd) end;
  raise exception 'TEST_RESULT %', res;
end $$;
