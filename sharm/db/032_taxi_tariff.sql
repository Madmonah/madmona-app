-- 032: سعر المشوار بتعريفة التاكسي.
-- السعر = فتح العداد + سعر الكيلو × المسافة (الرقمين من الإعدادات وبيتغيروا من لوحة الأدمن).
-- الزبون يقدر يزوّد على التعريفة، لكن ما يقدرش يعرض أقل منها. السيرفر بيحسب الحد الأدنى بالخط المستقيم
-- (أقل من مسافة الطريق دايمًا)، فأي سعر محسوب بمسافة الطريق بيعدّي.
create or replace function public.sharm_request_ride(
  p_service text, p_name text, p_phone text, p_pickup jsonb, p_dropoff jsonb, p_offer numeric, p_currency text, p_place uuid, p_lang text
) returns jsonb
language plpgsql security definer set search_path = sharm as $$
declare uid uuid; rid uuid; ph text; cd text; minusd numeric; cur text := upper(coalesce(p_currency, 'EGP')); pl places; drp jsonb := coalesce(p_dropoff, '{}'::jsonb);
        pck jsonb := coalesce(p_pickup, '{}'::jsonb); tariff numeric; usd numeric; flag numeric;
begin
  if p_service not in ('ride','shop_trip') then raise exception 'bad_service'; end if;
  if cur not in ('EGP','USD') then raise exception 'bad_currency'; end if;
  ph := norm_phone(p_phone);
  if (select count(*) from rides where customer_phone = ph and created_at > now() - interval '1 hour') >= 5 then raise exception 'too_many_orders'; end if;
  if coalesce(p_offer, 0) <= 0 then raise exception 'offer_too_low'; end if;
  if p_service = 'shop_trip' and cur = 'USD' then
    select (value #>> '{}')::numeric into minusd from settings where key = 'shop_trip_fee_usd';
    if p_offer < coalesce(minusd, 0) then raise exception 'offer_too_low'; end if;
  end if;
  if p_place is not null then
    select * into pl from places where id = p_place;
    if found then drp := drp || jsonb_build_object('name', pl.name, 'lat', pl.lat, 'lng', pl.lng); end if;
  end if;
  if not (drp ? 'name') then raise exception 'destination_required'; end if;

  -- تعريفة التاكسي هي الحد الأدنى
  tariff := ref_fare(pck, drp);
  select (value #>> '{}')::numeric into flag from settings where key = 'taxi_flag_egp';
  if cur = 'EGP' then
    if p_offer < coalesce(tariff, flag, 0) - 1 then raise exception 'offer_too_low'; end if;
  elsif tariff is not null then
    select buy into usd from fx_rates where code = 'USD';
    if usd is not null and p_offer * usd < tariff - 1 then raise exception 'offer_too_low'; end if;
  end if;

  uid := guest_user(p_name, ph, p_lang);
  insert into rides (service_code, city_id, customer_id, pickup, dropoff, reference_fare, offered_fare, currency, status, place_id, customer_name, customer_phone)
  values (p_service, (select id from cities where slug = 'sharm-el-sheikh'), uid, pck, drp,
          tariff, round(p_offer, 2), cur, 'searching', p_place, btrim(p_name), ph)
  returning id into rid;
  cd := upper(substr(replace(rid::text, '-', ''), 1, 6));
  update rides set code = cd where id = rid;
  return jsonb_build_object('id', rid, 'code', cd);
end $$;
