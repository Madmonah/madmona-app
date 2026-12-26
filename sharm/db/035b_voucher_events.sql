-- 035b: نص حركة الفوتشرات في سجل الأدمن (دالة 033 + فرع الفوتشر). الملف ده متولّد من patch_vouchers_ui.mjs.
create or replace function sharm.event_text(k text, p_ref uuid, st text) returns jsonb
language plpgsql stable security definer set search_path = sharm as $$
declare j jsonb; lbl text; dest text;
begin
  if k = 'provider_new' then
    select to_jsonb(p) into j from providers p where id = p_ref;
    if j is null then return null; end if;
    return jsonb_build_object('title', 'مقدم خدمة جديد: ' || coalesce(j #>> '{name,ar}', j #>> '{name,en}', ''),
      'body', concat_ws(' · ', j ->> 'kind', j ->> 'phone', j ->> 'owner_email'));
  elsif k = 'customer_new' then
    select to_jsonb(u) into j from users u where id = p_ref;
    if j is null then return null; end if;
    return jsonb_build_object('title', 'زبون جديد: ' || coalesce(j ->> 'name', ''), 'body', concat_ws(' · ', j ->> 'phone', j ->> 'lang'));
  elsif k = 'referrer_new' then
    select to_jsonb(r) into j from referrers r where id = p_ref;
    if j is null then return null; end if;
    return jsonb_build_object('title', 'مسوّق جديد في شير واكسب: ' || coalesce(j ->> 'name', ''), 'body', concat_ws(' · ', j ->> 'phone', j ->> 'code'));
  elsif k = 'listing_new' then
    select to_jsonb(l) into j from listings l where id = p_ref;
    if j is null then return null; end if;
    return jsonb_build_object('title', 'عرض جديد: ' || coalesce(j ->> 'title', ''),
      'body', concat_ws(' · ', j ->> 'type', (select name ->> 'ar' from providers where id = (j ->> 'provider_id')::uuid)));
  elsif k like 'order%' then
    select to_jsonb(o) into j from orders o where id = p_ref;
    if j is null then return null; end if;
    select value into lbl from translations where key = 'st_' || st and language_code = 'ar';
    return jsonb_build_object(
      'title', case when k = 'order_new' then 'طلب جديد #' || coalesce(j ->> 'code', '') || ' · ' || ((j ->> 'items_total')::numeric + (j ->> 'delivery_fee')::numeric)::text || ' ج'
                    else 'طلب #' || coalesce(j ->> 'code', '') || ': ' || coalesce(lbl, st) end,
      'body', concat_ws(' · ', j ->> 'customer_name', j ->> 'customer_phone', (select name ->> 'ar' from providers where id = (j ->> 'provider_id')::uuid)));
  elsif k like 'ride%' then
    select to_jsonb(r) into j from rides r where id = p_ref;
    if j is null then return null; end if;
    select value into lbl from translations where key = 'rs_' || st and language_code = 'ar';
    dest := case when jsonb_typeof(j #> '{dropoff,name}') = 'string' then j #>> '{dropoff,name}' else coalesce(j #>> '{dropoff,name,ar}', j #>> '{dropoff,name,en}') end;
    return jsonb_build_object(
      'title', case when k = 'ride_new' then 'مشوار جديد #' || coalesce(j ->> 'code', '') || ' · ' || coalesce(j ->> 'offered_fare', '') || ' ' || coalesce(j ->> 'currency', '')
                    else 'مشوار #' || coalesce(j ->> 'code', '') || ': ' || coalesce(lbl, st) end,
      'body', concat_ws(' · ', j ->> 'customer_name', j ->> 'customer_phone', 'إلى ' || dest, (select 'السواق ' || (name ->> 'ar') from providers where id = (j ->> 'driver_id')::uuid)));
  elsif k like 'rental%' then
    select to_jsonb(b) into j from rental_bookings b where id = p_ref;
    if j is null then return null; end if;
    select value into lbl from translations where key = 'bs_' || st and language_code = 'ar';
    return jsonb_build_object(
      'title', case when k = 'rental_new' then 'حجز جديد #' || coalesce(j ->> 'code', '') || ' · ' || coalesce(j ->> 'total', '') || ' ' || coalesce(j ->> 'currency', '')
                    else 'حجز #' || coalesce(j ->> 'code', '') || ': ' || coalesce(lbl, st) end,
      'body', concat_ws(' · ', j ->> 'title', j ->> 'customer_name', j ->> 'customer_phone'));
  elsif k like 'voucher%' then
    select to_jsonb(v) into j from vouchers v where id = p_ref;
    if j is null then return null; end if;
    return jsonb_build_object(
      'title', case when k = 'voucher_new' then 'طلب فوتشر #' || (j ->> 'code') || ' · ' || (j ->> 'price') || ' ج'
                    else 'فوتشر #' || (j ->> 'code') || ': ' || case st when 'active' then 'شغال (اتفعّل أو رجعله رصيد)' when 'used' then 'رصيده خلص' when 'cancelled' then 'اتلغى' else st end end,
      'body', concat_ws(' · ', j ->> 'customer_name', j ->> 'customer_phone', (select name ->> 'ar' from providers where id = (j ->> 'provider_id')::uuid), 'الرصيد ' || (j ->> 'balance')));
  end if;
  return null;
end $$;
