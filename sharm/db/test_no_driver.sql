-- Checks the "no driver yet" flag after the search time has passed, and the notification targets.
-- One DO block that ends by raising an exception with the results, so nothing is kept.
do $$
declare rid uuid; place_id uuid; fresh jsonb; stale jsonb; raised jsonb; did uuid; claim1 jsonb; claim2 jsonb; claim3 jsonb; req record;
begin
  select id into place_id from sharm.places where category_code = 'supermarket' limit 1;
  perform set_config('request.jwt.claims', '', true);
  rid := (public.sharm_request_ride('shop_trip', 'Rider', '+79005550009', '{"name":"Hotel"}'::jsonb, null, 5, 'USD', place_id, 'en') ->> 'id')::uuid;
  fresh := sharm.ride_view(rid);
  update sharm.rides set searching_since = now() - interval '11 minutes' where id = rid;
  stale := sharm.ride_view(rid);
  perform public.sharm_ride_raise_offer(rid, 6);
  raised := sharm.ride_view(rid);

  -- one available driver with car photos and a registered phone gets the notification, once per request
  perform set_config('request.jwt.claims', '{"email":"e2e-push@madmona-test.invalid","role":"authenticated"}', true);
  did := public.sharm_signup('driver', '{"name_ar":"سواق","phone":"+201000055509","vehicle_class":"car","make":"Kia","model":"Rio","color":"أحمر","plate":"1"}'::jsonb);
  for req in select code from sharm.document_requirements where provider_kind = 'driver' and at_signup loop
    perform public.sharm_signup_doc(did, req.code, did::text || '/' || req.code || '.jpg');
  end loop;
  perform public.sharm_push_subscribe(did, 'https://push.madmona-test.invalid/t', 'k', 'a');
  claim1 := public.sharm_push_claim('ride', rid);          -- driver not available yet
  update sharm.rides set notified_at = null where id = rid;
  perform public.sharm_driver_set_available(did, true);
  claim2 := public.sharm_push_claim('ride', rid);
  claim3 := public.sharm_push_claim('ride', rid);          -- second call for the same request

  raise exception 'TEST_RESULT %', jsonb_build_object(
    'no_driver_when_fresh', fresh -> 'no_driver',
    'no_driver_after_11_minutes', stale -> 'no_driver',
    'no_driver_right_after_raising_offer', raised -> 'no_driver',
    'offer_after_raise', raised -> 'offered_fare',
    'notified_when_driver_unavailable', jsonb_array_length(claim1 -> 'subs'),
    'notified_when_driver_available', jsonb_array_length(claim2 -> 'subs'),
    'notification_title', claim2 ->> 'title',
    'notification_body', claim2 ->> 'body',
    'second_call_same_request', coalesce(claim3::text, 'nothing sent'));
end $$;
