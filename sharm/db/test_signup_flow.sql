-- End-to-end test of self sign-up. One DO block that ends by raising an exception with the
-- results, so every row it created is rolled back.
do $$
declare did uuid; sid uuid; apps jsonb; adm jsonb; lst jsonb; meta jsonb;
        miss text := 'NOT BLOCKED'; anon text := 'NOT BLOCKED'; badpath text := 'NOT BLOCKED'; other text := 'NOT BLOCKED';
        drv text := '{"email":"newdriver@example.com","role":"authenticated"}';
        shop text := '{"email":"newshop@example.com","role":"authenticated"}';
        admin_claims text := '{"email":"madmona@madmonacairo.com","role":"authenticated"}';
        full_driver jsonb := '{"name_ar":"سواق تجربة","name_en":"Test Driver","phone":"+201000000001","birth_date":"1990-01-01","vehicle_class":"car","make":"Hyundai","model":"Elantra","year":"2020","color":"White","plate":"ABC 123","seats":"4"}';
begin
  meta := public.sharm_signup_meta();

  perform set_config('request.jwt.claims', '', true);
  begin perform public.sharm_signup('driver', full_driver); exception when others then anon := sqlerrm; end;

  perform set_config('request.jwt.claims', drv, true);
  begin perform public.sharm_signup('driver', '{"name_ar":"x","phone":"+201000000001"}'::jsonb); exception when others then miss := sqlerrm; end;
  did := public.sharm_signup('driver', full_driver);
  perform public.sharm_signup_doc(did, 'personal_photo', did::text || '/personal_photo.jpg');
  perform public.sharm_signup_doc(did, 'driving_license_front', did::text || '/dl_front.jpg');
  begin perform public.sharm_signup_doc(did, 'personal_photo', 'someone-else/x.jpg'); exception when others then badpath := sqlerrm; end;
  apps := public.sharm_my_applications();

  perform set_config('request.jwt.claims', shop, true);
  sid := public.sharm_signup('supermarket', '{"name_ar":"ماركت تجربة","name_en":"Test Market","manager_name":"Ali","phone":"+201000000002","address":"Naama Bay","lat":27.91,"lng":34.33,"hours":"24h","delivery":"madmona"}'::jsonb);
  begin perform public.sharm_signup_doc(did, 'personal_photo', did::text || '/hack.jpg'); exception when others then other := sqlerrm; end;

  perform set_config('request.jwt.claims', admin_claims, true);
  adm := public.sharm_admin_provider(did);
  lst := public.sharm_admin_providers();

  raise exception 'TEST_RESULT %', jsonb_build_object(
    'kinds_offered', jsonb_array_length(meta),
    'driver_fields', jsonb_array_length(meta -> 0 -> 'fields'),
    'driver_documents', jsonb_array_length(meta -> 0 -> 'documents'),
    'signup_without_login', anon,
    'signup_missing_fields', miss,
    'driver_status', apps -> 0 ->> 'status',
    'driver_dashboard', apps -> 0 ->> 'dashboard',
    'driver_docs_submitted', (select count(*) from jsonb_array_elements(apps -> 0 -> 'documents') e where e ->> 'status' = 'submitted'),
    'doc_path_outside_own_folder', badpath,
    'other_user_cannot_add_docs', other,
    'vehicle_saved', (select make || ' ' || model || ' / ' || plate from sharm.vehicles where provider_id = did),
    'shop_delivery_mode', (select delivery_mode from sharm.providers where id = sid),
    'shop_has_location', (select lat is not null from sharm.providers where id = sid),
    'admin_sees_docs', jsonb_array_length(adm -> 'documents'),
    'admin_list_pending_first', lst -> 0 ->> 'status',
    'admin_driver_blocking_docs_missing', (select e -> 'docs_missing' from jsonb_array_elements(lst) e where e ->> 'id' = did::text),
    'admin_driver_docs_to_review', (select e -> 'docs_to_review' from jsonb_array_elements(lst) e where e ->> 'id' = did::text));
end $$;
