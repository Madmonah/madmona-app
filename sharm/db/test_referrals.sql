-- End-to-end test of share-and-earn. One DO block that ends by raising an exception with the results,
-- so everything is rolled back.
do $$
declare j jsonb; rcode text; rid uuid; a uuid; b uuid; selfp uuid; prod uuid; o1 jsonb; o2 jsonb; o3 jsonb; d jsonb; attach1 boolean; attach_self boolean; attach_bad boolean; open1 boolean; open_again boolean; open_own boolean; open2 boolean; j2 jsonb;
        st1 jsonb; st2 jsonb; st3 jsonb; adm jsonb; c1 numeric; c2 numeric;
        not_admin text := 'NOT BLOCKED'; wrong_phone text := 'NOT BLOCKED';
        admin_claims text := '{"email":"madmona@madmonacairo.com","role":"authenticated"}';
        a_claims text := '{"email":"store-a@example.com","role":"authenticated"}';
        b_claims text := '{"email":"store-b@example.com","role":"authenticated"}';
        s_claims text := '{"email":"self@example.com","role":"authenticated"}';
begin
  perform set_config('request.jwt.claims', '', true);
  j := public.sharm_referrer_join('Sharer', '+201222222222', 'e2e-device-sharer-00001');
  j2 := public.sharm_referrer_join('Other sharer', '+201333333333', 'e2e-device-other-000001');
  rcode := j ->> 'code';
  select id into rid from sharm.referrers r where r.code = rcode;
  -- joining again with the same phone gives the same code
  if (public.sharm_referrer_join('Sharer again', '+201222222222') ->> 'code') <> rcode then raise exception 'code changed on second join'; end if;

  -- the phone that will register store A opens the shared link; a second code cannot take it over; the sharer's own phone does not count
  open1 := public.sharm_ref_open(lower(rcode), 'e2e-device-provider-0001');
  open_again := public.sharm_ref_open(j2 ->> 'code', 'e2e-device-provider-0001');
  open_own := public.sharm_ref_open(rcode, 'e2e-device-sharer-00001');
  -- store A signs up from that phone
  select coalesce(jsonb_object_agg(f.code, 'Test'), '{}'::jsonb) into d from sharm.signup_fields f where f.provider_kind = 'supermarket' and f.is_required and f.type <> 'location';
  d := d || jsonb_build_object('name_ar', 'TEST REF MARKET', 'name_en', 'Test Ref Market', 'phone', '+201000000077', 'lat', 27.91, 'lng', 34.33, 'device', 'e2e-device-provider-0001');
  perform set_config('request.jwt.claims', a_claims, true);
  a := public.sharm_signup('supermarket', d);
  -- the sharer cannot refer himself as a provider
  perform set_config('request.jwt.claims', s_claims, true);
  selfp := public.sharm_signup('supermarket', d || jsonb_build_object('phone', '+201222222222'));

  -- store B is not referred
  perform set_config('request.jwt.claims', admin_claims, true);
  b := public.sharm_admin_add_provider('supermarket', 'TEST PLAIN MARKET', 'Test Plain Market', '+201000000078', null);
  perform public.sharm_admin_set_owner(b, 'store-b@example.com');
  perform public.sharm_admin_set_provider_status(b, 'active');
  perform public.sharm_admin_set_provider_status(a, 'active');

  select m.id into prod from sharm.master_products m join sharm.categories c on c.id = m.category_id where c.service_code = 'mart' order by m.id limit 1;
  perform set_config('request.jwt.claims', a_claims, true);
  perform public.sharm_store_set_product(a, prod, 50, true); perform public.sharm_store_set_available(a, true);
  perform set_config('request.jwt.claims', b_claims, true);
  perform public.sharm_store_set_product(b, prod, 50, true); perform public.sharm_store_set_available(b, true);

  -- 1) a plain customer orders from the referred store
  perform set_config('request.jwt.claims', '', true);
  o1 := public.sharm_place_order(a, jsonb_build_array(jsonb_build_object('id', prod, 'qty', 2)), 'Cust One', '+79000000011', 'Hotel', '1', null, 'en');
  perform set_config('request.jwt.claims', a_claims, true);
  perform public.sharm_store_set_order_status((o1 ->> 'id')::uuid, 'accepted');
  perform public.sharm_store_set_order_status((o1 ->> 'id')::uuid, 'on_the_way');
  perform public.sharm_store_set_order_status((o1 ->> 'id')::uuid, 'delivered');

  -- 2) a customer who came through the link orders from the plain store
  perform set_config('request.jwt.claims', '', true);
  o2 := public.sharm_place_order(b, jsonb_build_array(jsonb_build_object('id', prod, 'qty', 2)), 'Cust Two', '+79000000012', 'Hotel', '2', null, 'en');
  open2 := public.sharm_ref_open(rcode, 'e2e-device-customer-0002');
  attach1 := public.sharm_ref_attach('e2e-device-customer-0002', '+79000000012');
  attach_self := public.sharm_ref_attach('e2e-device-customer-0002', '+201222222222');
  attach_bad := public.sharm_ref_attach('e2e-device-unknown-00000', '+79000000012');
  perform set_config('request.jwt.claims', b_claims, true);
  perform public.sharm_store_set_order_status((o2 ->> 'id')::uuid, 'accepted');
  perform public.sharm_store_set_order_status((o2 ->> 'id')::uuid, 'on_the_way');
  perform public.sharm_store_set_order_status((o2 ->> 'id')::uuid, 'delivered');

  select amount into c1 from sharm.commission_ledger where order_id = (o1 ->> 'id')::uuid;
  select amount into c2 from sharm.commission_ledger where order_id = (o2 ->> 'id')::uuid;
  perform set_config('request.jwt.claims', '', true);
  st1 := public.sharm_referrer_stats(rcode, '+201222222222');
  begin perform public.sharm_referrer_stats(rcode, '+201999999999'); exception when others then wrong_phone := sqlerrm; end;
  begin perform public.sharm_admin_referrals(); exception when others then not_admin := sqlerrm; end;

  -- store A pays its commission: the sharer's part of it becomes due; then the admin pays the sharer
  perform set_config('request.jwt.claims', admin_claims, true);
  perform public.sharm_admin_mark_commission_paid(a, 'EGP', 'ZB-REF-1');
  st2 := public.sharm_referrer_stats(rcode, '+201222222222');
  adm := public.sharm_admin_referrals();
  perform public.sharm_admin_pay_referral(rid, 'EGP', 'TRANSFER-1');
  st3 := public.sharm_referrer_stats(rcode, '+201222222222');

  -- 3) after the month is over, a new order gives the sharer nothing
  update sharm.providers set referred_at = now() - interval '31 days' where id = a;
  perform set_config('request.jwt.claims', '', true);
  o3 := public.sharm_place_order(a, jsonb_build_array(jsonb_build_object('id', prod, 'qty', 2)), 'Cust Three', '+79000000013', 'Hotel', '3', null, 'en');
  perform set_config('request.jwt.claims', a_claims, true);
  perform public.sharm_store_set_order_status((o3 ->> 'id')::uuid, 'accepted');
  perform public.sharm_store_set_order_status((o3 ->> 'id')::uuid, 'on_the_way');
  perform public.sharm_store_set_order_status((o3 ->> 'id')::uuid, 'delivered');

  raise exception 'TEST_RESULT %', jsonb_build_object(
    'code_length', length(rcode), 'phone_linked_on_open', open1, 'second_code_takes_phone', open_again, 'own_phone_linked', open_own, 'customer_phone_linked', open2,
    'phones_in_stats', st1 -> 'devices', 'device_not_kept_in_profile', (select not (profile ? 'device') from sharm.providers where id = a),
    'store_a_referred', (select referred_by = rid from sharm.providers where id = a),
    'ref_not_kept_in_profile', (select not (profile ? 'ref') from sharm.providers where id = a),
    'self_referral_as_provider', (select referred_by is null from sharm.providers where id = selfp),
    'customer_attached', attach1, 'self_attach', attach_self, 'unknown_code_attach', attach_bad,
    'commission_order1', c1, 'commission_order2', c2,
    'earning_order1', (select jsonb_build_object('amount', e.amount, 'source', e.source) from sharm.referral_earnings e join sharm.commission_ledger l on l.id = e.ledger_id where l.order_id = (o1 ->> 'id')::uuid),
    'earning_order2', (select jsonb_build_object('amount', e.amount, 'source', e.source) from sharm.referral_earnings e join sharm.commission_ledger l on l.id = e.ledger_id where l.order_id = (o2 ->> 'id')::uuid),
    'stats_before_payment', st1 -> 'totals', 'people', jsonb_build_object('providers', st1 -> 'providers', 'customers', st1 -> 'customers'),
    'stats_after_store_paid', st2 -> 'totals',
    'admin_row', adm -> 0,
    'stats_after_sharer_paid', st3 -> 'totals',
    'earning_after_month', (select count(*) from sharm.referral_earnings e join sharm.commission_ledger l on l.id = e.ledger_id where l.order_id = (o3 ->> 'id')::uuid),
    'commission_order3_exists', (select count(*) from sharm.commission_ledger where order_id = (o3 ->> 'id')::uuid),
    'stats_wrong_phone', wrong_phone, 'visitor_admin_list', not_admin);
end $$;
