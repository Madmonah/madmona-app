-- فتح باقي الأنشطة بنفس النظام: منظم الرحلات يضيف رحلاته وسهراته، والمطعم/الكافيه يضيف عروضه وحجز الترابيزات،
-- والحجز بسعر الفرد ليوم واحد. والإيجار بقى للغرف والوحدات الفندقية بس: لازم الوحدة تتربط بفندق أو منتجع من الخريطة.

alter table sharm.listings drop constraint if exists listings_type_check;
alter table sharm.listings add constraint listings_type_check check (type in ('stay', 'car', 'trip', 'table'));
update sharm.provider_kinds set dashboard = '/host' where code in ('restaurant', 'cafe', 'trip_operator');
update sharm.services set config = coalesce(config, '{}'::jsonb) || '{"href":"/trips"}'::jsonb where code = 'trips';
update sharm.services set config = coalesce(config, '{}'::jsonb) || '{"href":"/food"}'::jsonb where code = 'food';

create or replace function public.sharm_listing_save(p_provider uuid, p_id uuid, p_data jsonb) returns uuid
language plpgsql security definer set search_path = sharm as $$
declare k text; ty text; sub text := p_data ->> 'subtype'; ttl text := btrim(coalesce(p_data ->> 'title', '')); pr numeric := nullif(p_data ->> 'price', '')::numeric;
        cur text := coalesce(nullif(p_data ->> 'currency', ''), 'USD'); ph jsonb := coalesce(p_data -> 'photos', '[]'::jsonb); lid uuid; bad int;
        pl uuid := nullif(p_data ->> 'place_id', '')::uuid;
begin
  if not my_provider(p_provider) then raise exception 'not_your_account' using errcode = '42501'; end if;
  select kind into k from providers where id = p_provider;
  ty := case when k in ('host', 'broker') then 'stay' when k = 'car_rental' then 'car' when k = 'trip_operator' then 'trip' when k in ('restaurant', 'cafe') then 'table' end;
  if ty is null then raise exception 'kind_cannot_list'; end if;
  if (ty = 'stay' and sub not in ('hotel_room', 'chalet', 'apartment', 'villa', 'studio'))
     or (ty = 'car' and sub not in ('economy', 'sedan', 'suv', 'van'))
     or (ty = 'trip' and sub not in ('sea', 'safari', 'diving', 'night', 'city'))
     or (ty = 'table' and sub not in ('set_menu', 'table')) or sub is null then raise exception 'bad_subtype'; end if;
  -- الإيجار للغرف والوحدات الفندقية بس: لازم فندق أو منتجع من الخريطة
  if ty = 'stay' and not exists (select 1 from places where id = pl and category_code = 'hotel' and is_active) then raise exception 'hotel_required'; end if;
  if length(ttl) < 3 then raise exception 'title_required'; end if;
  if pr is null or pr <= 0 then raise exception 'price_required'; end if;
  if cur not in ('USD', 'EGP', 'EUR') then raise exception 'bad_currency'; end if;
  if jsonb_typeof(ph) <> 'array' or jsonb_array_length(ph) > 10 then raise exception 'bad_photos'; end if;
  select count(*) into bad from jsonb_array_elements_text(ph) x where split_part(x, '/', 1) <> p_provider::text;
  if bad > 0 then raise exception 'bad_photos'; end if;
  if p_id is null then
    insert into listings (provider_id, type, subtype, title, description, place_id, area, price, currency, min_units, specs, photos)
    values (p_provider, ty, sub, ttl, nullif(btrim(coalesce(p_data ->> 'description', '')), ''), pl,
            nullif(btrim(coalesce(p_data ->> 'area', '')), ''), pr, cur, greatest(coalesce(nullif(p_data ->> 'min_units', '')::int, 1), 1),
            coalesce(p_data -> 'specs', '{}'::jsonb), ph)
    returning id into lid;
  else
    update listings set subtype = sub, title = ttl, description = nullif(btrim(coalesce(p_data ->> 'description', '')), ''),
           place_id = pl, area = nullif(btrim(coalesce(p_data ->> 'area', '')), ''), price = pr, currency = cur,
           min_units = greatest(coalesce(nullif(p_data ->> 'min_units', '')::int, 1), 1), specs = coalesce(p_data -> 'specs', '{}'::jsonb), photos = ph, updated_at = now()
     where id = p_id and provider_id = p_provider returning id into lid;
    if lid is null then raise exception 'not_found'; end if;
  end if;
  return lid;
end $$;

create or replace function public.sharm_rent(p_listing uuid, p_offer uuid, p_name text, p_phone text, p_from date, p_to date, p_guests int, p_notes text, p_lang text) returns jsonb
language plpgsql security definer set search_path = sharm as $$
declare l listings; o hotel_offers; ph text; uid uuid; n int; tot numeric; cur text; prov uuid; svc text; ttl text; g int := greatest(coalesce(p_guests, 1), 1); b rental_bookings; c text; dto date := p_to;
begin
  if p_from is null or p_to is null or p_from < current_date or p_to < p_from or p_to > current_date + 400 then raise exception 'bad_dates'; end if;
  begin ph := norm_phone(p_phone); exception when others then raise exception 'phone_invalid'; end;
  if (select count(*) from rental_bookings where customer_phone = ph and status = 'new') >= 5 then raise exception 'too_many'; end if;
  if p_listing is not null then
    select x.* into l from listings x join providers pr on pr.id = x.provider_id where x.id = p_listing and x.is_active and pr.status = 'active';
    if not found then raise exception 'not_found'; end if;
    if l.type in ('trip', 'table') then
      -- رحلة أو ترابيزة: يوم واحد والسعر للفرد
      if g > 50 then raise exception 'too_many'; end if;
      n := g; dto := p_from; tot := l.price * g;
    else
      n := case when l.type = 'stay' then p_to - p_from else p_to - p_from + 1 end;
      if n < 1 then raise exception 'bad_dates'; end if;
      if n < l.min_units then raise exception 'min_units:%', l.min_units; end if;
      if exists (select 1 from rental_bookings x where x.listing_id = l.id and x.status = 'accepted'
                  and case when l.type = 'stay' then x.date_from < p_to and x.date_to > p_from else x.date_from <= p_to and x.date_to >= p_from end) then
        raise exception 'not_available';
      end if;
      tot := l.price * n;
    end if;
    cur := l.currency; prov := l.provider_id; ttl := l.title;
    svc := case l.type when 'stay' then 'stays' when 'car' then 'car_rental' when 'trip' then 'trips' else 'food' end;
  elsif p_offer is not null then
    select x.* into o from hotel_offers x join providers pr on pr.id = x.provider_id
     where x.id = p_offer and x.is_active and pr.status = 'active' and (x.valid_to is null or x.valid_to >= current_date);
    if not found then raise exception 'not_found'; end if;
    n := p_to - p_from;
    if n < 1 then raise exception 'bad_dates'; end if;
    tot := round(o.price * (100 - o.discount_percent) / 100, 2) * n * case when o.per = 'person' then g else 1 end;
    cur := o.currency; prov := o.provider_id; svc := 'stays';
    ttl := (select coalesce(p.name ->> 'en', p.name ->> 'ar', p.name ->> 'default') from places p where p.id = o.place_id) || ' · ' || o.board || coalesce(' · ' || o.room, '');
  else raise exception 'not_found';
  end if;
  uid := guest_user(p_name, ph, p_lang);
  loop
    c := 'B' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5));
    exit when not exists (select 1 from rental_bookings x where x.code = c);
  end loop;
  insert into rental_bookings (code, listing_id, offer_id, provider_id, service_code, title, customer_id, customer_name, customer_phone, date_from, date_to, units, guests, total, currency, commission, notes)
  values (c, l.id, o.id, prov, svc, ttl, uid, btrim(p_name), ph, p_from, dto, n, g, tot, cur, service_commission(svc, tot), nullif(btrim(coalesce(p_notes, '')), ''))
  returning * into b;
  return rental_view(b, false);
end $$;
