-- End-to-end test of the easy sign-up rules. One DO block that ends by raising an exception with the
-- results, so everything (including the lowered documents threshold) is rolled back.
do $$
declare did uuid; sid uuid; r1 jsonb; r2 jsonb; r3 jsonb; place_id uuid; me1 jsonb; me2 jsonb; me3 jsonb;
        blocked text := 'NOT BLOCKED'; req record;
        drv text := '{"email":"easydriver@example.com","role":"authenticated"}';
        shop text := '{"email":"easyshop@example.com","role":"authenticated"}';
begin
  -- the rule is "after N completed jobs"; use N = 1 here so the test is short
  update sharm.settings set value = '1' where key = 'docs_after_orders';
  select id into place_id from sharm.places where category_code = 'supermarket' limit 1;

  perform set_config('request.jwt.claims', drv, true);
  did := public.sharm_signup('driver', '{"name_ar":"سواق سريع","phone":"+201000000009","vehicle_class":"car","plate":"س ص 123"}'::jsonb);
  me1 := public.sharm_driver_me();

  perform set_config('request.jwt.claims', shop, true);
  sid := public.sharm_signup('supermarket', '{"name_ar":"ماركت سريع","phone":"+201000000008","lat":27.91,"lng":34.33}'::jsonb);

  -- first ride: allowed with no documents at all
  perform set_config('request.jwt.claims', '', true);
  r1 := public.sharm_request_ride('shop_trip', 'Rider', '+79000000011', '{"name":"Hotel"}'::jsonb, null, 5, 'USD', place_id, 'en');
  perform set_config('request.jwt.claims', drv, true);
  perform public.sharm_driver_accept(did, (r1 ->> 'id')::uuid);
  perform public.sharm_driver_set_status(did, (r1 ->> 'id')::uuid, 'started');
  perform public.sharm_driver_set_status(did, (r1 ->> 'id')::uuid, 'done');
  me2 := public.sharm_driver_me();

  -- second ride: the threshold is reached, so documents are now required
  perform set_config('request.jwt.claims', '', true);
  r2 := public.sharm_request_ride('shop_trip', 'Rider', '+79000000011', '{"name":"Hotel"}'::jsonb, null, 5, 'USD', place_id, 'en');
  perform set_config('request.jwt.claims', drv, true);
  begin perform public.sharm_driver_accept(did, (r2 ->> 'id')::uuid); exception when others then blocked := sqlerrm; end;

  -- after uploading the essential documents the driver can work again
  for req in select code from sharm.document_requirements where provider_kind = 'driver' and is_required and blocks_activation loop
    perform public.sharm_signup_doc(did, req.code, did::text || '/' || req.code || '.jpg');
  end loop;
  perform public.sharm_driver_accept(did, (r2 ->> 'id')::uuid);
  me3 := public.sharm_driver_me();

  raise exception 'TEST_RESULT %', jsonb_build_object(
    'driver_status_right_after_signup', me1 -> 'drivers' -> 0 ->> 'status',
    'shop_status_right_after_signup', (select status from sharm.providers where id = sid),
    'signup_fields_asked_driver', (select count(*) from sharm.signup_fields where provider_kind = 'driver' and stage = 'signup'),
    'signup_fields_asked_shop', (select count(*) from sharm.signup_fields where provider_kind = 'supermarket' and stage = 'signup'),
    'docs_due_before_threshold', me1 -> 'drivers' -> 0 -> 'docs_due',
    'docs_due_after_threshold', me2 -> 'drivers' -> 0 -> 'docs_due',
    'accept_when_docs_due', blocked,
    'docs_due_after_upload', me3 -> 'drivers' -> 0 -> 'docs_due',
    'second_ride_status_after_upload', (public.sharm_ride((r2 ->> 'id')::uuid)) ->> 'status');
end $$;
