-- Checks 032, then rolls back (the block ends by raising TEST_RESULT).
do $$
declare res text := ''; pl uuid; plat float8; plng float8; pk jsonb; tariff numeric; r jsonb; usd numeric;
  function_ok boolean;
begin
  select id, lat, lng into pl, plat, plng from sharm.places where is_active limit 1;
  pk := jsonb_build_object('name', 'Hotel X', 'lat', plat + 0.05, 'lng', plng);   -- about 5.6 km in a straight line
  tariff := sharm.ref_fare(pk, jsonb_build_object('lat', plat, 'lng', plng));
  select buy into usd from sharm.fx_rates where code = 'USD';
  res := res || ' tariff=' || tariff || ' usd=' || coalesce(usd::text, 'none');

  begin r := public.sharm_request_ride('shop_trip', 'T', '+79005559911', pk, null, tariff - 10, 'EGP', pl, 'en'); res := res || ' below_tariff:FAIL';
  exception when others then res := res || case when sqlerrm like '%offer_too_low%' then ' below_tariff_refused:ok' else ' below_tariff:FAIL ' || sqlerrm end; end;

  r := public.sharm_request_ride('shop_trip', 'T', '+79005559911', pk, null, tariff, 'EGP', pl, 'en');
  res := res || case when (select offered_fare = tariff and reference_fare = tariff and currency = 'EGP' from sharm.rides where id = (r ->> 'id')::uuid) then ' at_tariff:ok' else ' at_tariff:FAIL' end;
  r := public.sharm_request_ride('shop_trip', 'T', '+79005559911', pk, null, tariff + 25, 'EGP', pl, 'en');
  res := res || case when r ? 'id' then ' above_tariff:ok' else ' above_tariff:FAIL' end;

  -- no pickup point: at least the flag fare
  begin r := public.sharm_request_ride('shop_trip', 'T', '+79005559911', '{"name":"Hotel X"}', null, 10, 'EGP', pl, 'en'); res := res || ' under_flag:FAIL';
  exception when others then res := res || case when sqlerrm like '%offer_too_low%' then ' under_flag_refused:ok' else ' under_flag:FAIL ' || sqlerrm end; end;

  -- a dollar offer still works when it covers the tariff, and is refused when it does not
  r := public.sharm_request_ride('shop_trip', 'T', '+79005559911', pk, null, 5, 'USD', pl, 'en');
  res := res || case when r ? 'id' then ' usd_covering:ok' else ' usd_covering:FAIL' end;
  pk := jsonb_build_object('name', 'Far', 'lat', plat + 0.4, 'lng', plng);   -- about 44 km: tariff far above 5 USD
  begin r := public.sharm_request_ride('shop_trip', 'T', '+79005559911', pk, null, 5, 'USD', pl, 'en'); res := res || ' usd_short:FAIL';
  exception when others then res := res || case when sqlerrm like '%offer_too_low%' then ' usd_short_refused:ok' else ' usd_short:FAIL ' || sqlerrm end; end;

  raise exception 'TEST_RESULT %', res;
end $$;
